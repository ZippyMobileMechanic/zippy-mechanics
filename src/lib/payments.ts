import Stripe from "stripe";

export type PaymentMode = "stripe" | "unavailable";

/**
 * Card payments use Stripe Checkout on the owner's own Stripe account (payouts go to the owner's bank).
 * They turn on only when both STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET are set.
 */
export function stripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY?.trim() && process.env.STRIPE_WEBHOOK_SECRET?.trim());
}

export function paymentMode(): PaymentMode {
  return stripeConfigured() ? "stripe" : "unavailable";
}

export function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) throw new Error("Stripe is not configured.");
  return new Stripe(key);
}

export const CARD_COMING_SOON = "Card payments coming soon — scan to pay or use Cash App";
export const PENDING_CONFIRMATION_LABEL = "Payment pending owner confirmation";

export function isPendingConfirmation(status: string): boolean {
  return status === "zelle_pending" || status === "cashapp_pending";
}

export function appOrigin(request: Request): string {
  const configured = process.env.APP_ORIGIN?.trim();
  if (configured) return configured.replace(/\/$/, "");
  const url = new URL(request.url);
  return url.origin;
}

export function paymentLabel(status: string): string {
  switch (status) {
    case "unpaid":
      return "Waiting for payment";
    case "mock_authorized":
      return "Demo card authorized";
    case "mock_paid":
      return "Demo payment captured";
    case "mock_refunded":
      return "Demo hold released";
    case "stripe_requires_payment":
      return "Waiting for card payment";
    case "stripe_authorized":
      return "Card authorized";
    case "stripe_paid":
      return "Card paid to Zippy";
    case "stripe_canceled":
      return "Card hold released";
    case "zelle_pending":
      return PENDING_CONFIRMATION_LABEL + " (Zelle)";
    case "cashapp_pending":
      return PENDING_CONFIRMATION_LABEL + " (Cash App)";
    case "zelle_authorized":
      return "Zelle confirmed";
    case "zelle_paid":
      return "Zelle payment recorded";
    case "zelle_refunded":
      return "Zelle payment released";
    case "cashapp_authorized":
      return "Cash App confirmed";
    case "cashapp_paid":
      return "Cash App payment recorded";
    case "cashapp_refunded":
      return "Cash App payment released";
    case "reward_covered":
      return "Paid with Zippy Rewards points (Zippy covers the mechanic)";
    default:
      return status;
  }
}

export function isAuthorized(status: string): boolean {
  return (
    status === "mock_authorized" ||
    status === "stripe_authorized" ||
    status === "mock_paid" ||
    status === "stripe_paid" ||
    status === "zelle_authorized" ||
    status === "zelle_paid" ||
    status === "cashapp_authorized" ||
    status === "cashapp_paid" ||
    status === "reward_covered"
  );
}

/** Still waiting for the payer to pay (a reported Zelle/Cash App payment is pending, not unpaid). */
export function needsPayment(status: string): boolean {
  return status === "unpaid" || status === "stripe_requires_payment";
}

/** The owner's Zelle address. Every customer, dealership, fleet and insurance payment goes to Zippy. */
export const OWNER_ZELLE = "zippymobilemechanicowner@gmail.com";
export const OWNER_CASHAPP = "$ZippyMechanics";

export function walletRecipient(method: "zelle" | "cashapp"): string {
  if (method === "zelle") {
    // Fixed to the owner's Zelle address, so an old ZELLE_RECIPIENT environment value can never be shown.
    return OWNER_ZELLE;
  }
  const tag = process.env.CASHAPP_CASHTAG?.trim() || OWNER_CASHAPP;
  return tag.startsWith("$") ? tag : `$${tag}`;
}

export function capturedStatus(status: string): string {
  if (status === "zelle_authorized" || status === "zelle_paid") return "zelle_paid";
  if (status === "cashapp_authorized" || status === "cashapp_paid") return "cashapp_paid";
  if (status === "stripe_authorized" || status === "stripe_paid") return "stripe_paid";
  if (status === "reward_covered") return "reward_covered";
  return "mock_paid";
}

export function releasedStatus(status: string): string {
  if (status === "zelle_pending") return "zelle_refunded";
  if (status === "cashapp_pending") return "cashapp_refunded";
  if (status === "zelle_authorized" || status === "zelle_paid") return "zelle_refunded";
  if (status === "cashapp_authorized" || status === "cashapp_paid") return "cashapp_refunded";
  if (status.startsWith("stripe_")) return "stripe_canceled";
  return "mock_refunded";
}
