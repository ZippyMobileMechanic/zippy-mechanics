/**
 * Single source of truth for the Zippy platform fee.
 * PLATFORM_FEE_PERCENT is read at runtime on the server (default 25).
 * Client pages get the number from the API (quotes or /api/payments/config).
 */
export const DEFAULT_PLATFORM_FEE_PERCENT = 25;

export function platformFeePercent(): number {
  const raw = process.env.PLATFORM_FEE_PERCENT?.trim();
  if (!raw) return DEFAULT_PLATFORM_FEE_PERCENT;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0 || value > 100) return DEFAULT_PLATFORM_FEE_PERCENT;
  return value;
}

export function platformFeeRate(): number {
  return platformFeePercent() / 100;
}

/** Payment statuses that mean the customer's money is confirmed (held or captured). */
export const CONFIRMED_PAYMENT_STATUSES = [
  "mock_authorized",
  "stripe_authorized",
  "mock_paid",
  "stripe_paid",
  "zelle_authorized",
  "zelle_paid",
  "cashapp_authorized",
  "cashapp_paid",
  // Zippy Rewards visit: customer paid $0 with points; Zippy funds the mechanic payout.
  "reward_covered",
] as const;
