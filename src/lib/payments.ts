import Stripe from "stripe";
import { sql } from "./db";

export type PaymentMode = "stripe" | "demo";

export function stripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY?.trim() && process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY?.trim());
}

export function paymentMode(): PaymentMode {
  return stripeConfigured() ? "stripe" : "demo";
}

export function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) throw new Error("Stripe is not configured.");
  return new Stripe(key);
}

export function publishableKey(): string | null {
  return process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY?.trim() || null;
}

export async function mechanicConnectState(mechanicId: string): Promise<{
  accountId: string;
  chargesEnabled: boolean;
}> {
  const rows = await sql<{ stripe_account_id: string; stripe_charges_enabled: boolean }>(
    "select stripe_account_id, stripe_charges_enabled from mechanic_profiles where user_id = $1",
    [mechanicId],
  );
  return {
    accountId: rows[0]?.stripe_account_id ?? "",
    chargesEnabled: Boolean(rows[0]?.stripe_charges_enabled),
  };
}

export async function refreshConnectAccount(mechanicId: string): Promise<boolean> {
  if (!stripeConfigured()) return false;
  const state = await mechanicConnectState(mechanicId);
  if (!state.accountId) return false;
  const account = await getStripe().accounts.retrieve(state.accountId);
  const enabled = Boolean(account.charges_enabled && account.payouts_enabled);
  await sql(
    "update mechanic_profiles set stripe_charges_enabled = $2, updated_at = now() where user_id = $1",
    [mechanicId, enabled],
  );
  return enabled;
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
      return "Paid, mechanic payout sent";
    case "stripe_canceled":
      return "Card hold released";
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

export function needsPayment(status: string): boolean {
  return status === "unpaid" || status === "stripe_requires_payment";
}

export function walletRecipient(method: "zelle" | "cashapp"): string {
  if (method === "zelle") {
    return process.env.ZELLE_RECIPIENT?.trim() || "onemanmovertransport@gmail.com";
  }
  const tag = process.env.CASHAPP_CASHTAG?.trim() || "$ZippyMechanics";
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
  if (status === "zelle_authorized" || status === "zelle_paid") return "zelle_refunded";
  if (status === "cashapp_authorized" || status === "cashapp_paid") return "cashapp_refunded";
  if (status.startsWith("stripe_")) return "stripe_canceled";
  return "mock_refunded";
}
