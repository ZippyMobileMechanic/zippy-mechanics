import { isResponse, requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";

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
  return Response.json({
    completedJobs: Number(row?.completed_jobs ?? 0),
    payoutCents: Number(row?.payout_cents ?? 0),
    pendingCents: Number(row?.pending_cents ?? 0),
    platformFeesCents: Number(row?.platform_fees_cents ?? 0),
  });
}
