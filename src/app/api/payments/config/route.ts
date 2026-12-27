import { platformFeePercent } from "@/lib/fees";
import { inspectionPriceCents } from "@/lib/inspection";
import { roadsidePriceCents } from "@/lib/roadside";
import { CARD_COMING_SOON, paymentMode, stripeConfigured, walletRecipient } from "@/lib/payments";
import { checkrConfigured } from "@/lib/screening";

export async function GET() {
  return Response.json({
    mode: paymentMode(),
    stripe: stripeConfigured(),
    cardEnabled: stripeConfigured(),
    cardMessage: stripeConfigured() ? "" : CARD_COMING_SOON,
    checkr: checkrConfigured(),
    zelleRecipient: walletRecipient("zelle"),
    platformFeePercent: platformFeePercent(),
    inspectionPriceCents: inspectionPriceCents(),
    roadsidePriceCents: roadsidePriceCents(),
    cashAppCashtag: walletRecipient("cashapp"),
  });
}
