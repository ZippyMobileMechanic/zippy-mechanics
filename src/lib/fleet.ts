import { sql } from "./db";
import { milesBetween } from "./geo";
import { quoteJob, type Quote } from "./pricing";
import { SERVICE_BY_ID, type Availability, type ServiceId } from "./catalog";

export type FleetProfile = {
  user_id: string;
  company_name: string;
  contact_name: string;
  fleet_size: number;
  city: string;
  lat: number;
  lng: number;
};

export type FleetVehicle = {
  id: string;
  owner_id: string;
  vehicle_year: number;
  vehicle_make: string;
  vehicle_model: string;
  unit_number: string;
  plate: string;
  mileage: number;
  retired: boolean;
};

export type FleetRequestItem = {
  vehicleId: string;
  serviceType: string;
  problem: string;
};

export async function fleetProfile(userId: string): Promise<FleetProfile | null> {
  const rows = await sql<FleetProfile>("select * from fleet_profiles where user_id = $1", [userId]);
  return rows[0] ?? null;
}

export async function fleetVehicles(userId: string, includeRetired = false): Promise<FleetVehicle[]> {
  return sql<FleetVehicle>(
    "select * from fleet_vehicles where owner_id = $1 and ($2 or not retired) order by unit_number, vehicle_make, vehicle_model",
    [userId, includeRetired],
  );
}

export function validateVehicle(body: Record<string, unknown> | null): { error: string } | {
  year: number; make: string; model: string; unit: string; plate: string; mileage: number;
} {
  const year = Number(body?.year);
  const make = String(body?.make ?? "").trim().slice(0, 40);
  const model = String(body?.model ?? "").trim().slice(0, 40);
  const unit = String(body?.unitNumber ?? "").trim().slice(0, 40);
  const plate = String(body?.plate ?? "").trim().slice(0, 20);
  const mileage = body?.mileage === "" || body?.mileage === undefined || body?.mileage === null ? 0 : Number(body.mileage);
  if (!Number.isInteger(year) || year < 1980 || year > 2027) return { error: "Enter the vehicle year." };
  if (make.length < 2 || model.length < 1) return { error: "Enter the make and model." };
  if (!unit && !plate) return { error: "Enter a unit number or plate." };
  if (!Number.isInteger(mileage) || mileage < 0 || mileage > 2000000) return { error: "Enter the mileage as a whole number." };
  return { year, make, model, unit, plate, mileage };
}

type MechanicRow = {
  user_id: string;
  display_name: string;
  lat: number;
  lng: number;
  service_radius_miles: number;
  hourly_rate_cents: number;
  skills: string[];
  status: string;
  is_dealership_tech: boolean;
  availability: Availability;
  payout_percent: number;
};

export async function fleetMechanic(mechanicId: string): Promise<MechanicRow | null> {
  const rows = await sql<MechanicRow>(
    "select user_id, display_name, lat, lng, service_radius_miles, hourly_rate_cents, skills, status, is_dealership_tech, availability, payout_percent from mechanic_profiles where user_id = $1 and not exists (select 1 from users owner_u where owner_u.id = mechanic_profiles.user_id and owner_u.role in ('admin', 'staff'))",
    [mechanicId],
  );
  return rows[0] ?? null;
}

export function quoteForVehicle(mechanic: MechanicRow, serviceType: string, lat: number, lng: number): Quote {
  return quoteJob({
    serviceType: SERVICE_BY_ID[serviceType as ServiceId] ? serviceType : "other",
    hourlyRateCents: mechanic.hourly_rate_cents,
    customerLat: lat,
    customerLng: lng,
    mechanicLat: Number(mechanic.lat),
    mechanicLng: Number(mechanic.lng),
    payoutPercent: Number(mechanic.payout_percent ?? 75),
  });
}

export function mechanicCovers(mechanic: MechanicRow, lat: number, lng: number): boolean {
  return mechanic.status === "approved" && milesBetween(lat, lng, Number(mechanic.lat), Number(mechanic.lng)) <= mechanic.service_radius_miles;
}
