import { SERVICE_BY_ID, type ServiceId } from "./catalog";
import { platformFeePercent } from "./fees";
import { DEFAULT_PAYOUT_PERCENT, splitJob } from "./split";
import { milesBetween } from "./geo";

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
  if (service.quoteInPerson) {
    return {
      miles,
      laborCents: 0,
      travelCents: 0,
      partsCents: 0,
      totalCents: 0,
      platformFeeCents: 0,
      mechanicPayoutCents: 0,
      platformFeePercent: 100 - (input.payoutPercent ?? DEFAULT_PAYOUT_PERCENT),
      laborCoveredCents: 0,
      customerLaborCents: 0,
    };
  }
  const travelCents = 1200 + Math.round(Math.max(0, miles - 3) * 175);
  // Labor-only starting price. Parts are never baked into the booking: they are quoted separately
  // after diagnosis (cost + markup) and approved and paid before Zippy orders them.
  const partsCents = 0;
  const laborCents =
    typeof service.startingPriceCents === "number"
      ? service.startingPriceCents
      : Math.round(service.laborHours * input.hourlyRateCents);
  const totalCents = laborCents + travelCents;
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

export function money(cents: number): string {
  return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
}
