import { isResponse, requireJobWorker } from "@/lib/auth";
import { sql } from "@/lib/db";
import { isAuthorized } from "@/lib/payments";
import { addEvent, getJob } from "@/lib/jobs";
import { validateVin, decodedVehicleLabel } from "@/lib/vin";
import { decodeVin } from "@/lib/vin-decode";

const UUID = /^[0-9a-f-]{36}$/i;

async function mechanicJob(id: string, mechanicId: string) {
  const job = UUID.test(id) ? await getJob(id) : null;
  if (!job || job.mechanic_id !== mechanicId) return null;
  return job;
}

/** Decode a scanned (or fallback-typed) VIN without saving it, so the mechanic can confirm the vehicle. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireJobWorker();
  if (isResponse(user)) return user;
  const { id } = await context.params;
  const job = await mechanicJob(id, user.id);
  if (!job) return Response.json({ error: "Job not found." }, { status: 404 });
  const body = (await request.json().catch(() => null)) as { vin?: string } | null;
  const check = validateVin(String(body?.vin ?? ""));
  if (!check.valid) return Response.json({ error: check.error || "That is not a valid VIN.", vin: check.vin }, { status: 400 });
  const result = await decodeVin(check.vin, {
    year: job.vehicle_year,
    make: job.vehicle_make,
    model: job.vehicle_model,
    vin: job.vin,
  });
  return Response.json({ ...result, checkDigitOk: check.checkDigitOk });
}

/** Mechanic confirms the decoded vehicle. Saves the VIN, decoded fields, time, mechanic and entry method on the job. */
export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireJobWorker();
  if (isResponse(user)) return user;
  const { id } = await context.params;
  const job = await mechanicJob(id, user.id);
  if (!job) return Response.json({ error: "Job not found." }, { status: 404 });
  if (!["accepted", "en_route", "in_progress"].includes(job.status)) {
    return Response.json({ error: "Scan the VIN on site, before finishing the job." }, { status: 400 });
  }
  if (!job.is_in_person_quote && !isAuthorized(job.payment_status)) {
    return Response.json({ error: "This visit is still waiting for payment." }, { status: 400 });
  }
  if (job.status === "in_progress" && job.scanned_vin) {
    return Response.json({ error: "The VIN was already confirmed for this job." }, { status: 400 });
  }
  const body = (await request.json().catch(() => null)) as { vin?: string; method?: string } | null;
  const method = body?.method === "manual" ? "manual" : body?.method === "obd" ? "obd" : "scan";
  const check = validateVin(String(body?.vin ?? ""));
  if (!check.valid) return Response.json({ error: check.error || "That is not a valid VIN." }, { status: 400 });
  // Decode again on the server so the saved details never come from the browser.
  const d = await decodeVin(check.vin, { year: job.vehicle_year, make: job.vehicle_make, model: job.vehicle_model, vin: job.vin });
  // If NHTSA was down, d carries the offline year/make (source "offline") and vin_decoded stays false,
  // so the decode is retried later when the job is loaded.
  await sql(
    `update jobs set scanned_vin = $2, scanned_vin_year = $3, scanned_vin_make = $4, scanned_vin_model = $5,
       scanned_vin_trim = $6, scanned_vin_engine = $7, vin_scanned_at = now(), vin_scanned_by = $8,
       vin_entry_method = $9, vin_check_digit_ok = $10, vin_decoded = $11, vin_mismatch = $12, vin_mismatch_note = $13,
       vin_decode_source = $14, vin_decode_attempted_at = now(),
       updated_at = now()
     where id = $1`,
    [id, check.vin, d.year, d.make, d.model, d.trim, d.engine, user.id, method, check.checkDigitOk, d.decoded, d.mismatch, d.mismatchNote, d.source],
  );
  const label = decodedVehicleLabel({ year: d.year, make: d.make, model: d.model, trim: d.trim }) + (d.source === "offline" ? " (from VIN; full details pending)" : "");
  await addEvent(
    id,
    "vin_scanned",
    `VIN ${method === "manual" ? "entered manually (barcode unreadable or camera unavailable)" : method === "obd" ? "read from the OBD-II port (Zippy AI Scanner)" : "scanned"}: ${check.vin}${label ? " · " + label : ""}` +
      (check.checkDigitOk ? "" : " · check digit warning") +
      (d.mismatch ? ` · VEHICLE MISMATCH: ${d.mismatchNote}` : ""),
    user.id,
  );
  return Response.json({ ok: true, ...d, checkDigitOk: check.checkDigitOk, method });
}
