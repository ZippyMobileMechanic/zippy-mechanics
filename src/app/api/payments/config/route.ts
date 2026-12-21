import { paymentMode, publishableKey, stripeConfigured, walletRecipient } from "@/lib/payments";
import { checkrConfigured } from "@/lib/screening";

export async function GET() {
  return Response.json({
    mode: paymentMode(),
    stripe: stripeConfigured(),
    publishableKey: publishableKey(),
    checkr: checkrConfigured(),
    zelleRecipient: walletRecipient("zelle"),
    cashAppCashtag: walletRecipient("cashapp"),
  });
}
