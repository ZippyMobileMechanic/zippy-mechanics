import { sql } from "./db";
import { addEvent, getJob } from "./jobs";
import { notifyUser } from "./push";
import { alertNearbyMechanics } from "./roadside";
import { requesterJobPath } from "./routes";
import { appOrigin, CARD_COMING_SOON, getStripe, stripeConfigured, walletRecipient } from "./payments";
import { notifyPaymentReceived } from "./notify-email";

export type PayableJob = {
  id: string;
  customer_id: string;
  mechanic_id: string | null;
  status: string;
  payment_status: string;
  requester_kind: string;
  is_emergency?: boolean;
  is_inspection?: boolean;
  is_key_programming?: boolean;
  is_towing?: boolean;
  is_in_person_quote?: boolean;
  in_person_quote_status?: string;
};

export function isPayable(status: string): boolean {
  return status === "unpaid" || status === "stripe_requires_payment";
}

/** Record a Zelle or Cash App payment the payer says they sent. It waits for the owner to confirm receipt. */
export async function reportWalletPayment(
  job: PayableJob,
  method: "zelle" | "cashapp",
  reference: string,
  actorId: string,
  context = "",
): Promise<void> {
  const label = method === "zelle" ? "Scan to pay" : "Cash App";
  await sql(
    `update jobs set payment_status = $2, payment_provider = $3, payment_reference = $4, card_last4 = '',
       payment_reported_at = now(), updated_at = now()
     where id = $1`,
    [job.id, method + "_pending", method, reference],
  );
  await addEvent(
    job.id,
    "payment_reported",
    `${label} payment from ${reference} reported as sent to Zippy${method === "cashapp" ? ` (${walletRecipient(method)})` : ""}${context}. Payment pending owner confirmation.`,
    actorId,
  );
  await notifyUser(
    job.customer_id,
    "Payment pending confirmation",
    `Thanks! Your ${label} payment is pending confirmation by Zippy.`,
    requesterJobPath(job.requester_kind, job.id),
  ).catch(() => undefined);
}

/** Tell the mechanic (or nearby mechanics) that a paid request is ready, the same way the old confirm flow did. */
export async function notifyAfterPaymentConfirmed(job: PayableJob, label: string): Promise<void> {
  if ((job.is_emergency || job.is_inspection) && !job.mechanic_id) {
    await alertNearbyMechanics(job as never).catch(() => 0);
  } else if (job.is_in_person_quote && job.mechanic_id) {
    await notifyUser(job.mechanic_id, "Payment confirmed", "Zippy confirmed payment for the approved final quote.", "/mechanic/jobs/" + job.id).catch(() => undefined);
  } else if (job.mechanic_id && job.status === "requested") {
    await notifyUser(job.mechanic_id, "New Zippy job", `A ${label} visit is waiting for you to accept.`, `/mechanic/jobs/${job.id}`).catch(() => undefined);
  }
}

/** Owner confirms a reported Zelle/Cash App payment arrived. */
export async function confirmReportedPayment(jobId: string, ownerId: string): Promise<boolean> {
  const rows = await sql<{ id: string; payment_status: string }>(
    `update jobs set payment_status = case payment_status when 'zelle_pending' then 'zelle_authorized' else 'cashapp_authorized' end,
       payment_confirmed_at = now(), payment_confirmed_by = $2, updated_at = now()
     where id = $1 and payment_status in ('zelle_pending', 'cashapp_pending')
     returning id, payment_status`,
    [jobId, ownerId],
  );
  if (!rows[0]) return false;
  const job = (await getJob(jobId)) as unknown as PayableJob | null;
  if (!job) return true;
  const label = rows[0].payment_status === "zelle_authorized" ? "Scan to pay" : "Cash App";
  await addEvent(jobId, "payment_confirmed", `Zippy confirmed receipt of the ${label} payment.`, ownerId);
  // Mechanic "new job" notification uses the customer-facing wording.
  await notifyAfterPaymentConfirmed(job, rows[0].payment_status === "zelle_authorized" ? "Scan to pay" : "Cash App");
  await notifyUser(job.customer_id, "Payment confirmed", `Zippy confirmed your ${label} payment.`, requesterJobPath(job.requester_kind, jobId)).catch(() => undefined);
  notifyPaymentReceived([jobId], label);
  return true;
}

