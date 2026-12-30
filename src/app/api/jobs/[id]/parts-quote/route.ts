import { isResponse, requireUser, type Role } from "@/lib/auth";
import { sql } from "@/lib/db";
import { addEvent, getJob } from "@/lib/jobs";
import { notifyUser } from "@/lib/push";
import { CARD_COMING_SOON, appOrigin, getStripe, stripeConfigured, walletRecipient } from "@/lib/payments";
import { requesterJobPath } from "@/lib/routes";
import { ensureServiceMode, partsQuoteStatus, partsQuoteView, serviceParts } from "@/lib/service-mode";

const UUID = /^[0-9a-f-]{36}$/i;
const PAYERS: Role[] = ["customer", "dealership", "fleet", "insurer"];

type Ctx = { params: Promise<{ id: string }> };

function money(cents: number) {
  return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
}

async function payerJob(id: string, userId: string) {
  const job = UUID.test(id) ? await getJob(id) : null;
  if (!job || job.customer_id !== userId) return null;
  return job;
}

async function quoteTotal(jobId: string) {
  const parts = await serviceParts(jobId);
  return parts.reduce((s, p) => s + Number(p.customer_price_cents), 0);
}

/** The parts quote for the customer, dealership, fleet or insurance company that booked the job. */
export async function GET(_request: Request, context: Ctx) {
  const user = await requireUser(PAYERS);
  if (isResponse(user)) return user;
  const { id } = await context.params;
  const job = await payerJob(id, user.id);
  if (!job) return Response.json({ error: "Job not found." }, { status: 404 });
  return Response.json({
    quote: await partsQuoteView(id, "customer"),
    cardEnabled: stripeConfigured(),
    zelleRecipient: walletRecipient("zelle"),
    cashAppCashtag: walletRecipient("cashapp"),
    cardComingSoon: CARD_COMING_SOON,
    job: {
      id: job.id,
      requester_kind: job.requester_kind,
      vehicle: [job.vehicle_year, job.vehicle_make, job.vehicle_model].join(" "),
      mechanic_name: job.mechanic_name,
    },
  });
}

