import { isResponse, requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { addEvent, getJob } from "@/lib/jobs";
import { notifyUser } from "@/lib/push";
import { alertNearbyMechanics } from "@/lib/roadside";
import { requesterPath } from "@/lib/routes";
import { getStripe, needsPayment, stripeConfigured, walletRecipient } from "@/lib/payments";

type PayBody = {
  method?: string;
  cardNumber?: string;
  paymentIntentId?: string;
  payerHandle?: string;
};

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireUser(["customer", "dealership", "fleet", "insurer"]);
  if (isResponse(user)) return user;
  const { id } = await context.params;
  const job = await getJob(id);
  if (!job || job.customer_id !== user.id) return Response.json({ error: "Job not found." }, { status: 404 });
  if (job.status !== "requested") return Response.json({ error: "This visit is no longer waiting for payment." }, { status: 400 });
  if (!needsPayment(job.payment_status)) {
    return Response.json({ error: "This visit is already paid." }, { status: 400 });
  }

  const body = (await request.json().catch(() => null)) as PayBody | null;
  const method = body?.method === "zelle" || body?.method === "cashapp" ? body.method : "card";
  const jobPath = requesterPath(user.role, id);

  if (method === "zelle" || method === "cashapp") {
    const handle = String(body?.payerHandle ?? "").trim().slice(0, 80);
    if (method === "zelle" && handle.length < 5) {
      return Response.json({ error: "Enter the Zelle email or phone you paid from." }, { status: 400 });
    }
    const cashTag = handle.replace(/^\$/, "");
    if (method === "cashapp" && !/^[A-Za-z][A-Za-z0-9_]{1,}$/.test(cashTag)) {
      return Response.json({ error: "Enter a Cash App $cashtag, such as $YourName." }, { status: 400 });
    }
    const reference = method === "cashapp" ? `$${cashTag}` : handle;
    const status = method === "zelle" ? "zelle_authorized" : "cashapp_authorized";
    const label = method === "zelle" ? "Zelle" : "Cash App";
    await cancelOpenStripeIntent(job.stripe_payment_intent_id);
    await sql(
      `update jobs set payment_status = $2, payment_provider = $3, payment_reference = $4,
         card_last4 = '', updated_at = now()
       where id = $1`,
      [id, status, method, reference],
    );
    await addEvent(
      id,
      "requested",
      `${label} payment from ${reference} confirmed for ${walletRecipient(method)}. Waiting for the mechanic to accept.`,
      user.id,
    );
    if ((job.is_emergency || job.is_inspection) && !job.mechanic_id) {
      await alertNearbyMechanics(job);
    } else if (job.mechanic_id) {
      await notifyUser(job.mechanic_id, "New Zippy job", `A ${label} visit is waiting for you to accept.`, `/mechanic/jobs/${id}`);
    }
    await notifyUser(user.id, "Payment confirmed", `${label} is recorded. The mechanic can accept now.`, jobPath);
    return Response.json({ ok: true, paymentStatus: status });
  }

  if (job.payment_provider === "stripe" || (stripeConfigured() && job.stripe_payment_intent_id)) {
    const intentId = body?.paymentIntentId || job.stripe_payment_intent_id;
    if (!intentId) return Response.json({ error: "Start card payment first." }, { status: 400 });
    const intent = await getStripe().paymentIntents.retrieve(intentId);
    if (intent.status !== "requires_capture" && intent.status !== "succeeded") {
      return Response.json({ error: "The card payment is not authorized yet." }, { status: 400 });
    }
    await sql(
      `update jobs set payment_status = 'stripe_authorized', payment_provider = 'stripe',
         stripe_payment_intent_id = $2, updated_at = now() where id = $1`,
      [id, intentId],
    );
    await addEvent(id, "requested", "Card authorized. Waiting for the mechanic to accept.", user.id);
    if ((job.is_emergency || job.is_inspection) && !job.mechanic_id) {
      await alertNearbyMechanics(job);
    } else if (job.mechanic_id) {
      await notifyUser(job.mechanic_id, "New Zippy job", "A paid visit is waiting for you to accept.", `/mechanic/jobs/${id}`);
    }
    return Response.json({ ok: true, paymentStatus: "stripe_authorized" });
  }

  const digits = String(body?.cardNumber ?? "").replace(/\D/g, "");
  if (digits.length < 12 || digits.length > 19) {
    return Response.json({ error: "Enter a demo card number. No real card is charged." }, { status: 400 });
  }
  const last4 = digits.slice(-4);
  await sql(
    `update jobs set payment_status = 'mock_authorized', payment_provider = 'mock', card_last4 = $2,
       payment_reference = '', updated_at = now()
     where id = $1`,
    [id, last4],
  );
  await addEvent(id, "requested", `Demo card ending ${last4} authorized. Waiting for the mechanic to accept.`, user.id);
  if ((job.is_emergency || job.is_inspection) && !job.mechanic_id) {
    await alertNearbyMechanics(job);
  } else if (job.mechanic_id) {
    await notifyUser(job.mechanic_id, "New Zippy job", "A visit is waiting for you to accept.", `/mechanic/jobs/${id}`);
  }
  await notifyUser(user.id, "Payment authorized", "Your demo card hold is in place. The mechanic can accept now.", jobPath);
  return Response.json({ ok: true, paymentStatus: "mock_authorized" });
}

async function cancelOpenStripeIntent(intentId: string): Promise<void> {
  if (!intentId || !stripeConfigured()) return;
  try {
    await getStripe().paymentIntents.cancel(intentId);
  } catch {
    // The card hold may already be gone. Wallet confirmation still proceeds.
  }
}
