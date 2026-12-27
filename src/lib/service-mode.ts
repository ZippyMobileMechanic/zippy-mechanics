import { sql } from "./db";
import type { JobRow } from "./jobs";
import { dtcInfo } from "./dtc-codes";

export const DEFAULT_MARKUP_PERCENT = 30;
export const MAX_MARKUP_PERCENT = 500;
export const SERVICE_STORES = ["AutoZone", "O'Reilly Auto Parts", "Advance Auto Parts", "NAPA", "Amazon", "Other"] as const;

export type ServiceModeRow = {
  job_id: string;
  manual_year: string;
  manual_make: string;
  manual_model: string;
  manual_engine: string;
  manual_trim: string;
  vehicle_confirmed_at: string | null;
  scanner_name: string;
  diagnosis_at: string | null;
  battery_voltage: string | number | null;
  battery_cca_measured: number | null;
  battery_cca_rated: number | null;
  battery_result: string;
  battery_tested_at: string | null;
  codes_saved_at: string | null;
  parts_finalized_at: string | null;
  quote_status: string;
  quote_sent_at: string | null;
  quote_decided_at: string | null;
  quote_decline_note: string;
  quote_revision: number;
  parts_payment_status: string;
  parts_payment_provider: string;
  parts_payment_reference: string;
  parts_payment_reported_at: string | null;
  parts_paid_at: string | null;
  parts_stripe_session_id: string;
  quote_customer_cents: number;
  quote_cost_cents: number;
};

export type ServicePartRow = {
  id: string;
  dtc_code: string;
  part_name: string;
  store: string;
  product_url: string;
  cost_cents: number;
  markup_percent: string | number;
  customer_price_cents: number;
  position: number;
};

export const BATTERY_RESULT_LABEL: Record<string, string> = {
  good: "Good",
  charge: "Charge",
  replace: "Replace",
};

export async function getServiceMode(jobId: string): Promise<ServiceModeRow | null> {
  const rows = await sql<ServiceModeRow>("select * from job_service_mode where job_id = $1", [jobId]);
  return rows[0] ?? null;
}

export async function ensureServiceMode(jobId: string): Promise<ServiceModeRow> {
  await sql("insert into job_service_mode (job_id) values ($1) on conflict (job_id) do nothing", [jobId]);
  return (await getServiceMode(jobId))!;
}

export type VehicleInfo = {
  vin: string;
  year: string;
  make: string;
  model: string;
  trim: string;
  engine: string;
  source: "nhtsa" | "manual" | "offline" | "booked" | "";
  needsManual: boolean;
};

/** Vehicle for Service mode: the scanned VIN decode, plus the mechanic's manual fallback when the decode was incomplete. */
export function serviceVehicle(job: JobRow, sm: ServiceModeRow | null): VehicleInfo {
  const vin = job.scanned_vin ?? "";
  const manual = Boolean(sm && (sm.manual_year || sm.manual_make || sm.manual_model));
  const decodedFull = Boolean(job.vin_decoded && job.scanned_vin_year && job.scanned_vin_make && job.scanned_vin_model);
  if (manual && !decodedFull) {
    return {
      vin,
      year: sm!.manual_year,
      make: sm!.manual_make,
      model: sm!.manual_model,
      trim: sm!.manual_trim,
      engine: sm!.manual_engine,
      source: "manual",
      needsManual: false,
    };
  }
  const year = job.scanned_vin_year || "";
  const make = job.scanned_vin_make || "";
  const model = job.scanned_vin_model || "";
  return {
    vin,
    year,
    make,
    model,
    trim: job.scanned_vin_trim || "",
    engine: job.scanned_vin_engine || "",
    source: decodedFull ? "nhtsa" : year || make ? "offline" : "",
    needsManual: Boolean(vin) && !(year && make && model),
  };
}

export type StepState = { vin: boolean; scanner: boolean; battery: boolean; codes: boolean };

export function stepState(job: JobRow, sm: ServiceModeRow | null): StepState {
  const vehicle = serviceVehicle(job, sm);
  return {
    vin: Boolean(job.scanned_vin) && !vehicle.needsManual,
    scanner: Boolean(sm?.diagnosis_at),
    battery: Boolean(sm?.battery_tested_at && sm?.battery_result),
    codes: Boolean(sm?.codes_saved_at),
  };
}