/** Owner says the reported payment did not arrive: the job goes back to waiting for payment. */
export async function rejectReportedPayment(jobId: string, ownerId: string): Promise<boolean> {
  const rows = await sql<{ id: string }>(
    `update jobs set payment_status = 'unpaid', payment_provider = 'pending', payment_reference = '', payment_reported_at = null, updated_at = now()
     where id = $1 and payment_status in ('zelle_pending', 'cashapp_pending') and (status = 'requested' or (is_in_person_quote and status in ('accepted', 'en_route', 'in_progress')))
     returning id`,
    [jobId],
  );
  if (!rows[0]) return false;
  const job = await getJob(jobId);
  await addEvent(jobId, "payment_not_received", "Zippy could not find the reported payment. The visit is waiting for payment again.", ownerId);
  if (job) {
    await notifyUser(job.customer_id, "Payment not received", "Zippy could not find your reported payment. Please pay Zippy and report it again.", requesterJobPath(job.requester_kind, jobId)).catch(() => undefined);
  }
  return true;
}

export type CheckoutTarget =
  | { kind: "job"; jobId: string }
  | { kind: "batch"; batchId: string; requesterKind: "dealership" | "fleet" };

/** Create a Stripe Checkout Session on the owner's Stripe account. */
export async function createCheckoutSession(
  request: Request,
  target: CheckoutTarget,
  jobs: { id: string; quote_total_cents: number }[],
  returnPath: string,
  cancelPath: string,
): Promise<{ url: string } | { error: string }> {
  if (!stripeConfigured()) return { error: CARD_COMING_SOON };
  const amount = jobs.reduce((sum, job) => sum + Math.max(0, job.quote_total_cents), 0);
  if (amount < 50) return { error: "This visit has no amount to pay by card yet." };
  const origin = appOrigin(request);
  const metadata: Record<string, string> =
    target.kind === "job"
      ? { kind: "job", jobId: target.jobId }
      : { kind: "batch", batchId: target.batchId, requesterKind: target.requesterKind };
  const session = await getStripe().checkout.sessions.create({
    mode: "payment",
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: amount,
          product_data: { name: jobs.length > 1 ? `Zippy Mechanics (${jobs.length} vehicles)` : "Zippy Mechanics visit" },
        },
      },
    ],
    metadata,
    payment_intent_data: { metadata },
    success_url: `${origin}${returnPath}${returnPath.includes("?") ? "&" : "?"}card=success&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}${cancelPath}${cancelPath.includes("?") ? "&" : "?"}card=cancelled`,
  });
  if (!session.url) return { error: "Could not start card checkout." };
  for (const job of jobs) {
    await sql("update jobs set stripe_checkout_session_id = $2, updated_at = now() where id = $1", [job.id, session.id]);
  }
  return { url: session.url };
}

/** Mark the jobs of a paid Checkout Session as paid by card to Zippy. Safe to call more than once. */
export async function markCheckoutSessionPaid(session: {
  id: string;
  payment_status?: string | null;
  payment_intent?: string | { id: string } | null;
  metadata?: Record<string, string> | null;
}): Promise<number> {
  if (session.payment_status && session.payment_status !== "paid") return 0;
  const intentId = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id ?? "";
  const jobs = await sql<PayableJob>(
    `select id, customer_id, mechanic_id, status, payment_status, requester_kind, is_emergency, is_inspection, is_key_programming, is_towing
     from jobs where stripe_checkout_session_id = $1`,
    [session.id],
  );
  if (jobs.length === 0 && session.metadata?.jobId) {
    const job = (await getJob(session.metadata.jobId)) as unknown as PayableJob | null;
    if (job) jobs.push(job);
  }
  let changed = 0;
  const paidNow: string[] = [];
  for (const job of jobs) {
    const updated = await sql<{ id: string }>(
      `update jobs set payment_status = 'stripe_paid', payment_provider = 'stripe', stripe_payment_intent_id = $2,
         stripe_checkout_session_id = $3, payment_confirmed_at = now(), updated_at = now()
       where id = $1 and payment_status in ('unpaid', 'stripe_requires_payment', 'zelle_pending', 'cashapp_pending')
       returning id`,
      [job.id, intentId, session.id],
    );
    if (!updated[0]) continue;
    changed += 1;
    paidNow.push(job.id);
    await addEvent(job.id, "requested", "Card payment received by Zippy through Stripe.", job.customer_id);
    await notifyAfterPaymentConfirmed(job, "card-paid");
  }
  if (paidNow.length) notifyPaymentReceived(paidNow, "Card");
  return changed;
}
