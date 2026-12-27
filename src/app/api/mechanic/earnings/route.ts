import { mechanicPayoutPercent } from "@/lib/split";
import { isResponse, requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { platformFeePercent } from "@/lib/fees";
import { confirmedPaidJobs, payoutState } from "@/lib/payouts";
import { partsBreakdown } from "@/lib/service-mode";

export async function GET() {
  const user = await requireUser(["mechanic"]);
  if (isResponse(user)) return user;
  const rows = await sql<{
    completed_jobs: string;
    payout_cents: string;
    pending_cents: string;
    platform_fees_cents: string;
  }>(
    `select
       count(*) filter (where status = 'completed')::text as completed_jobs,
       coalesce(sum(mechanic_payout_cents) filter (where status = 'completed'), 0)::text as payout_cents,
       coalesce(sum(mechanic_payout_cents) filter (where status in ('accepted', 'en_route', 'in_progress')), 0)::text as pending_cents,
       coalesce(sum(platform_fee_cents) filter (where status = 'completed'), 0)::text as platform_fees_cents
     from jobs
     where mechanic_id = $1`,
    [user.id],
  );
  const row = rows[0];
  const jobs = await confirmedPaidJobs(user.id);
  const sum = (state: string) =>
    jobs.filter((job) => payoutState(job) === state).reduce((total, job) => total + job.mechanic_payout_cents, 0);
  return Response.json({
    completedJobs: Number(row?.completed_jobs ?? 0),
    payoutCents: Number(row?.payout_cents ?? 0),
    pendingCents: Number(row?.pending_cents ?? 0),
    platformFeesCents: Number(row?.platform_fees_cents ?? 0),
    platformFeePercent: 100 - (await mechanicPayoutPercent(user.id)),
    payoutPercent: await mechanicPayoutPercent(user.id),
    // Confirmed-paid jobs: owed = completed and not yet paid out by Zippy; paidOut = owner marked paid out.
    owedCents: sum("owed"),
    paidOutCents: sum("paid_out"),
    upcomingCents: sum("upcoming"),
    payoutJobs: jobs.map((job) => ({
      id: job.id,
      customerName: job.customer_name,
      serviceType: job.service_type,
      scheduledAt: job.scheduled_at,
      status: job.status,
      paymentStatus: job.payment_status,
      totalCents: job.quote_total_cents,
      laborCoveredCents: job.labor_covered_cents,
      platformFeeCents: job.platform_fee_cents,
      mechanicPayoutCents: job.mechanic_payout_cents,
      payoutState: payoutState(job),
      payoutPaidAt: job.payout_paid_at,
      payoutMethod: job.payout_method,
      payoutNote: job.payout_note,
      partsBreakdown: partsBreakdown(job),
    })),
  });
}
