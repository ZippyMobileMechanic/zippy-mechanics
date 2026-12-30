import { isDeskResponse, requireDesk } from "@/lib/staff";
import { sql } from "@/lib/db";
import { CONFIRMED_PAYMENT_STATUSES, platformFeePercent } from "@/lib/fees";
import { confirmedPaidJobs, payoutState } from "@/lib/payouts";
import { partsBreakdown } from "@/lib/service-mode";
import { HIRE_SERVICE_FEE_CENTS } from "@/lib/dealership-hire";
import { ownerLoyaltySummary } from "@/lib/loyalty";
import { ownerBonusSummary, syncMechanicBonuses } from "@/lib/bonuses";

export async function GET() {
  const user = await requireDesk("finance");
  if (isDeskResponse(user)) return user;
  await syncMechanicBonuses();
  const jobs = await confirmedPaidJobs();
  const bonuses = await ownerBonusSummary();
  const byMechanic = new Map<string, {
    mechanicId: string;
    mechanicName: string;
    owedCents: number;
    paidOutCents: number;
    upcomingCents: number;
    ownerFeeCents: number;
    jobs: (typeof jobs[number] & { payoutState: string; partsBreakdown: ReturnType<typeof partsBreakdown> })[];
  }>();
  for (const job of jobs) {
    const entry = byMechanic.get(job.mechanic_id) ?? {
      mechanicId: job.mechanic_id,
      mechanicName: job.mechanic_name,
      owedCents: 0,
      paidOutCents: 0,
      upcomingCents: 0,
      ownerFeeCents: 0,
      jobs: [],
    };
    const state = payoutState(job);
    if (state === "owed") entry.owedCents += job.mechanic_payout_cents;
    if (state === "paid_out") entry.paidOutCents += job.mechanic_payout_cents;
    if (state === "upcoming") entry.upcomingCents += job.mechanic_payout_cents;
    // Reward visits bring in no customer payment, so they add no owner fee; their mechanic payout is a Zippy reward cost.
    if (job.status === "completed" && !job.reward_kind) entry.ownerFeeCents += job.platform_fee_cents;
    entry.jobs.push({ ...job, payoutState: state, partsBreakdown: partsBreakdown(job) });
    byMechanic.set(job.mechanic_id, entry);
  }
  const mechanics = [...byMechanic.values()].sort(
    (a, b) => b.owedCents - a.owedCents || a.mechanicName.localeCompare(b.mechanicName),
  );
  // Dealership full-time hires: the $1,000/month Zippy service fee is the owner's platform fee.
  // Requests marked "matched" count as active hires; technician wages carry no Zippy percentage.
  const hireRows = await sql<{ active: number; open: number }>(
    "select count(*) filter (where status = 'matched')::int as active, count(*) filter (where status in ('new', 'contacted'))::int as open from dealership_hire_requests",
  );
  const activeHires = hireRows[0]?.active ?? 0;
  const openHires = hireRows[0]?.open ?? 0;
  return Response.json({
    dealershipHire: {
      serviceFeeCents: HIRE_SERVICE_FEE_CENTS,
      activeHires,
      openHires,
      monthlyOwnerFeeCents: activeHires * HIRE_SERVICE_FEE_CENTS,
      pendingMonthlyOwnerFeeCents: openHires * HIRE_SERVICE_FEE_CENTS,
    },
    loyalty: await ownerLoyaltySummary(),
    bonuses: bonuses,
    platformFeePercent: platformFeePercent(),
    // Totals include mechanic bonuses, which are a Zippy cost.
    jobOwedCents: mechanics.reduce((sum, m) => sum + m.owedCents, 0),
    jobPaidOutCents: mechanics.reduce((sum, m) => sum + m.paidOutCents, 0),
    totalOwedCents: mechanics.reduce((sum, m) => sum + m.owedCents, 0) + bonuses.owedCents,
    totalPaidOutCents: mechanics.reduce((sum, m) => sum + m.paidOutCents, 0) + bonuses.paidCents,
    mechanics,
  });
}

/** Mark one completed, confirmed-paid job as paid out to its mechanic. */
export async function POST(request: Request) {
  const user = await requireDesk("finance");
  if (isDeskResponse(user)) return user;
  const body = (await request.json().catch(() => null)) as {
    jobId?: string;
    bonusId?: string;
    undo?: boolean;
    method?: string;
    paidDate?: string;
    note?: string;
  } | null;
  const method = ["zelle", "cashapp", "other"].includes(String(body?.method ?? "")) ? String(body?.method) : "";
  const paidDate = String(body?.paidDate ?? "").trim();
  if (paidDate && !/^\d{4}-\d{2}-\d{2}$/.test(paidDate)) {
    return Response.json({ error: "Enter the paid date as YYYY-MM-DD." }, { status: 400 });
  }
  const note = String(body?.note ?? "").trim().slice(0, 300);
  const bonusId = String(body?.bonusId ?? "");
  if (bonusId) {
    if (!/^[0-9a-f-]{36}$/i.test(bonusId)) return Response.json({ error: "Bonus not found." }, { status: 404 });
    const rows = body?.undo
      ? await sql<{ id: string }>(
          "update mechanic_bonuses set status = 'owed', paid_at = null, paid_by = null, paid_method = '', paid_note = '' where id = $1 and status = 'paid' returning id",
          [bonusId],
        )
      : await sql<{ id: string }>(
          `update mechanic_bonuses set status = 'paid', paid_by = $2, paid_method = $3, paid_note = $4,
             paid_at = case when $5 = '' then now() else ($5::date + time '12:00') at time zone 'America/Chicago' end
           where id = $1 and status = 'owed' returning id`,
          [bonusId, user.user.id, method, note, paidDate],
        );
    if (!rows[0]) return Response.json({ error: body?.undo ? "That bonus is not marked paid." : "That bonus is not owed." }, { status: 400 });
    return Response.json({ ok: true });
  }
  const jobId = String(body?.jobId ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(jobId)) return Response.json({ error: "Job not found." }, { status: 404 });

  if (body?.undo) {
    const rows = await sql<{ id: string }>(
      "update jobs set payout_paid_at = null, payout_paid_by = null, payout_method = '', payout_note = '', updated_at = now() where id = $1 and payout_paid_at is not null returning id",
      [jobId],
    );
    if (!rows[0]) return Response.json({ error: "That job is not marked paid out." }, { status: 400 });
    return Response.json({ ok: true });
  }

  const confirmed = CONFIRMED_LIST;
  const ownerJob = await sql<{ id: string }>(
    "select j.id from jobs j join users u on u.id = j.mechanic_id where j.id = $1 and u.role in ('admin', 'staff')",
    [jobId],
  );
  if (ownerJob[0]) return Response.json({ error: "The owner or Zippy staff worked this job. No mechanic payout is owed." }, { status: 400 });
  const rows = await sql<{ id: string }>(
    `update jobs set payout_paid_by = $2, payout_method = $3, payout_note = $4, updated_at = now(),
       payout_paid_at = case when $5 = '' then now() else ($5::date + time '12:00') at time zone 'America/Chicago' end
     where id = $1 and status = 'completed' and payout_paid_at is null
       and payment_status in (${confirmed})
     returning id`,
    [jobId, user.user.id, method, note, paidDate],
  );
  if (!rows[0]) {
    return Response.json(
      { error: "Only a completed job with a confirmed payment that has not been paid out can be marked paid out." },
      { status: 400 },
    );
  }
  return Response.json({ ok: true });
}

const CONFIRMED_LIST = CONFIRMED_PAYMENT_STATUSES.map((status) => `'${status}'`).join(", ");
