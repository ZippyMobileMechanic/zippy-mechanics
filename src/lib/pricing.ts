import { PLATFORM_FEE_RATE, SERVICE_BY_ID, type ServiceId } from "./catalog";
import { milesBetween } from "./geo";

export type Quote = {
  miles: number;
  laborCents: number;
  travelCents: number;
  partsCents: number;
  totalCents: number;
  platformFeeCents: number;
  mechanicPayoutCents: number;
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
  const platformFeeCents = Math.round(totalCents * PLATFORM_FEE_RATE);
  const mechanicPayoutCents = totalCents - platformFeeCents;
  return {
    miles,
    laborCents,
    travelCents,
    partsCents,
    totalCents,
    platformFeeCents,
    mechanicPayoutCents,
  };
}

export function money(cents: number): string {
  return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
}
