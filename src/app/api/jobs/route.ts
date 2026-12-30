import { isInPersonService } from "@/lib/in-person-quotes";
import { notifyUser } from "@/lib/push";
import { isResponse, requireUser } from "@/lib/auth";
import { SERVICE_BY_ID, type ServiceId } from "@/lib/catalog";
import { sql } from "@/lib/db";
import { addEvent, listJobsFor } from "@/lib/jobs";
import { withinAvailability } from "@/lib/sidejobs";
import type { Availability } from "@/lib/catalog";
import { milesBetween } from "@/lib/geo";
import { quoteJob } from "@/lib/pricing";
import { applyJobSplit } from "@/lib/split";
import { unassignedQuote } from "@/lib/unassigned";
import { notifyMechanicAssigned, notifyRequestSubmitted } from "@/lib/notify-email";

export async function GET() {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const jobs = await listJobsFor(user);
  return Response.json({ jobs });
}

export async function POST(request: Request) {
  const user = await requireUser(["customer", "dealership"]);
  if (isResponse(user)) return user;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return Response.json({ error: "Missing booking details." }, { status: 400 });

  const mechanicId = String(body.mechanicId ?? "");
  const serviceType = String(body.serviceType ?? "");
  const problem = String(body.problem ?? "").trim();
  const vehicleYear = Number(body.vehicleYear);
  const vehicleMake = String(body.vehicleMake ?? "").trim();
  const vehicleModel = String(body.vehicleModel ?? "").trim();
  const locationLabel = String(body.locationLabel ?? "").trim();
  const lat = Number(body.lat);
  const lng = Number(body.lng);
  const scheduledAt = String(body.scheduledAt ?? "");
  const stockNumber = String(body.stockNumber ?? "").trim().slice(0, 40);

  if (!SERVICE_BY_ID[serviceType as ServiceId]) {
    return Response.json({ error: "Pick a service." }, { status: 400 });
  }
  if (problem.length < 8) return Response.json({ error: "Describe the problem in a sentence." }, { status: 400 });
  if (!Number.isInteger(vehicleYear) || vehicleYear < 1980 || vehicleYear > 2027) {
    return Response.json({ error: "Enter the vehicle year." }, { status: 400 });
  }
  if (vehicleMake.length < 2 || vehicleModel.length < 1) {
    return Response.json({ error: "Enter the make and model." }, { status: 400 });
  }
  if (!locationLabel || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return Response.json({ error: "Choose where the car is." }, { status: 400 });
  }
  const when = new Date(scheduledAt);
  if (Number.isNaN(when.getTime()) || when.getTime() < Date.now()) {
    return Response.json({ error: "Pick a time that is still ahead." }, { status: 400 });
  }

  const profiles = await sql<{
    user_id: string;
    lat: number;
    lng: number;
    service_radius_miles: number;
    hourly_rate_cents: number;
    payout_percent: number;
    skills: string[];
    status: string;
    is_dealership_tech: boolean;
    availability: Availability;
  }>(
    `select user_id, lat, lng, service_radius_miles, hourly_rate_cents, skills, status, is_dealership_tech, availability, payout_percent
     from mechanic_profiles where user_id = $1 and not exists (select 1 from users owner_u where owner_u.id = mechanic_profiles.user_id and owner_u.role in ('admin', 'staff'))`,
    [/^[0-9a-f-]{36}$/i.test(mechanicId) ? mechanicId : "00000000-0000-0000-0000-000000000000"],
  );
  const mechanic = profiles[0];
  // No mechanic picked: nobody approved covers this spot or service. Zippy takes the request and assigns a mechanic.
  const unassigned = !mechanicId;
  if (!unassigned && (!mechanic || mechanic.status !== "approved")) {
    return Response.json({ error: "That mechanic is not taking jobs." }, { status: 400 });
  }
  const miles = unassigned ? 0 : milesBetween(lat, lng, Number(mechanic.lat), Number(mechanic.lng));
  if (!unassigned && mechanic.is_dealership_tech && !withinAvailability(mechanic.availability, when)) {
    return Response.json({ error: "That dealership technician only takes side jobs during their side-job windows. Pick one of their open times." }, { status: 400 });
  }
  if (!unassigned && miles > mechanic.service_radius_miles) {
    return Response.json({ error: "That mechanic is outside their service area for this location." }, { status: 400 });
  }

  // Customers pay per repair: the quote is always the full labor + travel + parts.
  const quote = unassigned ? unassignedQuote(serviceType, lat, lng) : quoteJob({
    serviceType,
    hourlyRateCents: mechanic.hourly_rate_cents,
    customerLat: lat,
    customerLng: lng,
    mechanicLat: Number(mechanic.lat),
    mechanicLng: Number(mechanic.lng),
    payoutPercent: Number(mechanic.payout_percent ?? 75),
  });

  let dealershipName = "";
  if (user.role === "dealership") {
    const dealerships = await sql<{ dealership_name: string }>(
      "select dealership_name from dealership_profiles where user_id = $1",
      [user.id],
    );
    dealershipName = dealerships[0]?.dealership_name ?? user.name;
    if (!stockNumber) return Response.json({ error: "Enter the stock number for this vehicle." }, { status: 400 });
  }

  const id = crypto.randomUUID();
  await sql(
    `insert into jobs (
       id, customer_id, mechanic_id, status, service_type, problem, vehicle_year, vehicle_make, vehicle_model,
       location_label, lat, lng, scheduled_at, quote_labor_cents, quote_travel_cents, quote_parts_cents,
       quote_total_cents, platform_fee_cents, mechanic_payout_cents, payment_status, payment_provider,
       requester_kind, stock_number, dealership_name, labor_covered_cents, is_in_person_quote
     ) values ($1,$2,$3,'requested',$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,'unpaid','pending',$19,$20,$21,$22,$23)`,
    [
      id,
      user.id,
      unassigned ? null : mechanicId,
      serviceType,
      problem,
      vehicleYear,
      vehicleMake,
      vehicleModel,
      locationLabel,
      lat,
      lng,
      when.toISOString(),
      quote.laborCents,
      quote.travelCents,
      quote.partsCents,
      quote.totalCents,
      quote.platformFeeCents,
      quote.mechanicPayoutCents,
      user.role === "dealership" ? "dealership" : "customer",
      stockNumber,
      dealershipName,
      quote.laborCoveredCents,
      isInPersonService(serviceType),
    ],
  );
  await addEvent(
    id,
    "requested",
    isInPersonService(serviceType)
      ? "In-person quote visit requested. The mechanic will send the final price for approval after seeing the vehicle."
      : user.role === "dealership"
      ? "Dealership requested a mechanic. Payment is needed before the mechanic is notified."
      : "Visit requested. Payment is needed before the mechanic is notified.",
    user.id,
  );
  const stored = await applyJobSplit(id, unassigned ? null : mechanicId);
  if (stored) {
    quote.mechanicPayoutCents = stored.mechanicPayoutCents;
    quote.platformFeeCents = stored.platformFeeCents;
    quote.platformFeePercent = 100 - stored.payoutPercent;
  }
  if (unassigned) {
    await addEvent(id, "requested", "No approved mechanic covered this spot yet. Waiting for Zippy to assign a mechanic.", user.id);
  }
  if (!unassigned && isInPersonService(serviceType)) {
    await notifyUser(mechanicId, "New in-person quote visit", "A customer requested an in-person quote visit. Accept it to schedule the visit.", "/mechanic/jobs/" + id).catch(() => undefined);
  }
  notifyRequestSubmitted([id]);
  if (!unassigned) notifyMechanicAssigned(id, mechanicId);
  return Response.json({ id, quote });
}
