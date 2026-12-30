import { isResponse, requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { HIRE_DEFAULT_HOURS_PER_WEEK, HIRE_MAX_HOURS_PER_WEEK, HIRE_MAX_TECHNICIANS, HIRE_MIN_HOURLY_WAGE, HIRE_MIN_TECHNICIANS, HIRE_SERVICE_FEE_CENTS } from "@/lib/dealership-hire";
import { notifyHireRequestSubmitted } from "@/lib/notify-email";

export type HireRequest = {
  id: string;
  dealership_id: string;
  dealership_name: string;
  location: string;
  contact_name: string;
  contact_email: string;
  contact_phone: string;
  schedule: string;
  start_date: string | null;
  mechanics_needed: number;
  skills: string;
  pay_range: string;
  hourly_wage: number;
  hours_per_week: number;
  service_fee_cents: number;
  notes: string;
  status: "new" | "contacted" | "matched" | "closed";
  created_at: string;
  updated_at: string;
};

/** The dealership's own full-time hire requests, newest first. */
export async function GET() {
  const user = await requireUser(["dealership"]);
  if (isResponse(user)) return user;
  const requests = await sql<HireRequest>(
    "select id, dealership_id, dealership_name, location, contact_name, contact_email, contact_phone, schedule, start_date::text as start_date, " +
      "mechanics_needed, skills, pay_range, hourly_wage::float8 as hourly_wage, hours_per_week::float8 as hours_per_week, service_fee_cents, notes, status, created_at, updated_at from dealership_hire_requests where dealership_id = $1 order by created_at desc",
    [user.id],
  );
  return Response.json({ requests });
}

/**
 * Submit a full-time mechanic staffing request: $1,000/month Zippy service fee plus at least $50/hour
 * per technician, minimum 2 technicians.
 */
export async function POST(request: Request) {
  const user = await requireUser(["dealership"]);
  if (isResponse(user)) return user;
  const body = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const text = (key: string, max: number) => String(body[key] ?? "").trim().slice(0, max);
  const dealershipName = text("dealershipName", 80);
  const location = text("location", 160);
  const contactName = text("contactName", 80);
  const contactEmail = text("contactEmail", 120);
  const contactPhone = text("contactPhone", 40);
  const schedule = text("schedule", 300);
  const startDate = text("startDate", 10);
  const mechanicsNeeded = Number(body.mechanicsNeeded ?? HIRE_MIN_TECHNICIANS);
  const blank = (v: unknown) => v === undefined || v === null || String(v).trim() === "";
  const hourlyWage = blank(body.hourlyWage) ? HIRE_MIN_HOURLY_WAGE : Number(body.hourlyWage);
  const hoursPerWeek = blank(body.hoursPerWeek) ? HIRE_DEFAULT_HOURS_PER_WEEK : Number(body.hoursPerWeek);
  const skills = text("skills", 500);
  const payRange = text("payRange", 120);
  const notes = text("notes", 1000);

  if (dealershipName.length < 2) return Response.json({ error: "Enter the dealership name." }, { status: 400 });
  if (location.length < 2) return Response.json({ error: "Enter the dealership location." }, { status: 400 });
  if (contactName.length < 2) return Response.json({ error: "Enter a contact name." }, { status: 400 });
  if (!contactEmail && !contactPhone) return Response.json({ error: "Enter a contact email or phone number." }, { status: 400 });
  if (contactEmail && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(contactEmail)) return Response.json({ error: "Enter a valid contact email." }, { status: 400 });
  if (schedule.length < 3) return Response.json({ error: "Enter the schedule, such as the days and hours." }, { status: 400 });
  if (startDate && !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return Response.json({ error: "Enter the start date as a date." }, { status: 400 });
  if (!Number.isInteger(mechanicsNeeded) || mechanicsNeeded < HIRE_MIN_TECHNICIANS || mechanicsNeeded > HIRE_MAX_TECHNICIANS) {
    return Response.json({ error: "Full-time hire requires at least 2 technicians (up to 100)." }, { status: 400 });
  }
  if (!Number.isFinite(hourlyWage) || hourlyWage < HIRE_MIN_HOURLY_WAGE || hourlyWage > 1000) {
    return Response.json({ error: "The technician hourly wage must be at least $50 per hour." }, { status: 400 });
  }
  if (!Number.isFinite(hoursPerWeek) || hoursPerWeek < 1 || hoursPerWeek > HIRE_MAX_HOURS_PER_WEEK) {
    return Response.json({ error: "Enter hours per week from 1 to 168." }, { status: 400 });
  }

  const id = crypto.randomUUID();
  await sql(
    "insert into dealership_hire_requests (id, dealership_id, dealership_name, location, contact_name, contact_email, contact_phone, schedule, start_date, mechanics_needed, skills, pay_range, notes, hourly_wage, hours_per_week, service_fee_cents) " +
      "values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)",
    [id, user.id, dealershipName, location, contactName, contactEmail, contactPhone, schedule, startDate || null, mechanicsNeeded, skills, payRange || ("$" + hourlyWage.toFixed(2) + "/hour per technician"), notes, Math.round(hourlyWage * 100) / 100, hoursPerWeek, HIRE_SERVICE_FEE_CENTS],
  );
  notifyHireRequestSubmitted(id);
  return Response.json({ id, status: "new", serviceFeeCents: HIRE_SERVICE_FEE_CENTS });
}
