import { createSession, normalizeEmail, validEmail, validPassword } from "@/lib/auth";
import { findTown, SERVICES } from "@/lib/catalog";
import { sql } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { notifyOwnerMechanicApplication, sendWelcomeEmail } from "@/lib/notify-email";
import { windowsToAvailability, type SideJobWindows } from "@/lib/sidejobs";

const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Short application: dealership technicians who want side jobs as 1099 mechanics. No SSN is collected. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return Response.json({ error: "Missing application details." }, { status: 400 });
  if (/\b\d{3}-?\d{2}-?\d{4}\b/.test(JSON.stringify(body))) {
    return Response.json({ error: "Do not enter a Social Security number. Zippy does not collect SSNs here." }, { status: 400 });
  }
  const name = String(body.name ?? "").trim().slice(0, 80);
  const email = normalizeEmail(String(body.email ?? ""));
  const phone = String(body.phone ?? "").trim().slice(0, 30);
  const password = String(body.password ?? "");
  if (name.length < 2) return Response.json({ error: "Enter your name." }, { status: 400 });
  if (!validEmail(email)) return Response.json({ error: "Enter a valid email." }, { status: 400 });
  if (phone.replace(/\D/g, "").length < 7) return Response.json({ error: "Enter your phone number." }, { status: 400 });
  if (!validPassword(password)) return Response.json({ error: "Use a password with at least 8 characters." }, { status: 400 });

  const dealership = String(body.dealershipName ?? "").trim().slice(0, 80);
  if (dealership.length < 2) return Response.json({ error: "Enter the dealership where you work now." }, { status: 400 });
  const town = findTown(String(body.dealershipCity ?? ""));
  if (!town) return Response.json({ error: "Choose the Illinois town of your dealership." }, { status: 400 });
  const brands = String(body.brands ?? "").trim().slice(0, 200);
  if (brands.length < 2) return Response.json({ error: "Enter the brands you work on." }, { status: 400 });
  const years = Number(body.yearsExperience);
  if (!Number.isInteger(years) || years < 0 || years > 70) return Response.json({ error: "Enter your years of experience." }, { status: 400 });
  const certifications = (Array.isArray(body.certifications) ? body.certifications : String(body.certifications ?? "").split(","))
    .map((item) => String(item).trim().slice(0, 60))
    .filter(Boolean)
    .slice(0, 20);
  const serviceIds = new Set(SERVICES.map((service) => service.id as string));
  const specialties = (Array.isArray(body.specialties) ? body.specialties : []).map(String).filter((item) => serviceIds.has(item));
  if (specialties.length === 0) return Response.json({ error: "Pick at least one specialty." }, { status: 400 });

  const rawWindows = (body.windows ?? {}) as Partial<SideJobWindows>;
  const windows: SideJobWindows = {
    evenings: Boolean(rawWindows.evenings),
    weekends: Boolean(rawWindows.weekends),
    daysOff: (Array.isArray(rawWindows.daysOff) ? rawWindows.daysOff : []).map(String).filter((day) => DAYS.includes(day)),
    dayOffStart: TIME.test(String(rawWindows.dayOffStart ?? "")) ? String(rawWindows.dayOffStart) : "08:00",
    dayOffEnd: TIME.test(String(rawWindows.dayOffEnd ?? "")) ? String(rawWindows.dayOffEnd) : "17:00",
  };
  if (windows.daysOff.length > 0 && windows.dayOffStart >= windows.dayOffEnd) {
    return Response.json({ error: "Day-off hours must end after they start." }, { status: 400 });
  }
  if (!windows.evenings && !windows.weekends && windows.daysOff.length === 0) {
    return Response.json({ error: "Pick at least one side-job window: evenings, weekends, or days off." }, { status: 400 });
  }
  const radius = Number(body.radius);
  if (!Number.isInteger(radius) || radius < 5 || radius > 40) return Response.json({ error: "Service radius must be between 5 and 40 miles." }, { status: 400 });
  const ownTools = body.ownTools === true;
  const ownVehicle = body.ownVehicle === true;
  if (body.agree1099 !== true) return Response.json({ error: "Agree to the 1099 independent contractor terms." }, { status: 400 });
  const rate = Number(body.rateCents ?? 9000);
  const hourly = Number.isInteger(rate) && rate >= 4000 && rate <= 25000 ? rate : 9000;

  const existing = await sql("select id from users where email = $1", [email]);
  if (existing[0]) return Response.json({ error: "That email already has an account. Log in instead." }, { status: 409 });

  const id = crypto.randomUUID();
  await sql(
    "insert into users (id, email, password_hash, name, role, phone) values ($1, $2, $3, $4, 'mechanic', $5)",
    [id, email, await hashPassword(password), name, phone],
  );
  await sql(
    "insert into mechanic_profiles (" +
      "user_id, display_name, bio, city, lat, lng, service_radius_miles, hourly_rate_cents, skills, certifications, tools, vehicle, availability, " +
      "status, contractor_ack, is_dealership_tech, dealership_employer, dealership_city, brands, years_experience, side_job_windows, has_own_tools, has_own_vehicle" +
      ") values ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10::jsonb,$11,$12,$13::jsonb,'pending',true,true,$14,$15,$16,$17,$18::jsonb,$19,$20)",
    [
      id,
      name,
      "Dealership technician at " + dealership + " (" + town.name + ") taking side jobs. " + years + " years of experience. Brands: " + brands + ".",
      town.name,
      town.lat,
      town.lng,
      radius,
      hourly,
      JSON.stringify(specialties),
      JSON.stringify(certifications),
      ownTools ? "Own tools" : "No own tools listed",
      ownVehicle ? "Own vehicle" : "No own vehicle listed",
      JSON.stringify(windowsToAvailability(windows)),
      dealership,
      town.name,
      brands,
      years,
      JSON.stringify(windows),
      ownTools,
      ownVehicle,
    ],
  );
  await createSession(id);
  sendWelcomeEmail({ email, name, kind: "mechanic" });
  notifyOwnerMechanicApplication({ kind: "dealership technician application", name, area: town.name });
  return Response.json({ ok: true, role: "mechanic", status: "pending" });
}
