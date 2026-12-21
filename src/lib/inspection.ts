import { sql } from "./db";
import { platformFeeRate } from "./fees";

export const DEFAULT_INSPECTION_PRICE_CENTS = 14900;

/** Flat fee per claim photo inspection, from INSURANCE_PHOTO_FEE in dollars (default $149). */
export function inspectionPriceCents(): number {
  const raw = process.env.INSURANCE_PHOTO_FEE?.trim();
  if (!raw) return DEFAULT_INSPECTION_PRICE_CENTS;
  const dollars = Number(raw.replace(/^\$/, ""));
  if (!Number.isFinite(dollars) || dollars < 0 || dollars > 10000) return DEFAULT_INSPECTION_PRICE_CENTS;
  return Math.round(dollars * 100);
}

export function inspectionQuote() {
  const totalCents = inspectionPriceCents();
  const platformFeeCents = Math.round(totalCents * platformFeeRate());
  return {
    totalCents,
    platformFeeCents,
    mechanicPayoutCents: totalCents - platformFeeCents,
    platformFeePercent: Math.round(platformFeeRate() * 1000) / 10,
  };
}

export const PHOTO_CHECKLIST = [
  { slot: "front", label: "Front" },
  { slot: "rear", label: "Rear" },
  { slot: "driver_side", label: "Driver side" },
  { slot: "passenger_side", label: "Passenger side" },
  { slot: "corner_front_left", label: "Front-left corner" },
  { slot: "corner_front_right", label: "Front-right corner" },
  { slot: "corner_rear_left", label: "Rear-left corner" },
  { slot: "corner_rear_right", label: "Rear-right corner" },
  { slot: "vin", label: "VIN plate" },
  { slot: "odometer", label: "Odometer" },
  { slot: "damage", label: "Damage close-up" },
] as const;

export const EXTRA_SLOT = "extra";
export const MAX_PHOTO_BYTES = 3 * 1024 * 1024;
export const MAX_PHOTOS_PER_JOB = 40;

export function slotLabel(slot: string): string {
  if (slot === EXTRA_SLOT) return "Extra photo";
  return PHOTO_CHECKLIST.find((item) => item.slot === slot)?.label ?? slot;
}

export function isValidSlot(slot: string): boolean {
  return slot === EXTRA_SLOT || PHOTO_CHECKLIST.some((item) => item.slot === slot);
}

export type PhotoMeta = {
  id: string;
  slot: string;
  note: string;
  mime_type: string;
  byte_size: number;
  taken_at: string;
};

export async function photoList(jobId: string): Promise<PhotoMeta[]> {
  return sql<PhotoMeta>(
    "select id, slot, note, mime_type, byte_size, taken_at from inspection_photos where job_id = $1 order by taken_at asc",
    [jobId],
  );
}

export function missingSlots(photos: { slot: string }[]): string[] {
  const have = new Set(photos.map((photo) => photo.slot));
  return PHOTO_CHECKLIST.filter((item) => !have.has(item.slot)).map((item) => item.label);
}