/** approve / decline the quote, or report a Zelle / Cash App payment for approved parts. */
export async function POST(request: Request, context: Ctx) {
  const user = await requireUser(PAYERS);
  if (isResponse(user)) return user;
  const { id } = await context.params;
  const job = await payerJob(id, user.id);
  if (!job) return Response.json({ error: "Job not found." }, { status: 404 });
  if (job.status === "completed") return Response.json({ error: "This visit is already completed." }, { status: 400 });
  if (["cancelled", "declined"].includes(job.status)) return Response.json({ error: "This visit was cancelled." }, { status: 400 });
  const body = ((await request.json().catch(() => null)) ?? {}) as { action?: string; method?: string; payerHandle?: string; note?: string };
  const sm = await ensureServiceMode(id);
  const status = partsQuoteStatus(sm);
  const path = requesterJobPath(job.requester_kind, id);

  if (["approve", "pay", "card"].includes(body.action ?? "") && job.is_in_person_quote && job.in_person_quote_status !== "approved") {
    return Response.json({ error: "Approve the mechanic's final quote for labor and travel first." }, { status: 400 });
  }

  if (body.action === "approve") {
    if (status !== "sent") return Response.json({ error: "There is no parts quote waiting for your approval." }, { status: 400 });
    await sql("update job_service_mode set quote_status = 'approved', quote_decided_at = now(), updated_at = now() where job_id = $1 and quote_status = 'sent'", [id]);
    await addEvent(id, "parts_quote_approved", "Customer approved the parts quote. Waiting for the parts payment to Zippy.", user.id);
    if (job.mechanic_id) {
      await notifyUser(job.mechanic_id, "Parts quote approved", "The customer approved your parts quote. Zippy buys the parts after the customer pays. You never pay for parts.", "/mechanic/jobs/" + id + "/service").catch(() => undefined);
    }
    return Response.json({ ok: true, quote: await partsQuoteView(id, "customer") });
  }

  if (body.action === "decline") {
    if (status !== "sent" && !(status === "approved" && ["unpaid", ""].includes(sm.parts_payment_status))) {
      return Response.json({ error: "This parts quote can't be declined now." }, { status: 400 });
    }
    const note = String(body.note ?? "").trim().slice(0, 300);
    await sql(
      "update job_service_mode set quote_status = 'declined', quote_decided_at = now(), quote_decline_note = $2, updated_at = now() where job_id = $1",
      [id, note],
    );
    await addEvent(id, "parts_quote_declined", "Customer declined the parts quote." + (note ? " Note: " + note : "") + " The mechanic can revise and resend it.", user.id);
    if (job.mechanic_id) {
      await notifyUser(job.mechanic_id, "Parts quote declined", "The customer declined your parts quote. You can revise it and send it again.", "/mechanic/jobs/" + id + "/service").catch(() => undefined);
    }
    return Response.json({ ok: true, quote: await partsQuoteView(id, "customer") });
  }

  if (body.action === "pay") {
    if (status !== "approved") return Response.json({ error: "Approve the parts quote before paying." }, { status: 400 });
    if (["zelle_pending", "cashapp_pending"].includes(sm.parts_payment_status)) {
      return Response.json({ error: "Your parts payment is already waiting for Zippy to confirm it." }, { status: 400 });
    }
    const method = body.method;
    if (method !== "zelle" && method !== "cashapp") return Response.json({ error: CARD_COMING_SOON }, { status: 400 });
    const handle = String(body.payerHandle ?? "").trim().slice(0, 80);
    if (method === "zelle" && handle.length < 5) return Response.json({ error: "Enter the name, email or phone you paid from." }, { status: 400 });
    const cashTag = handle.replace(/^\$/, "");
    if (method === "cashapp" && !/^[A-Za-z][A-Za-z0-9_]{1,}$/.test(cashTag)) {
      return Response.json({ error: "Enter a Cash App $cashtag, such as $YourName." }, { status: 400 });
    }
    const reference = method === "cashapp" ? "$" + cashTag : handle;
    const label = method === "zelle" ? "Scan to pay" : "Cash App";
    const total = await quoteTotal(id);
    await sql(
      `update job_service_mode set parts_payment_status = $2, parts_payment_provider = $3, parts_payment_reference = $4,
         parts_payment_reported_at = now(), updated_at = now() where job_id = $1`,
      [id, method + "_pending", method, reference],
    );
    await addEvent(id, "parts_payment_reported", `Parts payment of ${money(total)} by ${label} from ${reference} reported as sent to Zippy${method === "cashapp" ? ` (${walletRecipient(method)})` : ""}. Payment pending owner confirmation.`, user.id);
    await notifyUser(user.id, "Payment pending confirmation", `Thanks! Your ${label} parts payment is pending confirmation by Zippy.`, path).catch(() => undefined);
    return Response.json({ ok: true, quote: await partsQuoteView(id, "customer") });
  }

  if (body.action === "card") {
    if (status !== "approved") return Response.json({ error: "Approve the parts quote before paying." }, { status: 400 });
    if (!stripeConfigured()) return Response.json({ mode: "unavailable", message: CARD_COMING_SOON });
    const total = await quoteTotal(id);
    if (total < 50) return Response.json({ error: "The parts total is too small to pay by card." }, { status: 400 });
    try {
      const origin = appOrigin(request);
      const metadata = { kind: "parts_quote", jobId: id };
      const session = await getStripe().checkout.sessions.create({
        mode: "payment",
        line_items: [{ quantity: 1, price_data: { currency: "usd", unit_amount: total, product_data: { name: "Zippy Mechanics parts" } } }],
        metadata,
        payment_intent_data: { metadata },
        success_url: `${origin}${path}?parts=success`,
        cancel_url: `${origin}${path}?parts=cancelled`,
      });
      if (!session.url) return Response.json({ error: "Could not start card checkout." }, { status: 502 });
      await sql("update job_service_mode set parts_stripe_session_id = $2, updated_at = now() where job_id = $1", [id, session.id]);
      return Response.json({ mode: "stripe", url: session.url });
    } catch (error) {
      console.error("parts stripe checkout failed", error instanceof Error ? error.message : error);
      return Response.json({ error: "Card checkout is not available right now. Scan to pay or use Cash App." }, { status: 502 });
    }
  }

  return Response.json({ error: "Unknown action." }, { status: 400 });
}
