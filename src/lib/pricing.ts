import { SERVICE_BY_ID, type ServiceId } from "./catalog";
import { platformFeePercent, platformFeeRate } from "./fees";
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
}): Quote {
  const service = SERVICE_BY_ID[input.serviceType as ServiceId] ?? SERVICE_BY_ID.other;
  const miles = milesBetween(input.customerLat, input.customerLng, input.mechanicLat, input.mechanicLng);
  const laborCents = Math.round(service.laborHours * input.hourlyRateCents);
  const travelCents = 1200 + Math.round(Math.max(0, miles - 3) * 175);
  const partsCents = service.partsCents;
  const totalCents = laborCents + travelCents + partsCents;
  const platformFeeCents = Math.round(totalCents * platformFeeRate());
  const mechanicPayoutCents = totalCents - platformFeeCents;
  return {
    miles,
    laborCents,
    travelCents,
    partsCents,
    totalCents,
    platformFeeCents,
    mechanicPayoutCents,
    platformFeePercent: platformFeePercent(),
    laborCoveredCents: 0,
    customerLaborCents: laborCents,
  };
}

/** Customers on the monthly plan pay travel and parts. Labor stays in the mechanic payout. */
export function coverLabor(quote: Quote): Quote {
  const fullTotal = quote.laborCents + quote.travelCents + quote.partsCents;
  const platformFeeCents = Math.round(fullTotal * platformFeeRate());
  return {
    ...quote,
    laborCoveredCents: quote.laborCents,
    customerLaborCents: 0,
    totalCents: quote.travelCents + quote.partsCents,
    platformFeeCents,
    mechanicPayoutCents: fullTotal - platformFeeCents,
    platformFeePercent: platformFeePercent(),
  };
}

export function money(cents: number): string {
  return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
}
