import { SERVICE_BY_ID, type ServiceId } from "./catalog";
import { platformFeePercent } from "./fees";
import { DEFAULT_PAYOUT_PERCENT, splitJob } from "./split";
import { milesBetween } from "./geo";

export const SUBSCRIPTION_PRICE_CENTS = 19900;
export const SUBSCRIPTION_DAYS = 30;

export type Quote = {
  miles: number;
  laborCents: number;
  travelCents: number;
  partsCents: number;
  totalCents: number;
  platformFeeCents: number;
  mechanicPayoutCents: number;
  platformFeePercent: number;
  laborCoveredCents: number;
  customerLaborCents: number;
};

export function quoteJob(input: {
  serviceType: string;
  hourlyRateCents: number;
  customerLat: number;
  customerLng: number;
  mechanicLat: number;
  mechanicLng: number;
  /** The mechanic's share of labor + travel, from their skills-test tier (default 75). */
  payoutPercent?: number;
}): Quote {
  const service = SERVICE_BY_ID[input.serviceType as ServiceId] ?? SERVICE_BY_ID.other;
  const miles = milesBetween(input.customerLat, input.customerLng, input.mechanicLat, input.mechanicLng);
  const laborCents = Math.round(service.laborHours * input.hourlyRateCents);
  const travelCents = 1200 + Math.round(Math.max(0, miles - 3) * 175);
  const partsCents = service.partsCents;
  const totalCents = laborCents + travelCents + partsCents;
  const split = splitJob({ laborCents, travelCents, passThroughPartsCents: partsCents, payoutPercent: input.payoutPercent ?? DEFAULT_PAYOUT_PERCENT });
  const platformFeeCents = split.platformFeeCents;
  const mechanicPayoutCents = split.mechanicPayoutCents;
  return {
    miles,
    laborCents,
    travelCents,
    partsCents,
    totalCents,
    platformFeeCents,
    mechanicPayoutCents,
    platformFeePercent: 100 - split.payoutPercent,
    laborCoveredCents: 0,
    customerLaborCents: laborCents,
  };
}

/**
 * Customers on the monthly plan: the plan covers labor up to the remaining monthly $500 allowance.
 * The customer pays any labor above the allowance. Travel and parts are always extra.
 * Labor stays in the mechanic payout either way.
 */
export function coverLabor(quote: Quote, allowanceRemainingCents: number = quote.laborCents): Quote {
  const covered = Math.max(0, Math.min(quote.laborCents, Math.round(allowanceRemainingCents)));
  const fullTotal = quote.laborCents + quote.travelCents + quote.partsCents;
  // Keep the same mechanic share that quoteJob used for this quote.
  const share = 100 - quote.platformFeePercent;
  const split = splitJob({
    laborCents: quote.laborCents,
    travelCents: quote.travelCents,
    laborCoveredCents: covered,
    passThroughPartsCents: quote.partsCents,
    payoutPercent: share,
  });
  return {
    ...quote,
    laborCoveredCents: covered,
    customerLaborCents: quote.laborCents - covered,
    totalCents: quote.laborCents - covered + quote.travelCents + quote.partsCents,
    platformFeeCents: split.platformFeeCents,
    mechanicPayoutCents: split.mechanicPayoutCents,
  };
}

export function money(cents: number): string {
  return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
}
