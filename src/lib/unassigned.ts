import { quoteJob, type Quote } from "./pricing";
import { DEFAULT_PAYOUT_PERCENT } from "./split";

/**
 * Quote for a request that no approved mechanic covers yet. Zippy assigns a mechanic afterwards,
 * so the price uses the service's starting price with the base travel fee (no extra-mile travel)
 * and the default payout split. Prices are otherwise the same as a normal booking.
 */
export function unassignedQuote(serviceType: string, lat: number, lng: number): Quote {
  return quoteJob({
    serviceType,
    hourlyRateCents: 9000,
    customerLat: lat,
    customerLng: lng,
    mechanicLat: lat,
    mechanicLng: lng,
    payoutPercent: DEFAULT_PAYOUT_PERCENT,
  });
}

/** Arrival windows for an unassigned request: the next 4 days, 8 AM to 5 PM, at least 45 minutes ahead. */
export function openSlots(now = new Date()): string[] {
  const slots: string[] = [];
  for (let day = 0; day < 4 && slots.length < 12; day += 1) {
    for (let hour = 8; hour < 17; hour += 1) {
      const slot = new Date(now);
      slot.setDate(now.getDate() + day);
      slot.setHours(hour, 0, 0, 0);
      if (slot.getTime() < now.getTime() + 45 * 60 * 1000) continue;
      slots.push(slot.toISOString());
      if (slots.length >= 12) break;
    }
  }
  return slots;
}

