import { isInPersonService } from "@/lib/in-person-quotes";
import { notifyUser } from "@/lib/push";
import { applyJobSplit } from "@/lib/split";
import { withinAvailability } from "@/lib/sidejobs";
import { isResponse, requireUser } from "@/lib/auth";
import { SERVICE_BY_ID, type ServiceId } from "@/lib/catalog";
import { sql } from "@/lib/db";
import { fleetMechanic, mechanicCovers, quoteForVehicle } from "@/lib/fleet";
import { addEvent } from "@/lib/jobs";
import { platformFeePercent } from "@/lib/fees";
import { unassignedQuote } from "@/lib/unassigned";
import { notifyMechanicAssigned, notifyRequestSubmitted } from "@/lib/notify-email";

type VehicleInput = {
  vin?: string;
  stockNumber?: string;
  year?: string | number;
  make?: string;
  model?: string;
  serviceType?: string;
  problem?: string;
};

type Body = {
  mechanicId?: string;
  lat?: number;
  lng?: number;
  locationLabel?: string;
  scheduledAt?: string;
  vehicles?: VehicleInput[];
  preview?: boolean;
};

type Line = {
  vin: string;
  stockNumber: string;
  year: number;
  make: string;
  model: string;
  serviceType: string;
  problem: string;
};

