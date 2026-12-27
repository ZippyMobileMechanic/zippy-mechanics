import { isResponse, requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { addEvent, getJob } from "@/lib/jobs";
import { dtcInfo, normalizeDtc } from "@/lib/dtc-codes";
import {
  DEFAULT_MARKUP_PERCENT,
  MAX_MARKUP_PERCENT,
  SERVICE_STORES,
  applyServicePartsToJob,
  customerPriceCents,
  ensureServiceMode,
  serviceCodes,
  serviceParts,
  serviceVehicle,
  stepState,
  unlockedStep,
  diagnosisSummary,
} from "@/lib/service-mode";

const UUID = /^[0-9a-f-]{36}$/i;
const OPEN_STATUSES = ["accepted", "en_route", "in_progress"];
const VIEW_STATUSES = ["accepted", "en_route", "in_progress", "completed"];

type Ctx = { params: Promise<{ id: string }> };

async function mechanicJob(id: string, mechanicId: string) {
  const job = UUID.test(id) ? await getJob(id) : null;
  if (!job || job.mechanic_id !== mechanicId) return null;
  return job;
}

async function payload(jobId: string) {
  const job = (await getJob(jobId))!;
  const sm = await ensureServiceMode(jobId);
  const steps = stepState(job, sm);
  const vehicle = serviceVehicle(job, sm);
  const codes = await serviceCodes(jobId);
  const parts = await serviceParts(jobId);
  const summary = await diagnosisSummary(job, true);
  return {
    job: {
      id: job.id,
      status: job.status,
      editable: OPEN_STATUSES.includes(job.status) && !job.payout_paid_at,
      customer_name: job.customer_name,
      problem: job.problem,
      location_label: job.location_label,
      lat: Number(job.lat),
      lng: Number(job.lng),
      vehicle_year: job.vehicle_year,
      vehicle_make: job.vehicle_make,
      vehicle_model: job.vehicle_model,
      scanned_vin: job.scanned_vin,
      vin_decoded: job.vin_decoded,
      vin_mismatch: job.vin_mismatch,
      vin_mismatch_note: job.vin_mismatch_note,
      quote_labor_cents: job.quote_labor_cents,
      quote_travel_cents: job.quote_travel_cents,
      quote_parts_cents: job.quote_parts_cents,
      quote_total_cents: job.quote_total_cents,
      mechanic_payout_cents: job.mechanic_payout_cents,
      platform_fee_cents: job.platform_fee_cents,
      payment_status: job.payment_status,
      service_parts_cents: Number((job as typeof job & { service_parts_cents?: number }).service_parts_cents ?? 0),
      service_base_total_cents: (job as typeof job & { service_base_total_cents?: number | null }).service_base_total_cents ?? null,
    },
    vehicle,
    steps,
    unlockedStep: unlockedStep(steps),
    scanner: { name: sm.scanner_name, diagnosisAt: sm.diagnosis_at },
    battery: {
      voltage: sm.battery_voltage === null ? null : Number(sm.battery_voltage),
      ccaMeasured: sm.battery_cca_measured,
      ccaRated: sm.battery_cca_rated,
      result: sm.battery_result,
      testedAt: sm.battery_tested_at,
    },
    codes: codes.map((c) => dtcInfo(c)),
    codesSavedAt: sm.codes_saved_at,
    parts: parts.map((p) => ({
      id: p.id,
      code: p.dtc_code,
      name: p.part_name,
      store: p.store,
      productUrl: p.product_url,
      costCents: Number(p.cost_cents),
      markupPercent: Number(p.markup_percent),
      customerPriceCents: Number(p.customer_price_cents),
    })),
    partsFinalizedAt: sm.parts_finalized_at,
    defaultMarkupPercent: DEFAULT_MARKUP_PERCENT,
    summary,
  };
}

export async function GET(_request: Request, context: Ctx) {
  const user = await requireUser(["mechanic"]);
  if (isResponse(user)) return user;
  const { id } = await context.params;
  const job = await mechanicJob(id, user.id);
  if (!job) return Response.json({ error: "Job not found." }, { status: 404 });
  if (!VIEW_STATUSES.includes(job.status)) {
    return Response.json({ error: "Service mode opens after you accept the job." }, { status: 400 });
  }
  return Response.json(await payload(id));
}

function money(cents: number) {
  return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
}

function parseDollars(value: unknown): number | null {
  const n = typeof value === "number" ? value : Number(String(value ?? "").replace(/[$,\s]/g, ""));
  if (!Number.isFinite(n) || n < 0 || n > 100000) return null;
  return Math.round(n * 100);
}

export async function POST(request: Request, context: Ctx) {
  const user = await requireUser(["mechanic"]);
  if (isResponse(user)) return user;
  const { id } = await context.params;
  const job = await mechanicJob(id, user.id);
  if (!job) return Response.json({ error: "Job not found." }, { status: 404 });
  if (!OPEN_STATUSES.includes(job.status)) {
    return Response.json({ error: "Service mode can be changed only on an accepted job that is not finished." }, { status: 400 });
  }
  const body = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const action = String(body.action ?? "");
  const sm = await ensureServiceMode(id);
  const steps = stepState(job, sm);
  const unlocked = unlockedStep(steps);
  const locked = (need: number, label: string) =>
    unlocked < need ? Response.json({ error: `Complete the earlier steps first (${label}).` }, { status: 409 }) : null;

  if (action === "vehicle") {
    // Step 1 manual fallback when the VIN decode did not return year, make and model.
    if (!job.scanned_vin) return Response.json({ error: "Scan and confirm the VIN first." }, { status: 409 });
    const vehicle = serviceVehicle(job, sm);
    if (!vehicle.needsManual && vehicle.source !== "manual") {
      return Response.json({ error: "The VIN decode already identified this vehicle." }, { status: 400 });
    }
    const year = String(body.year ?? "").trim();
    const make = String(body.make ?? "").trim().slice(0, 40);
    const model = String(body.model ?? "").trim().slice(0, 60);
    const engine = String(body.engine ?? "").trim().slice(0, 60);
    const trim = String(body.trim ?? "").trim().slice(0, 60);
    const y = Number(year);
    if (!/^\d{4}$/.test(year) || y < 1980 || y > new Date().getFullYear() + 2) return Response.json({ error: "Enter the 4-digit model year." }, { status: 400 });
    if (make.length < 2) return Response.json({ error: "Enter the make." }, { status: 400 });
    if (model.length < 1) return Response.json({ error: "Enter the model." }, { status: 400 });
    await sql(
      `update job_service_mode set manual_year = $2, manual_make = $3, manual_model = $4, manual_engine = $5, manual_trim = $6,
         vehicle_confirmed_at = now(), updated_at = now() where job_id = $1`,
      [id, year, make, model, engine, trim],
    );
    await addEvent(id, "service_vehicle", `Service mode: vehicle entered manually after VIN decode: ${year} ${make} ${model}${engine ? " · " + engine : ""}`, user.id);
    return Response.json(await payload(id));
  }

  if (action === "scanner") {
    const blocked = locked(2, "scan the VIN");
    if (blocked) return blocked;
    if (body.connected !== true) return Response.json({ error: "Confirm the OBD scanner is connected." }, { status: 400 });
    if (body.diagnosed !== true) return Response.json({ error: "Confirm the diagnosis was run." }, { status: 400 });
    const scanner = String(body.scanner ?? "").trim().slice(0, 80);
    if (scanner.length < 2) return Response.json({ error: "Enter or pick the scanner you used." }, { status: 400 });
    await sql("update job_service_mode set scanner_name = $2, diagnosis_at = coalesce(diagnosis_at, now()), updated_at = now() where job_id = $1", [id, scanner]);
    if (!sm.diagnosis_at) await addEvent(id, "service_diagnosis", `Service mode: OBD scanner connected (${scanner}) and diagnosis run.`, user.id);
    return Response.json(await payload(id));
  }

  if (action === "battery") {
    const blocked = locked(3, "connect the scanner and run the diagnosis");
    if (blocked) return blocked;
    const voltage = Number(body.voltage);
    const measured = Number(body.ccaMeasured);
    const rated = Number(body.ccaRated);
    const result = String(body.result ?? "");
    if (!Number.isFinite(voltage) || voltage < 1 || voltage > 20) return Response.json({ error: "Enter the resting battery voltage (for example 12.6)." }, { status: 400 });
    if (!Number.isInteger(measured) || measured < 0 || measured > 3000) return Response.json({ error: "Enter the measured CCA." }, { status: 400 });
    if (!Number.isInteger(rated) || rated < 1 || rated > 3000) return Response.json({ error: "Enter the rated CCA." }, { status: 400 });
    if (!["good", "charge", "replace"].includes(result)) return Response.json({ error: "Pick the battery result: Good, Charge or Replace." }, { status: 400 });
    await sql(
      `update job_service_mode set battery_voltage = $2, battery_cca_measured = $3, battery_cca_rated = $4, battery_result = $5,
         battery_tested_at = now(), updated_at = now() where job_id = $1`,
      [id, Math.round(voltage * 100) / 100, measured, rated, result],
    );
    await addEvent(id, "service_battery", `Service mode: battery test ${voltage.toFixed(2)} V resting, ${measured} CCA measured of ${rated} rated · ${result}.`, user.id);
    return Response.json(await payload(id));
  }

  if (action === "codes") {
    const blocked = locked(4, "test the battery");
    if (blocked) return blocked;
    const raw = Array.isArray(body.codes) ? (body.codes as unknown[]) : [];
    if (raw.length > 40) return Response.json({ error: "Enter up to 40 codes." }, { status: 400 });
    const codes: string[] = [];
    for (const item of raw) {
      const c = normalizeDtc(String(item));
      if (!c) return Response.json({ error: `"${String(item).slice(0, 12)}" is not a valid code. Use a format like P0420, B0001, C0035 or U0100.` }, { status: 400 });
      if (!codes.includes(c)) codes.push(c);
    }
    await sql("delete from job_service_codes where job_id = $1", [id]);
    for (let i = 0; i < codes.length; i++) {
      await sql("insert into job_service_codes (id, job_id, code, position) values ($1, $2, $3, $4)", [crypto.randomUUID(), id, codes[i], i]);
    }
    await sql("update job_service_mode set codes_saved_at = now(), updated_at = now() where job_id = $1", [id]);
    await addEvent(id, "service_codes", codes.length ? `Service mode: diagnostic codes entered: ${codes.join(", ")}.` : "Service mode: no diagnostic codes stored.", user.id);
    return Response.json(await payload(id));
  }

  if (action === "parts") {
    // Parts lookup and markup: only after steps 1-3 (and the codes step) are done.
    if (!(steps.vin && steps.scanner && steps.battery)) {
      return Response.json({ error: "Finish the VIN scan, scanner diagnosis and battery test before adding parts." }, { status: 409 });
    }
    const blocked = locked(5, "save the diagnostic codes");
    if (blocked) return blocked;
    if (job.payout_paid_at) return Response.json({ error: "This job was already paid out, so parts can't be changed." }, { status: 400 });
    const raw = Array.isArray(body.parts) ? (body.parts as Record<string, unknown>[]) : [];
    if (raw.length > 60) return Response.json({ error: "Add up to 60 parts." }, { status: 400 });
    const savedCodes = await serviceCodes(id);
    const clean: { code: string; name: string; store: string; url: string; cost: number; markup: number; price: number }[] = [];
    for (const item of raw) {
      const name = String(item.name ?? "").trim().slice(0, 120);
      if (name.length < 2) return Response.json({ error: "Enter a name for each part." }, { status: 400 });
      const code = item.code ? normalizeDtc(String(item.code)) : "";
      if (item.code && (!code || !savedCodes.includes(code))) return Response.json({ error: "Each part must be linked to a saved diagnostic code." }, { status: 400 });
      const cost = parseDollars(item.cost);
      if (cost === null) return Response.json({ error: `Enter the part cost you found for ${name}.` }, { status: 400 });
      const markup = Number(item.markupPercent ?? DEFAULT_MARKUP_PERCENT);
      if (!Number.isFinite(markup) || markup < 0 || markup > MAX_MARKUP_PERCENT) {
        return Response.json({ error: `Markup for ${name} must be between 0% and ${MAX_MARKUP_PERCENT}%.` }, { status: 400 });
      }
      let store = String(item.store ?? "").trim().slice(0, 60);
      if (store && !(SERVICE_STORES as readonly string[]).includes(store)) store = store.slice(0, 60);
      const url = String(item.productUrl ?? "").trim().slice(0, 500);
      if (url && !/^https?:\/\//i.test(url)) return Response.json({ error: "Product links must start with http:// or https://." }, { status: 400 });
      const m = Math.round(markup * 100) / 100;
      clean.push({ code, name, store, url, cost, markup: m, price: customerPriceCents(cost, m) });
    }
    const finalize = body.finalize === true;
    await sql("delete from job_service_parts where job_id = $1", [id]);
    for (let i = 0; i < clean.length; i++) {
      const p = clean[i];
      await sql(
        `insert into job_service_parts (id, job_id, dtc_code, part_name, store, product_url, cost_cents, markup_percent, customer_price_cents, position)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [crypto.randomUUID(), id, p.code, p.name, p.store, p.url, p.cost, p.markup, p.price, i],
      );
    }
    const total = clean.reduce((s, p) => s + p.price, 0);
    if (finalize || sm.parts_finalized_at) {
      await applyServicePartsToJob(id, total);
      await sql("update job_service_mode set parts_finalized_at = coalesce(parts_finalized_at, now()), updated_at = now() where job_id = $1", [id]);
      await addEvent(id, "service_parts", `Service mode: parts estimate saved, ${clean.length} part${clean.length === 1 ? "" : "s"} · customer parts total ${money(total)} added to the job total.`, user.id);
    }
    return Response.json(await payload(id));
  }

  return Response.json({ error: "Unknown action." }, { status: 400 });
}
