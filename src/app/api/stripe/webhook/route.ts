import { sql } from "@/lib/db";
import { getStripe, stripeConfigured } from "@/lib/payments";

export async function POST(request: Request) {
  if (!stripeConfigured()) return Response.json({ error: "Stripe is not configured." }, { status: 400 });
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!secret) return Response.json({ error: "Stripe webhook secret is not set." }, { status: 400 });
  const signature = request.headers.get("stripe-signature");
  if (!signature) return Response.json({ error: "Missing Stripe signature." }, { status: 400 });

  const payload = await request.text();
  let event;
  try {
    event = getStripe().webhooks.constructEvent(payload, signature, secret);
  } catch {
    return Response.json({ error: "Invalid Stripe signature." }, { status: 400 });
  }

  if (event.type === "payment_intent.amount_capturable_updated" || event.type === "payment_intent.succeeded") {
    const intent = event.data.object;
    const jobId = intent.metadata?.jobId;
    if (jobId) {
      const status = intent.status === "succeeded" ? "stripe_paid" : "stripe_authorized";
      await sql("update jobs set payment_status = $2, updated_at = now() where id = $1 and stripe_payment_intent_id = $3", [
        jobId,
        status,
        intent.id,
      ]);
    }
  }

  if (event.type === "account.updated") {
    const account = event.data.object;
    const enabled = Boolean(account.charges_enabled && account.payouts_enabled);
    await sql(
      "update mechanic_profiles set stripe_charges_enabled = $2, updated_at = now() where stripe_account_id = $1",
      [account.id, enabled],
    );
  }

  return Response.json({ received: true });
}
