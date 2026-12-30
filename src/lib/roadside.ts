import { sql } from "./db";
import { milesBetween } from "./geo";
import { platformFeeRate } from "./fees";
import { withinAvailability } from "./sidejobs";
import type { Availability } from "./catalog";

export const DEFAULT_ROADSIDE_PRICE_CENTS = 14900;

/** Flat emergency roadside price, from ROADSIDE_PRICE_CENTS (default $149). */
export function roadsidePriceCents(): number {
  const raw = process.env.ROADSIDE_PRICE_CENTS?.trim();
  if (!raw) return DEFAULT_ROADSIDE_PRICE_CENTS;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 0 || value > 1000000) return DEFAULT_ROADSIDE_PRICE_CENTS;
  return value;
}

export const ROADSIDE_TYPES = [
  { id: "spare_tire", label: "Spare tire change", blurb: "We put on your spare tire.", skill: "tire", battery: false },
  { id: "jump_start", label: "Jump start", blurb: "A jump to get you running again.", skill: "battery", battery: false },
  { id: "battery", label: "Battery replacement", blurb: "The flat fee covers the service call. The new battery is added at the mechanic's battery price.", skill: "battery", battery: true },
  { id: "gas", label: "5-gallon gas delivery", blurb: "FREE GAS – 5 gallons included at no cost.", skill: "", battery: false },
] as const;

export type RoadsideTypeId = (typeof ROADSIDE_TYPES)[number]["id"];

export function roadsideType(id: string) {
  return ROADSIDE_TYPES.find((type) => type.id === id);
}

export type RoadsideMechanic = {
  user_id: string;
  display_name: string;
  lat: number;
  lng: number;
  service_radius_miles: number;
  skills: string[];
  battery_price_cents: number;
  rating_avg: string | number;
  miles: number;
};

/** Approved mechanics who cover this spot and can do this roadside service, nearest first. */
export async function nearestRoadsideMechanics(lat: number, lng: number, typeId: string): Promise<RoadsideMechanic[]> {
  const type = roadsideType(typeId);
  const rows = await sql<RoadsideMechanic>(
    "select user_id, display_name, lat, lng, service_radius_miles, skills, battery_price_cents, rating_avg from mechanic_profiles where status = 'approved' and not exists (select 1 from users owner_u where owner_u.id = mechanic_profiles.user_id and owner_u.role in ('admin', 'staff'))",
  );
  return rows
    .map((row) => ({ ...row, skills: Array.isArray(row.skills) ? row.skills : [], miles: milesBetween(lat, lng, Number(row.lat), Number(row.lng)) }))
    .filter((row) => row.miles <= row.service_radius_miles)
    .filter((row) => !type?.skill || row.skills.includes(type.skill) || row.skills.includes("other"))
    .sort((a, b) => a.miles - b.miles);
}

export type RoadsideQuote = {
  priceCents: number;
  batteryCents: number;
  totalCents: number;
  platformFeeCents: number;
  mechanicPayoutCents: number;
  platformFeePercent: number;
};

/**
 * Flat fee plus battery parts when relevant. The battery is a parts cost that passes through;
 * Zippy's 25% fee applies to the flat fee (there is no parts markup on the roadside battery).
 */
export function roadsideQuote(batteryCents: number): RoadsideQuote {
  const priceCents = roadsidePriceCents();
  const parts = Math.max(0, Math.round(batteryCents));
  const platformFeeCents = Math.round(priceCents * platformFeeRate());
  return {
    priceCents,
    batteryCents: parts,
    totalCents: priceCents + parts,
    platformFeeCents,
    mechanicPayoutCents: Math.max(0, Math.round(priceCents * 0.75)),
    platformFeePercent: Math.round(platformFeeRate() * 1000) / 10,
  };
}

/** Unassigned, paid emergency roadside or insurance inspection jobs near this mechanic that they have not passed on. */
export async function openEmergenciesFor(mechanicId: string): Promise<string[]> {
  const profile = await sql<{ lat: number; lng: number; service_radius_miles: number; skills: string[]; status: string; is_dealership_tech: boolean; availability: Availability }>(
    "select lat, lng, service_radius_miles, skills, status, is_dealership_tech, availability from mechanic_profiles where user_id = $1",
    [mechanicId],
  );
  const me = profile[0];
  if (!me || me.status !== "approved") return [];
  // Dealership techs only take side jobs inside their stated side-job windows.
  if (me.is_dealership_tech && !withinAvailability(me.availability, new Date())) return [];
  const skills = Array.isArray(me.skills) ? me.skills : [];
  const rows = await sql<{ id: string; lat: number; lng: number; roadside_type: string; is_inspection: boolean }>(
    "select j.id, j.lat, j.lng, j.roadside_type, j.is_inspection from jobs j " +
      "where (j.is_emergency or j.is_inspection) and j.mechanic_id is null and j.status = 'requested' " +
      "and j.payment_status in ('mock_authorized','stripe_authorized','mock_paid','stripe_paid','zelle_authorized','zelle_paid','cashapp_authorized','cashapp_paid') " +
      "and not exists (select 1 from job_events e where e.job_id = j.id and e.status = 'passed' and e.actor_id = $1)",
    [mechanicId],
  );
  return rows
    .filter((row) => milesBetween(Number(row.lat), Number(row.lng), Number(me.lat), Number(me.lng)) <= me.service_radius_miles)
    .filter((row) => {
      if (row.is_inspection) return !(skills.length > 0 && skills.every((skill) => skill === "key_programming" || skill === "towing"));
      const type = roadsideType(row.roadside_type);
      return !type?.skill || skills.includes(type.skill) || skills.includes("other");
    })
    .map((row) => row.id);
}

/** Alert the nearest available mechanics about a paid emergency roadside job. */
export async function alertNearbyMechanics(job: { id: string; lat: number; lng: number; roadside_type: string; is_inspection?: boolean }): Promise<number> {
  const { notifyUser } = await import("./push");
  const nearby = await nearestRoadsideMechanics(Number(job.lat), Number(job.lng), job.roadside_type);
  for (const mechanic of nearby.slice(0, 8)) {
    await notifyUser(
      mechanic.user_id,
      job.is_inspection ? "Claim photo inspection" : "Emergency roadside request",
      job.is_inspection
        ? "A paid insurance photo inspection is near you. The first mechanic to accept gets it."
        : "A paid emergency roadside job is near you. The first mechanic to accept gets it.",
      "/mechanic/jobs/" + job.id,
    );
  }
  return nearby.length;
}
