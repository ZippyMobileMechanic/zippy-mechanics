import { getStripe, stripeConfigured } from "@/lib/payments";
import { markCheckoutSessionPaid } from "@/lib/payment-flow";
import { handleMerchCheckoutExpired, handleMerchCheckoutPaid, isMerchSession } from "@/lib/merch";
import { markPartsQuotePaid } from "@/lib/service-mode";
import { addEvent, getJob } from "@/lib/jobs";
import { notifyUser } from "@/lib/push";
import { notifyPaymentReceived } from "@/lib/notify-email";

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
    if (session.metadata?.kind === "parts_quote" && session.metadata.jobId) {
      let paid = false;
      if (!session.payment_status || session.payment_status === "paid") {
        paid = await markPartsQuotePaid(session.metadata.jobId, "stripe", null);
        if (paid) {
          notifyPaymentReceived([session.metadata.jobId], "Card", { parts: true });
          const job = await getJob(session.metadata.jobId);
          await addEvent(session.metadata.jobId, "parts_payment_confirmed", "Card parts payment received by Zippy through Stripe. Paid – Zippy buys the parts.", job?.customer_id ?? session.metadata.jobId);
          if (job?.mechanic_id) await notifyUser(job.mechanic_id, "Parts paid – Zippy buys the parts", "Zippy received the customer's card payment for the parts. Zippy buys the parts after the customer pays. You never pay for parts.", "/mechanic/jobs/" + job.id + "/service").catch(() => undefined);
        }
      }
      return Response.json({ received: true, partsQuotePaid: paid });
    }
    const changed = await markCheckoutSessionPaid(session);
    return Response.json({ received: true, jobsMarkedPaid: changed });
  }

  if (event.type === "checkout.session.expired" && isMerchSession(event.data.object)) {
    await handleMerchCheckoutExpired(event.data.object);
  }

  return Response.json({ received: true });
}
