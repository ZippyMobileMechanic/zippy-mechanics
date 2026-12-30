import { isResponse, requireJobWorker } from "@/lib/auth";
import { sql } from "@/lib/db";
import { addEvent, getJob } from "@/lib/jobs";
import { notifyUser } from "@/lib/push";
import { requesterJobPath } from "@/lib/routes";
import { applyJobSplit } from "@/lib/split";
import { money } from "@/lib/pricing";

const UUID = /^[0-9a-f-]{36}$/i;

function parseCents(value: unknown): number | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const text = String(value).trim();
  if (!/^[0-9]{1,6}([.][0-9]{1,2})?$/.test(text)) return null;
  const [whole, fraction = ""] = text.split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}

/** The mechanic sends the final labor and travel price; the requester approves or declines that revision. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireJobWorker(["customer", "dealership", "fleet"]);
  if (isResponse(user)) return user;
  const { id } = await context.params;
  const job = UUID.test(id) ? await getJob(id) : null;
  if (!job || !job.is_in_person_quote) return Response.json({ error: "Job not found." }, { status: 404 });
  const body = ((await request.json().catch(() => null)) ?? {}) as {
    action?: string;
    labor?: string | number;
    travel?: string | number;
    note?: string;
    revision?: number;
  };

  if (user.role === "mechanic" || user.role === "admin" || user.role === "staff") {
    if (job.mechanic_id !== user.id) return Response.json({ error: "Job not found." }, { status: 404 });
    if (body.action !== "send") return Response.json({ error: "Unknown action." }, { status: 400 });
    if (!["accepted", "en_route"].includes(job.status)) {
      return Response.json({ error: "Send the final quote after accepting the visit and before starting work." }, { status: 400 });
    }
    const labor = parseCents(body.labor);
    const travel = parseCents(body.travel === undefined || body.travel === "" ? "0" : body.travel);
    if (labor === null || travel === null || labor + travel <= 0) {
      return Response.json({ error: "Enter a final price greater than $0." }, { status: 400 });
    }
    const total = labor + travel;
    const note = String(body.note ?? "").trim().slice(0, 1000);
    const updated = await sql<{ id: string }>(
      `update jobs set quote_labor_cents = $2, quote_travel_cents = $3,
         service_base_total_cents = case when service_base_total_cents is null then null else $4::integer end,
         quote_total_cents = $4::integer + coalesce(service_parts_cents, 0),
         in_person_quote_status = 'sent', in_person_quote_note = $5,
         in_person_quote_revision = in_person_quote_revision + 1, updated_at = now()
       where id = $1 and mechanic_id = $6 and is_in_person_quote
         and status in ('accepted', 'en_route')
         and in_person_quote_status in ('', 'sent', 'declined')
         and payment_status in ('unpaid', 'stripe_requires_payment')
       returning id`,
      [id, labor, travel, total, note, user.id],
    );
    if (!updated[0]) return Response.json({ error: "This final quote can no longer be changed." }, { status: 409 });
    await applyJobSplit(id, user.id);
    await addEvent(id, "final_quote_sent", "Mechanic sent the final quote for labor and travel: " + money(total) + ". Waiting for customer approval.", user.id);
    await notifyUser(job.customer_id, "Final quote ready", "Your mechanic sent a final quote for " + money(total) + ". Review and approve it on your visit page.", requesterJobPath(job.requester_kind, id)).catch(() => undefined);
    return Response.json({ ok: true });
  }

  if (job.customer_id !== user.id) return Response.json({ error: "Job not found." }, { status: 404 });
  if (body.action !== "approve" && body.action !== "decline") return Response.json({ error: "Unknown action." }, { status: 400 });
  if (!Number.isInteger(body.revision)) return Response.json({ error: "Review the latest quote before deciding." }, { status: 400 });
  const approve = body.action === "approve";
  const updated = await sql<{ id: string }>(
    `update jobs set in_person_quote_status = $2, updated_at = now()
     where id = $1 and customer_id = $3 and is_in_person_quote and in_person_quote_status = 'sent'
       and in_person_quote_revision = $4 and status in ('accepted', 'en_route')
     returning id`,
    [id, approve ? "approved" : "declined", user.id, body.revision],
  );
  if (!updated[0]) return Response.json({ error: "This quote changed or is no longer waiting for approval. Review the latest quote." }, { status: 409 });
  const note = String(body.note ?? "").trim().slice(0, 300);
  const amount = money(Number(job.quote_labor_cents) + Number(job.quote_travel_cents));
  await addEvent(
    id,
    approve ? "final_quote_approved" : "final_quote_declined",
    approve ? "Customer approved the final quote: " + amount + "." : "Customer declined the final quote." + (note ? " Note: " + note : ""),
    user.id,
  );
  if (job.mechanic_id) {
    await notifyUser(
      job.mechanic_id,
      approve ? "Final quote approved" : "Final quote declined",
      approve ? "The customer approved your final quote. Wait for payment confirmation before starting work." : "The customer declined your final quote. Do not start the work.",
      "/mechanic/jobs/" + id,
    ).catch(() => undefined);
  }
  return Response.json({ ok: true });
}
