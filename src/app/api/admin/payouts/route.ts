import { isResponse, requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { CONFIRMED_PAYMENT_STATUSES, platformFeePercent } from "@/lib/fees";
import { confirmedPaidJobs, payoutState } from "@/lib/payouts";

export async function GET() {
  const user = await requireUser(["admin"]);
  if (isResponse(user)) return user;
  const jobs = await confirmedPaidJobs();
  const byMechanic = new Map<string, {
    mechanicId: string;
    mechanicName: string;
    owedCents: number;
    paidOutCents: number;
    upcomingCents: number;
    ownerFeeCents: number;
    jobs: (typeof jobs[number] & { payoutState: string })[];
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
    if (job.status === "completed") entry.ownerFeeCents += job.platform_fee_cents;
    entry.jobs.push({ ...job, payoutState: state });
    byMechanic.set(job.mechanic_id, entry);
  }
  const mechanics = [...byMechanic.values()].sort(
    (a, b) => b.owedCents - a.owedCents || a.mechanicName.localeCompare(b.mechanicName),
  );
  return Response.json({
    platformFeePercent: platformFeePercent(),
    totalOwedCents: mechanics.reduce((sum, m) => sum + m.owedCents, 0),
    totalPaidOutCents: mechanics.reduce((sum, m) => sum + m.paidOutCents, 0),
    mechanics,
  });
}

/** Mark one completed, confirmed-paid job as paid out to its mechanic. */
export async function POST(request: Request) {
  const user = await requireUser(["admin"]);
  if (isResponse(user)) return user;
  const body = (await request.json().catch(() => null)) as { jobId?: string; undo?: boolean } | null;
  const jobId = String(body?.jobId ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(jobId)) return Response.json({ error: "Job not found." }, { status: 404 });

  if (body?.undo) {
    const rows = await sql<{ id: string }>(
      "update jobs set payout_paid_at = null, payout_paid_by = null, updated_at = now() where id = $1 and payout_paid_at is not null returning id",
      [jobId],
    );
    if (!rows[0]) return Response.json({ error: "That job is not marked paid out." }, { status: 400 });
    return Response.json({ ok: true });
  }

  const confirmed = CONFIRMED_LIST;
  const rows = await sql<{ id: string }>(
    `update jobs set payout_paid_at = now(), payout_paid_by = $2, updated_at = now()
     where id = $1 and status = 'completed' and payout_paid_at is null
       and payment_status in (${confirmed})
     returning id`,
    [jobId, user.id],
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
