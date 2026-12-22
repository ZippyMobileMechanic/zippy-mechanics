import { sql } from "./db";
import type { SubscriptionRow } from "./subscription";

import { PLAN_LABOR_ALLOWANCE_CENTS } from "./plan-copy";

export { PLAN_DISCLAIMER, PLAN_LABOR_ALLOWANCE_CENTS } from "./plan-copy";

/**
 * Labor the plan has already covered for this customer during the current plan month
 * (the active subscription period). Cancelled and declined jobs give their labor back.
 */
export async function planLaborUsedCents(userId: string, subscription: SubscriptionRow): Promise<number> {
  const rows = await sql<{ used: string | number }>(
    "select coalesce(sum(labor_covered_cents), 0) as used from jobs " +
      "where customer_id = $1 and created_at >= $2 and created_at < $3 and status not in ('cancelled', 'declined')",
    [userId, subscription.starts_at, subscription.ends_at],
  );
  return Number(rows[0]?.used ?? 0);
}

export async function planLaborRemainingCents(userId: string, subscription: SubscriptionRow): Promise<number> {
  const used = await planLaborUsedCents(userId, subscription);
  return Math.max(0, PLAN_LABOR_ALLOWANCE_CENTS - used);
}
