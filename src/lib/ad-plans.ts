/** Advertising plan prices shared by server and client components (no database imports). */

export type AdPlan = "dealership" | "insurance" | "fleet" | "tow";
export type AdBilling = "monthly" | "yearly";

/** Monthly price per plan, in cents. Yearly is 12 months with 25% off. */
export const AD_PLANS: { id: AdPlan; label: string; monthlyCents: number }[] = [
  { id: "dealership", label: "Dealership", monthlyCents: 100_000 },
  { id: "insurance", label: "Insurance company", monthlyCents: 100_000 },
  { id: "fleet", label: "Fleet company", monthlyCents: 100_000 },
  { id: "tow", label: "Tow company", monthlyCents: 50_000 },
];

export const YEARLY_DISCOUNT_PERCENT = 25;

export function isAdPlan(value: unknown): value is AdPlan {
  return AD_PLANS.some((p) => p.id === value);
}
export function isAdBilling(value: unknown): value is AdBilling {
  return value === "monthly" || value === "yearly";
}
export function adPlanLabel(plan: string): string {
  return AD_PLANS.find((p) => p.id === plan)?.label ?? plan;
}
export function adPriceCents(plan: AdPlan, billing: AdBilling): number {
  const monthly = AD_PLANS.find((p) => p.id === plan)?.monthlyCents ?? 0;
  return billing === "yearly" ? Math.round(monthly * 12 * (1 - YEARLY_DISCOUNT_PERCENT / 100)) : monthly;
}
