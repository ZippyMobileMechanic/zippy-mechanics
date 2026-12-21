import { isResponse, requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { getJob } from "@/lib/jobs";
import { getStripe, mechanicConnectState, publishableKey, refreshConnectAccount, stripeConfigured, walletRecipient } from "@/lib/payments";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireUser(["customer", "dealership", "fleet", "insurer"]);
  if (isResponse(user)) return user;
  const { id } = await context.params;
  const job = await getJob(id);
  if (!job || job.customer_id !== user.id) return Response.json({ error: "Job not found." }, { status: 404 });
  if (job.status !== "requested") return Response.json({ error: "This visit is no longer waiting for payment." }, { status: 400 });
  if (job.payment_status !== "unpaid" && job.payment_status !== "stripe_requires_payment") {
    return Response.json({ error: "This visit is already paid." }, { status: 400 });
  }
  if (!job.mechanic_id) return Response.json({ error: "This visit has no mechanic." }, { status: 400 });

  const connected = stripeConfigured() ? await refreshConnectAccount(job.mechanic_id) : false;
  const connect = await mechanicConnectState(job.mechanic_id);
  if (!stripeConfigured() || !connected || !connect.accountId) {
    return Response.json({
      mode: "demo",
      amountCents: job.quote_total_cents,
      zelleRecipient: walletRecipient("zelle"),
      cashAppCashtag: walletRecipient("cashapp"),
      reason: stripeConfigured()
        ? "This mechanic has not finished Stripe payout setup, so card checkout uses the demo hold."
        : "Stripe keys are not set, so card checkout uses the demo hold.",
    });
  }

  const stripe = getStripe();
  let intentId = job.stripe_payment_intent_id;
  let clientSecret = "";
  if (intentId) {
    const existing = await stripe.paymentIntents.retrieve(intentId);
    clientSecret = existing.client_secret ?? "";
  } else {
    const intent = await stripe.paymentIntents.create({
      amount: job.quote_total_cents,
      currency: "usd",
      capture_method: "manual",
      application_fee_amount: job.platform_fee_cents,
      transfer_data: { destination: connect.accountId },
      metadata: { jobId: job.id, mechanicId: job.mechanic_id },
      automatic_payment_methods: { enabled: true },
    });
    intentId = intent.id;
    clientSecret = intent.client_secret ?? "";
    await sql(
      `update jobs set stripe_payment_intent_id = $2, payment_provider = 'stripe',
         payment_status = 'stripe_requires_payment', updated_at = now() where id = $1`,
      [job.id, intentId],
    );
  }

  return Response.json({
    mode: "stripe",
    clientSecret,
    publishableKey: publishableKey(),
    amountCents: job.quote_total_cents,
    zelleRecipient: walletRecipient("zelle"),
    cashAppCashtag: walletRecipient("cashapp"),
  });
}
