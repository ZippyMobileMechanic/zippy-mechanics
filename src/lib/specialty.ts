import { createSession, currentUser, normalizeEmail, validEmail } from "./auth";
import { sql } from "./db";
import { addEvent } from "./jobs";
import { hashPassword } from "./password";
import { notifyUser } from "./push";
import { resolveIllinoisPlace } from "./place";
import { milesBetween } from "./geo";
import { notifyRequestSubmitted } from "./notify-email";

export type Specialty = "key_programming" | "towing";

export const KEY_NEEDS: Record<string, string> = {
  lost_all: "Lost all keys",
  spare: "Spare key",
  fob_not_working: "Key fob not working",
};

export const TOW_RUNS: Record<string, string> = {
  runs: "Runs and drives",
  rolls: "Rolls, but does not run",
  neither: "Does not run or roll",
};

export const TOW_EQUIPMENT: Record<string, string> = {
  flatbed: "Flatbed tow truck",
  wheel_lift: "Wheel-lift / wrecker",
  car_hauler: "Car hauler trailer",
  other: "Other",
};

const str = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

type Contact = { name: string; phone: string; email: string };

export function readContact(body: Record<string, unknown>): Contact | string {
  const name = str(body.name, 80);
  const phone = str(body.phone, 30);
  const email = normalizeEmail(str(body.email, 120));
  if (name.length < 2) return "Enter your name.";
  if (phone.replace(/\D/g, "").length < 7) return "Enter a phone number we can reach you at.";
  if (!validEmail(email)) return "Enter a valid email.";
  return { name, phone, email };
}

export function readVehicle(body: Record<string, unknown>): { year: number; make: string; model: string } | string {
  const year = Number(body.vehicleYear);
  const make = str(body.vehicleMake, 40);
  const model = str(body.vehicleModel, 40);
  if (!Number.isInteger(year) || year < 1980 || year > 2027) return "Enter the vehicle year.";
  if (!make || !model) return "Enter the vehicle make and model.";
  return { year, make, model };
}

/** Find or create the customer who owns this request. Guests get a guest customer record (no login needed). */
async function requesterFor(contact: Contact): Promise<{ id: string } | string> {
  const user = await currentUser();
  if (user && user.role === "customer") return { id: user.id };
  if (user) return "You are signed in with a " + user.role + " account. Log out to send this request as a customer.";
  const id = crypto.randomUUID();
  await sql(
    "insert into users (id, email, password_hash, name, role, phone, is_guest) values ($1, $2, $3, $4, 'customer', $5, true)",
    [id, "guest-" + id + "@guest.zippy.local", await hashPassword(crypto.randomUUID() + crypto.randomUUID()), contact.name, contact.phone],
  );
  await createSession(id);
  return { id };
}

export async function createSpecialtyRequest(kind: Specialty, body: Record<string, unknown>): Promise<Response> {
  const contact = readContact(body);
  if (typeof contact === "string") return Response.json({ error: contact }, { status: 400 });
  const vehicle = readVehicle(body);
  if (typeof vehicle === "string") return Response.json({ error: vehicle }, { status: 400 });
  const notes = str(body.notes, 600);

  let locationText = "";
  let problem = "";
  let need = "";
  let vin = "";
  let dropoff = "";
  let runs = "";
  if (kind === "key_programming") {
    locationText = str(body.location, 120);
    need = str(body.need, 40);
    if (!KEY_NEEDS[need]) return Response.json({ error: "Pick what you need: lost all keys, spare key, or fob not working." }, { status: 400 });
    vin = str(body.vin, 20).toUpperCase();
    if (vin && !/^[A-HJ-NPR-Z0-9]{11,17}$/.test(vin)) return Response.json({ error: "Check the VIN, or leave it blank." }, { status: 400 });
    problem = "Key Programming request: " + KEY_NEEDS[need] + "." + (vin ? " VIN " + vin + "." : "") + (notes ? " " + notes : "");
  } else {
    locationText = str(body.pickup, 120);
    dropoff = str(body.dropoff, 160);
    runs = str(body.runs, 20);
    if (!dropoff) return Response.json({ error: "Enter the drop-off location." }, { status: 400 });
    if (!TOW_RUNS[runs]) return Response.json({ error: "Tell us whether the vehicle runs or rolls." }, { status: 400 });
    problem = "Towing request. Drop-off: " + dropoff + ". Vehicle: " + TOW_RUNS[runs] + "." + (notes ? " " + notes : "");
  }
  if (!locationText) return Response.json({ error: kind === "towing" ? "Enter the pickup location." : "Enter your location or ZIP." }, { status: 400 });
  const place = await resolveIllinoisPlace(locationText);
  if (!place) return Response.json({ error: "Enter an Illinois town or a 5-digit ZIP code for the " + (kind === "towing" ? "pickup location." : "location.") }, { status: 400 });

  const requester = await requesterFor(contact);
  if (typeof requester === "string") return Response.json({ error: requester }, { status: 400 });

  const id = crypto.randomUUID();
  await sql(
    "insert into jobs (" +
      "id, customer_id, mechanic_id, status, service_type, problem, vehicle_year, vehicle_make, vehicle_model, " +
      "location_label, lat, lng, scheduled_at, quote_labor_cents, quote_travel_cents, quote_parts_cents, " +
      "quote_total_cents, platform_fee_cents, mechanic_payout_cents, payment_status, payment_provider, requester_kind, contact_phone, " +
      "is_key_programming, key_need, key_contact_name, key_contact_email, key_vin, is_towing, tow_dropoff, tow_runs" +
      ") values ($1,$2,null,'requested',$3,$4,$5,$6,$7,$8,$9,$10,now(),0,0,0,0,0,0,'unpaid','pending','customer',$11,$12,$13,$14,$15,$16,$17,$18,$19)",
    [
      id, requester.id, kind, problem, vehicle.year, vehicle.make, vehicle.model,
      place.label, place.lat, place.lng, contact.phone,
      kind === "key_programming", need, contact.name, contact.email, vin,
      kind === "towing", dropoff, runs,
    ],
  );
  await addEvent(id, "requested", (kind === "towing" ? "Towing" : "Key Programming") + " request from the home page. Quote on request.", requester.id);

  notifyRequestSubmitted([id]);
  const notified = await alertSpecialtyTechnicians(id, kind, place.lat, place.lng).catch(() => 0);
  return Response.json({ ok: true, id, notified });
}

/** Tell approved technicians who offer this service and cover the location. */
export async function alertSpecialtyTechnicians(jobId: string, kind: Specialty, lat: number, lng: number): Promise<number> {
  const rows = await sql<{ user_id: string; lat: number; lng: number; service_radius_miles: number; skills: string[] }>(
    "select user_id, lat, lng, service_radius_miles, skills from mechanic_profiles where status = 'approved' and not exists (select 1 from users owner_u where owner_u.id = mechanic_profiles.user_id and owner_u.role in ('admin', 'staff'))",
  );
  const matches = rows.filter((row) => Array.isArray(row.skills) && row.skills.includes(kind)
    && milesBetween(lat, lng, Number(row.lat), Number(row.lng)) <= Number(row.service_radius_miles));
  const label = kind === "towing" ? "Towing" : "Key Programming";
  for (const row of matches.slice(0, 10)) {
    await notifyUser(row.user_id, label + " request", "A new " + label + " request is near you. The first technician to accept gets it.", "/mechanic/jobs/" + jobId);
  }
  return matches.length;
}