/** Highest step the mechanic may open (1-5). Steps unlock strictly in order. */
export function unlockedStep(steps: StepState): number {
  if (!steps.vin) return 1;
  if (!steps.scanner) return 2;
  if (!steps.battery) return 3;
  if (!steps.codes) return 4;
  return 5;
}

export function customerPriceCents(costCents: number, markupPercent: number): number {
  return Math.round(costCents * (1 + markupPercent / 100));
}

export async function serviceCodes(jobId: string): Promise<string[]> {
  const rows = await sql<{ code: string }>("select code from job_service_codes where job_id = $1 order by position, created_at", [jobId]);
  return rows.map((r) => r.code);
}

export async function serviceParts(jobId: string): Promise<ServicePartRow[]> {
  return sql<ServicePartRow>(
    "select id, dtc_code, part_name, store, product_url, cost_cents, markup_percent, customer_price_cents, position from job_service_parts where job_id = $1 order by position, created_at",
    [jobId],
  );
}

export type DiagnosisSummary = {
  started: boolean;
  vehicle: { vin: string; label: string; engine: string; source: string };
  scanner: { name: string; diagnosisAt: string | null } | null;
  battery: { voltage: number | null; ccaMeasured: number | null; ccaRated: number | null; result: string; resultLabel: string; testedAt: string | null } | null;
  codes: { code: string; description: string; known: boolean }[];
  codesSaved: boolean;
  parts: { id: string; code: string; name: string; store: string; productUrl: string; customerPriceCents: number; costCents?: number; markupPercent?: number; markupCents?: number }[];
  partsTotalCents: number;
  partsCostTotalCents?: number;
  partsMarkupTotalCents?: number;
  partsFinalizedAt: string | null;
  addedToJobTotal: boolean;
  steps: StepState;
  quote: PartsQuoteView | null;
};

/** Diagnosis summary for a job. includeCosts is only for the assigned mechanic and the owner desk. */
export async function diagnosisSummary(job: JobRow, includeCosts: boolean, audience: "customer" | "mechanic" = includeCosts ? "mechanic" : "customer"): Promise<DiagnosisSummary | null> {
  const sm = await getServiceMode(job.id);
  if (!sm) return null;
  // Customers see parts only once the mechanic has sent the parts quote.
  if (audience === "customer" && !["sent", "approved", "declined", "paid"].includes(partsQuoteStatus(sm))) return null;
  const vehicle = serviceVehicle(job, sm);
  const codes = await serviceCodes(job.id);
  const parts = await serviceParts(job.id);
  const label = [vehicle.year, vehicle.make, vehicle.model, vehicle.trim].filter(Boolean).join(" ");
  const partsTotal = parts.reduce((s, p) => s + Number(p.customer_price_cents), 0);
  const costTotal = parts.reduce((s, p) => s + Number(p.cost_cents), 0);
  const summary: DiagnosisSummary = {
    started: true,
    vehicle: { vin: vehicle.vin, label, engine: vehicle.engine, source: vehicle.source },
    scanner: sm.diagnosis_at ? { name: sm.scanner_name, diagnosisAt: sm.diagnosis_at } : null,
    battery: sm.battery_tested_at
      ? {
          voltage: sm.battery_voltage === null ? null : Number(sm.battery_voltage),
          ccaMeasured: sm.battery_cca_measured,
          ccaRated: sm.battery_cca_rated,
          result: sm.battery_result,
          resultLabel: BATTERY_RESULT_LABEL[sm.battery_result] ?? sm.battery_result,
          testedAt: sm.battery_tested_at,
        }
      : null,
    codes: codes.map((c) => {
      const info = dtcInfo(c);
      return { code: c, description: info.description, known: info.known };
    }),
    codesSaved: Boolean(sm.codes_saved_at),
    parts: parts.map((p) => ({
      id: p.id,
      code: p.dtc_code,
      name: p.part_name,
      store: p.store,
      productUrl: p.product_url,
      customerPriceCents: Number(p.customer_price_cents),
      ...(includeCosts
        ? {
            costCents: Number(p.cost_cents),
            markupPercent: Number(p.markup_percent),
            markupCents: Number(p.customer_price_cents) - Number(p.cost_cents),
          }
        : {}),
    })),
    partsTotalCents: partsTotal,
    ...(includeCosts ? { partsCostTotalCents: costTotal, partsMarkupTotalCents: partsTotal - costTotal } : {}),
    partsFinalizedAt: sm.parts_finalized_at,
    addedToJobTotal: Number((job as JobRow & { service_parts_cents?: number }).service_parts_cents ?? 0) > 0,
    steps: stepState(job, sm),
    quote: await partsQuoteView(job.id, audience),
  };
  return summary;
}

