import { sql } from "./db";

export const DEFAULT_PAYOUT_PERCENT = 75;

export type Split = { mechanicPayoutCents: number; platformFeeCents: number; payoutPercent: number };

/**
 * Split a job between the mechanic and Zippy.
 * The mechanic's payout_percent applies to labor and travel (and flat roadside/inspection fees).
 * Parts and roadside battery pass through 100% to the mechanic.
 * Membership-covered labor is part of the job value, so it counts toward the split.
 */
export function splitJob(input: {
  laborCents: number;
  travelCents: number;
  laborCoveredCents?: number;
  passThroughPartsCents: number;
  payoutPercent: number;
}): Split {
  const labor = Math.max(0, input.laborCents);
  // quote_labor_cents always holds the full labor amount; labor_covered_cents is the part the plan covers
  // (all of it, or part of it when the monthly $500 allowance runs out). The job value is labor + travel.
  const feeBase = labor + Math.max(0, input.travelCents);
  const pct = Number.isFinite(input.payoutPercent) ? Math.min(100, Math.max(0, input.payoutPercent)) : DEFAULT_PAYOUT_PERCENT;
  const mechanicShare = Math.round((feeBase * pct) / 100);
  const parts = Math.max(0, input.passThroughPartsCents);
  return {
    mechanicPayoutCents: mechanicShare + parts,
    platformFeeCents: feeBase - mechanicShare,
    payoutPercent: pct,
  };
}

export async function mechanicPayoutPercent(mechanicId: string): Promise<number> {
  const rows = await sql<{ payout_percent: number }>(
    "select case when u.role in ('admin', 'staff') then 0 else p.payout_percent end as payout_percent from mechanic_profiles p join users u on u.id = p.user_id where p.user_id = $1",
    [mechanicId],
  );
  const value = Number(rows[0]?.payout_percent);
  return Number.isFinite(value) ? value : DEFAULT_PAYOUT_PERCENT;
}

type JobSplitRow = {
  id: string;
  mechanic_id: string | null;
  quote_labor_cents: number;
  quote_travel_cents: number;
  quote_parts_cents: number;
  labor_covered_cents: number;
  is_emergency: boolean;
  roadside_parts_cents: number;
  service_parts_cents: number;
  service_parts_cost_cents: number;
  payout_paid_at: string | null;
};

/** Recompute and store one job's split from its assigned mechanic's payout_percent. Skips jobs already paid out. */
export async function applyJobSplit(jobId: string, mechanicId?: string | null): Promise<Split | null> {
  const rows = await sql<JobSplitRow>(
    "select id, mechanic_id, quote_labor_cents, quote_travel_cents, quote_parts_cents, labor_covered_cents, is_emergency, roadside_parts_cents, service_parts_cents, service_parts_cost_cents, payout_paid_at from jobs where id = $1",
    [jobId],
  );
  const job = rows[0];
  if (!job || job.payout_paid_at) return null;
  const mechanic = mechanicId ?? job.mechanic_id;
  const pct = mechanic ? await mechanicPayoutPercent(mechanic) : DEFAULT_PAYOUT_PERCENT;
  // Service mode parts (only once the customer approved and paid Zippy): the mechanic is reimbursed the part cost in full,
  // and the markup is split by the mechanic's payout tier exactly like labor.
  const serviceCustomer = Math.max(Number(job.service_parts_cents ?? 0), 0);
  const serviceCost = Math.min(serviceCustomer, Math.max(Number(job.service_parts_cost_cents ?? 0), 0));
  const serviceMarkup = serviceCustomer - serviceCost;
  const parts = (job.is_emergency ? Math.max(job.roadside_parts_cents, 0) : Math.max(job.quote_parts_cents, 0)) + serviceCost;
  const split = splitJob({
    laborCents: job.quote_labor_cents,
    travelCents: job.quote_travel_cents,
    laborCoveredCents: job.labor_covered_cents,
    passThroughPartsCents: parts,
    payoutPercent: pct,
  });
  const markupMechanicShare = Math.round((serviceMarkup * split.payoutPercent) / 100);
  // The owner working a job himself: no mechanic is owed anything; Zippy keeps the full amount.
  if (mechanic && /^[0-9a-f-]{36}$/i.test(mechanic)) {
    const owner = await sql<{ id: string }>("select id from users where id = $1 and role in ('admin', 'staff')", [mechanic]);
    if (owner[0]) {
      const platformFeeCents = split.platformFeeCents + (split.mechanicPayoutCents - parts) + parts + serviceMarkup;
      await sql(
        "update jobs set mechanic_payout_cents = 0, platform_fee_cents = $2, mechanic_payout_percent = 0 where id = $1",
        [jobId, platformFeeCents],
      );
      return { mechanicPayoutCents: 0, platformFeeCents, payoutPercent: 0 };
    }
  }
  await sql(
    "update jobs set mechanic_payout_cents = $2, platform_fee_cents = $3, mechanic_payout_percent = $4 where id = $1",
    [jobId, split.mechanicPayoutCents + markupMechanicShare, split.platformFeeCents + (serviceMarkup - markupMechanicShare), split.payoutPercent],
  );
  return split;
}

/** After the owner changes a mechanic's payout_percent, refresh that mechanic's jobs that are not paid out yet. */
export async function reapplyMechanicSplits(mechanicId: string): Promise<number> {
  const jobs = await sql<{ id: string }>(
    "select id from jobs where mechanic_id = $1 and payout_paid_at is null and status not in ('cancelled', 'declined')",
    [mechanicId],
  );
  for (const job of jobs) await applyJobSplit(job.id, mechanicId);
  return jobs.length;
}