async function prepare(body: Body) {
  const raw = Array.isArray(body.vehicles) ? body.vehicles : [];
  if (raw.length === 0) return { error: "Add at least one vehicle." };
  if (raw.length > 25) return { error: "Request up to 25 vehicles at a time." };
  const lines: Line[] = [];
  for (let i = 0; i < raw.length; i++) {
    const v = raw[i];
    const n = "Vehicle " + (i + 1) + ": ";
    const vin = String(v.vin ?? "").trim().toUpperCase().replace(/\s/g, "");
    const stockNumber = String(v.stockNumber ?? "").trim().slice(0, 40);
    const year = Number(v.year);
    const make = String(v.make ?? "").trim().slice(0, 40);
    const model = String(v.model ?? "").trim().slice(0, 40);
    const serviceType = String(v.serviceType ?? "");
    const problem = String(v.problem ?? "").trim().slice(0, 500);
    if (vin && !/^[A-HJ-NPR-Z0-9]{11,17}$/.test(vin)) return { error: n + "enter a valid VIN (11 to 17 letters and numbers), or leave it blank." };
    if (!vin && !stockNumber) return { error: n + "enter the VIN or a stock number." };
    if (!Number.isInteger(year) || year < 1980 || year > 2027) return { error: n + "enter the vehicle year." };
    if (make.length < 2 || model.length < 1) return { error: n + "enter the make and model." };
    if (!SERVICE_BY_ID[serviceType as ServiceId]) return { error: n + "pick a service." };
    if (problem.length < 8) return { error: n + "describe what it needs in a sentence." };
    lines.push({ vin, stockNumber, year, make, model, serviceType, problem });
  }
  const lat = Number(body.lat);
  const lng = Number(body.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return { error: "Choose the lot location." };
  // No mechanic picked: nobody approved covers this location. Zippy takes the request and assigns a mechanic.
  const unassigned = !String(body.mechanicId ?? "").trim();
  const mechanic = unassigned ? null : await fleetMechanic(String(body.mechanicId ?? ""));
  if (!unassigned && (!mechanic || !mechanicCovers(mechanic, lat, lng))) return { error: "That mechanic is not available for this location." };
  const priced = lines.map((line) => ({ ...line, quote: mechanic ? quoteForVehicle(mechanic, line.serviceType, lat, lng) : unassignedQuote(line.serviceType, lat, lng) }));
  const totals = {
    totalCents: priced.reduce((sum, line) => sum + line.quote.totalCents, 0),
    platformFeeCents: priced.reduce((sum, line) => sum + line.quote.platformFeeCents, 0),
    mechanicPayoutCents: priced.reduce((sum, line) => sum + line.quote.mechanicPayoutCents, 0),
    platformFeePercent: platformFeePercent(),
  };
  return { lines: priced, totals, mechanic, unassigned, lat, lng };
}

function publicLines(lines: { vin: string; stockNumber: string; year: number; make: string; model: string; serviceType: string; quote: unknown }[]) {
  return lines.map((line) => ({
    vin: line.vin,
    stockNumber: line.stockNumber,
    vehicle: line.year + " " + line.make + " " + line.model,
    serviceType: line.serviceType,
    quote: line.quote,
  }));
}

/** Dealership one-time service: preview per-vehicle quotes, or create one unpaid job per vehicle in one batch. */
export async function POST(request: Request) {
  const user = await requireUser(["dealership"]);
  if (isResponse(user)) return user;
  const body = ((await request.json().catch(() => null)) ?? {}) as Body;
  const ready = await prepare(body);
  if ("error" in ready) return Response.json({ error: ready.error }, { status: 400 });

  if (body.preview) {
    return Response.json({ lines: publicLines(ready.lines), totals: ready.totals, mechanicName: ready.mechanic?.display_name ?? "" });
  }

  const when = new Date(String(body.scheduledAt ?? ""));
  if (ready.mechanic?.is_dealership_tech && !withinAvailability(ready.mechanic.availability, when)) {
    return Response.json({ error: "That dealership technician only takes side jobs during their side-job windows. Pick one of their open times." }, { status: 400 });
  }
  if (Number.isNaN(when.getTime()) || when.getTime() < Date.now()) {
    return Response.json({ error: "Pick a time that is still ahead." }, { status: 400 });
  }
  const locationLabel = String(body.locationLabel ?? "").trim().slice(0, 120);
  if (!locationLabel) return Response.json({ error: "Choose the lot location." }, { status: 400 });
  const profiles = await sql<{ dealership_name: string }>("select dealership_name from dealership_profiles where user_id = $1", [user.id]);
  const dealershipName = profiles[0]?.dealership_name ?? user.name;
  const batchId = crypto.randomUUID();
  const jobIds: string[] = [];
  for (const line of ready.lines) {
    const id = crypto.randomUUID();
    await sql(
      "insert into jobs (" +
        "id, customer_id, mechanic_id, status, service_type, problem, vehicle_year, vehicle_make, vehicle_model, " +
        "location_label, lat, lng, scheduled_at, quote_labor_cents, quote_travel_cents, quote_parts_cents, " +
        "quote_total_cents, platform_fee_cents, mechanic_payout_cents, payment_status, payment_provider, " +
        "requester_kind, stock_number, dealership_name, labor_covered_cents, vin, fleet_batch_id, is_in_person_quote" +
        ") values ($1,$2,$3,'requested',$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,'unpaid','pending','dealership',$19,$20,0,$21,$22," + (isInPersonService(line.serviceType) ? "true" : "false") + ")",
      [
        id,
        user.id,
        ready.mechanic?.user_id ?? null,
        line.serviceType,
        line.problem,
        line.year,
        line.make,
        line.model,
        locationLabel,
        ready.lat,
        ready.lng,
        when.toISOString(),
        line.quote.laborCents,
        line.quote.travelCents,
        line.quote.partsCents,
        line.quote.totalCents,
        line.quote.platformFeeCents,
        line.quote.mechanicPayoutCents,
        line.stockNumber,
        dealershipName,
        line.vin,
        batchId,
      ],
    );
    await addEvent(
      id,
      "requested",
      isInPersonService(line.serviceType)
        ? "In-person quote visit requested. The mechanic will send the final price for approval after seeing the vehicle."
        : dealershipName + " requested one-time service (" + ready.lines.length + " vehicle" + (ready.lines.length === 1 ? "" : "s") + " in this request). Payment is needed before the mechanic is notified.",
      user.id,
    );
    jobIds.push(id);
  }
  for (const jobId of jobIds) await applyJobSplit(jobId, ready.mechanic?.user_id ?? null);
  if (ready.unassigned) {
    for (const jobId of jobIds) await addEvent(jobId, "requested", "No approved mechanic covered this location yet. Waiting for Zippy to assign a mechanic.", user.id);
  }
  const inPersonIds = jobIds.filter((_, index) => isInPersonService(ready.lines[index].serviceType));
  if (inPersonIds.length > 0 && ready.mechanic) {
    await notifyUser(ready.mechanic.user_id, "New in-person quote visit", "A customer requested an in-person quote visit. Accept it to schedule the visit.", "/mechanic/jobs/" + inPersonIds[0]).catch(() => undefined);
  }
  notifyRequestSubmitted(jobIds);
  if (ready.mechanic) for (const jobId of jobIds) notifyMechanicAssigned(jobId, ready.mechanic.user_id);
  return Response.json({ batchId, jobIds, lines: publicLines(ready.lines), totals: ready.totals });
}