/** Summaries for many jobs at once (owner desk job list). */
export async function diagnosisSummariesForJobs(jobs: JobRow[], includeCosts: boolean): Promise<Map<string, DiagnosisSummary>> {
  const out = new Map<string, DiagnosisSummary>();
  if (jobs.length === 0) return out;
  const ids = jobs.map((j) => j.id);
  const started = await sql<{ job_id: string }>("select job_id from job_service_mode where job_id = any($1::uuid[])", [ids]);
  const set = new Set(started.map((r) => r.job_id));
  for (const job of jobs) {
    if (!set.has(job.id)) continue;
    const s = await diagnosisSummary(job, includeCosts, "mechanic");
    if (s) out.set(job.id, s);
  }
  return out;
}

/**
 * Recompute the job total and split after Service mode parts change.
 * Service mode parts (customer price = cost + markup) are added on top of the booking total.
 * Like other parts in this app, they pass through 100% to the mechanic: the owner fee stays
 * the mechanic-tier percentage of labor + travel only.
 */
export async function applyServicePartsToJob(jobId: string, partsCustomerCents: number): Promise<void> {
  await sql(
    `update jobs set
       service_base_total_cents = coalesce(service_base_total_cents, quote_total_cents),
       service_parts_cents = $2,
       quote_total_cents = coalesce(service_base_total_cents, quote_total_cents) + $2,
       updated_at = now()
     where id = $1`,
    [jobId, Math.max(0, Math.round(partsCustomerCents))],
  );
  const { applyJobSplit } = await import("./split");
  await applyJobSplit(jobId);
}

export type PartsQuoteStatus = "none" | "draft" | "sent" | "approved" | "declined" | "paid";

export type PartsQuoteView = {
  status: PartsQuoteStatus;
  /** Mechanic-facing status text. */
  mechanicLabel: string;
  /** Customer-facing status text. */
  customerLabel: string;
  sentAt: string | null;
  decidedAt: string | null;
  declineNote: string;
  revision: number;
  paymentStatus: string;
  paymentProvider: string;
  paymentPendingConfirmation: boolean;
  paidAt: string | null;
  paid: boolean;
  totalCents: number;
  parts: { id: string; code: string; name: string; customerPriceCents: number }[];
};

export function partsQuoteStatus(sm: ServiceModeRow | null): PartsQuoteStatus {
  if (!sm) return "none";
  const s = sm.quote_status || "";
  if (["draft", "sent", "approved", "declined", "paid"].includes(s)) return s as PartsQuoteStatus;
  return sm.parts_finalized_at ? "draft" : "none";
}

export function partsQuotePaid(sm: ServiceModeRow | null): boolean {
  return partsQuoteStatus(sm) === "paid";
}

export function mechanicQuoteLabel(sm: ServiceModeRow | null): string {
  const status = partsQuoteStatus(sm);
  const pending = sm ? ["zelle_pending", "cashapp_pending"].includes(sm.parts_payment_status) : false;
  switch (status) {
    case "draft":
      return "Parts estimate saved – send it to the customer";
    case "sent":
      return "Waiting for customer approval";
    case "approved":
      return pending ? "Approved – payment pending Zippy confirmation" : "Approved – awaiting payment";
    case "declined":
      return "Declined by customer – revise and resend";
    case "paid":
      return "Paid – OK to buy parts";
    default:
      return "No parts quote yet";
  }
}

function customerQuoteLabel(sm: ServiceModeRow): string {
  const status = partsQuoteStatus(sm);
  const pending = ["zelle_pending", "cashapp_pending"].includes(sm.parts_payment_status);
  switch (status) {
    case "sent":
      return "Please review and approve the parts quote";
    case "approved":
      return pending ? "Payment pending owner confirmation" : "Approved – please pay Zippy for the parts";
    case "declined":
      return "You declined this parts quote. Your mechanic can revise it and send it again.";
    case "paid":
      return "Parts paid to Zippy";
    default:
      return "";
  }
}

