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
  let partsCents = service.partsCents;
  let laborCents: number;
  let totalCents: number;
  if (typeof service.startingPriceCents === "number") {
    // Market-based starting price covers labor, travel within 3 miles and the parts estimate.
    // Travel beyond 3 miles is added the same way as before. The mechanic's hourly rate is not used.
    const extraTravelCents = travelCents - 1200;
    totalCents = service.startingPriceCents + extraTravelCents;
    if (partsCents > totalCents - travelCents) partsCents = Math.max(0, totalCents - travelCents);
    laborCents = totalCents - travelCents - partsCents;
  } else {
    laborCents = Math.round(service.laborHours * input.hourlyRateCents);
    totalCents = laborCents + travelCents + partsCents;
  }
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
