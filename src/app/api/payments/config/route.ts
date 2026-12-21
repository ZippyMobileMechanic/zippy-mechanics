import { platformFeePercent } from "@/lib/fees";
import { inspectionPriceCents } from "@/lib/inspection";
import { roadsidePriceCents } from "@/lib/roadside";
import { paymentMode, publishableKey, stripeConfigured, walletRecipient } from "@/lib/payments";
import { checkrConfigured } from "@/lib/screening";

export async function GET() {
  return Response.json({
    mode: paymentMode(),
    stripe: stripeConfigured(),
    publishableKey: publishableKey(),
    checkr: checkrConfigured(),
    zelleRecipient: walletRecipient("zelle"),
    platformFeePercent: platformFeePercent(),
    inspectionPriceCents: inspectionPriceCents(),
    roadsidePriceCents: roadsidePriceCents(),
    cashAppCashtag: walletRecipient("cashapp"),
  });
}
