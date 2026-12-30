import { isInPersonService } from "@/lib/in-person-quotes";
import { notifyUser } from "@/lib/push";
import { withinAvailability } from "@/lib/sidejobs";
import { isResponse, requireUser } from "@/lib/auth";
import { SERVICE_BY_ID, type ServiceId } from "@/lib/catalog";
import { sql } from "@/lib/db";
import { fleetMechanic, fleetProfile, fleetVehicles, mechanicCovers, quoteForVehicle, type FleetRequestItem } from "@/lib/fleet";
import { addEvent } from "@/lib/jobs";
import { platformFeePercent } from "@/lib/fees";
import { unassignedQuote } from "@/lib/unassigned";
import { notifyMechanicAssigned, notifyRequestSubmitted } from "@/lib/notify-email";
import { applyJobSplit } from "@/lib/split";

type Body = {
  mechanicId?: string;
  lat?: number;
  lng?: number;
  locationLabel?: string;
  scheduledAt?: string;
  items?: FleetRequestItem[];
  preview?: boolean;
};

async function prepare(userId: string, body: Body) {
  const items = Array.isArray(body.items) ? body.items : [];
  if (items.length === 0) return { error: "Pick at least one vehicle." };
  if (items.length > 25) return { error: "Request up to 25 vehicles at a time." };
  const ids = new Set(items.map((item) => item.vehicleId));
  if (ids.size !== items.length) return { error: "Each vehicle can be listed once." };
  const vehicles = await fleetVehicles(userId);
  const chosen = [];
  for (const item of items) {
    const vehicle = vehicles.find((v) => v.id === item.vehicleId);
    if (!vehicle) return { error: "One of the vehicles is not in your fleet." };
    const serviceType = String(item.serviceType ?? "");
    if (!SERVICE_BY_ID[serviceType as ServiceId]) return { error: "Pick a service for each vehicle." };
    const problem = String(item.problem ?? "").trim().slice(0, 500);
    if (problem.length < 8) return { error: "Describe what each vehicle needs in a sentence." };
    chosen.push({ vehicle, serviceType, problem });
  }
  const lat = Number(body.lat);
  const lng = Number(body.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return { error: "Choose where the vehicles are." };
  // No mechanic picked: nobody approved covers this location. Zippy takes the request and assigns a mechanic.
  const unassigned = !String(body.mechanicId ?? "").trim();
  const mechanic = unassigned ? null : await fleetMechanic(String(body.mechanicId ?? ""));
  if (!unassigned && (!mechanic || !mechanicCovers(mechanic, lat, lng))) return { error: "That mechanic is not available for this location." };
  const lines = chosen.map((entry) => ({ ...entry, quote: mechanic ? quoteForVehicle(mechanic, entry.serviceType, lat, lng) : unassignedQuote(entry.serviceType, lat, lng) }));
  const totals = {
    totalCents: lines.reduce((sum, line) => sum + line.quote.totalCents, 0),
    platformFeeCents: lines.reduce((sum, line) => sum + line.quote.platformFeeCents, 0),
    mechanicPayoutCents: lines.reduce((sum, line) => sum + line.quote.mechanicPayoutCents, 0),
    platformFeePercent: platformFeePercent(),
  };
  return { lines, totals, mechanic, unassigned, lat, lng };
}

/** Preview combined quotes, or create one unpaid job per vehicle in a single batch. */
export async function POST(request: Request) {
  const user = await requireUser(["fleet"]);
  if (isResponse(user)) return user;
  const body = ((await request.json().catch(() => null)) ?? {}) as Body;
  const ready = await prepare(user.id, body);
  if ("error" in ready) return Response.json({ error: ready.error }, { status: 400 });

  const previewLines = ready.lines.map((line) => ({
    vehicleId: line.vehicle.id,
    unitNumber: line.vehicle.unit_number,
    plate: line.vehicle.plate,
    vehicle: line.vehicle.vehicle_year + " " + line.vehicle.vehicle_make + " " + line.vehicle.vehicle_model,
    serviceType: line.serviceType,
    quote: line.quote,
  }));
  if (body.preview) return Response.json({ lines: previewLines, totals: ready.totals, mechanicName: ready.mechanic?.display_name ?? "" });

  const when = new Date(String(body.scheduledAt ?? ""));
  if (ready.mechanic?.is_dealership_tech && !withinAvailability(ready.mechanic.availability, when)) {
    return Response.json({ error: "That dealership technician only takes side jobs during their side-job windows. Pick one of their open times." }, { status: 400 });
  }
  if (Number.isNaN(when.getTime()) || when.getTime() < Date.now()) {
    return Response.json({ error: "Pick a time that is still ahead." }, { status: 400 });
  }
  const locationLabel = String(body.locationLabel ?? "").trim().slice(0, 120);
  if (!locationLabel) return Response.json({ error: "Choose where the vehicles are." }, { status: 400 });
  const profile = await fleetProfile(user.id);
  const company = profile?.company_name ?? user.name;
  const batchId = crypto.randomUUID();
  const jobIds: string[] = [];
  for (const line of ready.lines) {
    const id = crypto.randomUUID();
    const unit = line.vehicle.unit_number || line.vehicle.plate;
    await sql(
      "insert into jobs (" +
        "id, customer_id, mechanic_id, status, service_type, problem, vehicle_year, vehicle_make, vehicle_model, " +
        "location_label, lat, lng, scheduled_at, quote_labor_cents, quote_travel_cents, quote_parts_cents, " +
        "quote_total_cents, platform_fee_cents, mechanic_payout_cents, payment_status, payment_provider, " +
        "requester_kind, stock_number, dealership_name, labor_covered_cents, fleet_vehicle_id, fleet_batch_id, fleet_company_name, is_in_person_quote" +
        ") values ($1,$2,$3,'requested',$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,'unpaid','pending','fleet',$19,'',0,$20,$21,$22," + (isInPersonService(line.serviceType) ? "true" : "false") + ")",
      [
        id,
        user.id,
        ready.mechanic?.user_id ?? null,
        line.serviceType,
        line.problem,
        line.vehicle.vehicle_year,
        line.vehicle.vehicle_make,
        line.vehicle.vehicle_model,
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
        unit,
        line.vehicle.id,
        batchId,
        company,
      ],
    );
    await addEvent(
      id,
      "requested",
      isInPersonService(line.serviceType)
        ? "In-person quote visit requested. The mechanic will send the final price for approval after seeing the vehicle."
        : company + " requested service for unit " + unit + " (" + ready.lines.length + " vehicle" + (ready.lines.length === 1 ? "" : "s") + " in this request). Payment is needed before the mechanic is notified.",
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
  return Response.json({ batchId, jobIds, lines: previewLines, totals: ready.totals });
}