/** Customer-safe parts quote (final prices only). Hidden until the mechanic sends it. */
export async function partsQuoteView(jobId: string, audience: "customer" | "mechanic"): Promise<PartsQuoteView | null> {
  const sm = await getServiceMode(jobId);
  if (!sm) return null;
  const status = partsQuoteStatus(sm);
  if (audience === "customer" && !["sent", "approved", "declined", "paid"].includes(status)) return null;
  if (status === "none") return null;
  const parts = await serviceParts(jobId);
  return {
    status,
    mechanicLabel: mechanicQuoteLabel(sm),
    customerLabel: customerQuoteLabel(sm),
    sentAt: sm.quote_sent_at,
    decidedAt: sm.quote_decided_at,
    declineNote: sm.quote_decline_note,
    revision: Number(sm.quote_revision ?? 0),
    paymentStatus: sm.parts_payment_status,
    paymentProvider: sm.parts_payment_provider,
    paymentPendingConfirmation: ["zelle_pending", "cashapp_pending"].includes(sm.parts_payment_status),
    paidAt: sm.parts_paid_at,
    paid: status === "paid",
    totalCents: parts.reduce((sum, p) => sum + Number(p.customer_price_cents), 0),
    parts: parts.map((p) => ({ id: p.id, code: p.dtc_code, name: p.part_name, customerPriceCents: Number(p.customer_price_cents) })),
  };
}

/** Mark the parts quote paid to Zippy and add the parts to the job total and split. Safe to call more than once. */
export async function markPartsQuotePaid(jobId: string, provider: string, confirmedBy: string | null): Promise<boolean> {
  const rows = await sql<{ job_id: string }>(
    `update job_service_mode set quote_status = 'paid', parts_payment_status = $2, parts_payment_provider = $3,
       parts_paid_at = coalesce(parts_paid_at, now()), parts_paid_confirmed_by = coalesce($4, parts_paid_confirmed_by), updated_at = now()
     where job_id = $1 and quote_status = 'approved' and parts_payment_status <> 'stripe_paid'
     returning job_id`,
    [
      jobId,
      provider === "stripe" ? "stripe_paid" : provider === "cashapp" ? "cashapp_paid" : "zelle_paid",
      provider,
      confirmedBy,
    ],
  );
  if (!rows[0]) return false;
  const parts = await serviceParts(jobId);
  const customer = parts.reduce((s, p) => s + Number(p.customer_price_cents), 0);
  const cost = parts.reduce((s, p) => s + Number(p.cost_cents), 0);
  await sql(
    `update jobs set
       service_base_total_cents = coalesce(service_base_total_cents, quote_total_cents),
       service_parts_cents = $2,
       service_parts_cost_cents = $3,
       quote_total_cents = coalesce(service_base_total_cents, quote_total_cents) + $2,
       updated_at = now()
     where id = $1`,
    [jobId, customer, Math.min(customer, cost)],
  );
  const { applyJobSplit } = await import("./split");
  await applyJobSplit(jobId);
  return true;
}

export type PartsBreakdown = {
  partsCustomerCents: number;
  partsCostCents: number;
  partsMarkupCents: number;
  markupMechanicCents: number;
  markupZippyCents: number;
  payoutPercent: number;
};

/** Parts split for one job: cost reimbursed in full, markup split by the tier used on the job. */
export function partsBreakdown(job: { service_parts_cents?: number | null; service_parts_cost_cents?: number | null; mechanic_payout_percent?: number | null }): PartsBreakdown | null {
  const customer = Math.max(Number(job.service_parts_cents ?? 0), 0);
  if (customer <= 0) return null;
  const cost = Math.min(customer, Math.max(Number(job.service_parts_cost_cents ?? 0), 0));
  const markup = customer - cost;
  const pctRaw = Number(job.mechanic_payout_percent);
  const pct = Number.isFinite(pctRaw) && job.mechanic_payout_percent !== null && job.mechanic_payout_percent !== undefined ? pctRaw : 75;
  const markupMechanic = Math.round((markup * pct) / 100);
  return {
    partsCustomerCents: customer,
    partsCostCents: cost,
    partsMarkupCents: markup,
    markupMechanicCents: markupMechanic,
    markupZippyCents: markup - markupMechanic,
    payoutPercent: pct,
  };
}
