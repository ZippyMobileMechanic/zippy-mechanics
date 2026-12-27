import { getStripe, stripeConfigured } from "@/lib/payments";
import { markCheckoutSessionPaid } from "@/lib/payment-flow";
import { handleMerchCheckoutExpired, handleMerchCheckoutPaid, isMerchSession } from "@/lib/merch";

/**
 * Stripe webhook for the owner's Stripe account.
 * URL: https://zippy-mechanics-z0kv.onrender.com/api/stripe/webhook
 * Events: checkout.session.completed, checkout.session.async_payment_succeeded, checkout.session.expired (merch orders)
 */
export async function POST(request: Request) {
  if (!stripeConfigured()) return Response.json({ error: "Stripe is not configured." }, { status: 400 });
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim() ?? "";
  const signature = request.headers.get("stripe-signature");
  if (!signature) return Response.json({ error: "Missing Stripe signature." }, { status: 400 });

  const payload = await request.text();
  let event;
  try {
    event = getStripe().webhooks.constructEvent(payload, signature, secret);
  } catch {
    return Response.json({ error: "Invalid Stripe signature." }, { status: 400 });
  }

  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    const session = event.data.object;
    if (isMerchSession(session)) {
      const merch = await handleMerchCheckoutPaid(session);
      return Response.json({ received: true, merchHandled: merch.handled, merchStatus: merch.status });
    }
    const changed = await markCheckoutSessionPaid(session);
    return Response.json({ received: true, jobsMarkedPaid: changed });
  }

  if (event.type === "checkout.session.expired" && isMerchSession(event.data.object)) {
    await handleMerchCheckoutExpired(event.data.object);
  }

  return Response.json({ received: true });
}
