import { sql } from "./db";
import { CONFIRMED_PAYMENT_STATUSES } from "./fees";

export type PayoutJob = {
  id: string;
  mechanic_id: string;
  mechanic_name: string;
  customer_name: string;
  service_type: string;
  location_label: string;
  scheduled_at: string;
  status: string;
  payment_status: string;
  payment_provider: string;
  quote_total_cents: number;
  labor_covered_cents: number;
  platform_fee_cents: number;
  mechanic_payout_cents: number;
  payout_paid_at: string | null;
  payout_method: string;
  payout_note: string;
  reward_kind: string;
  reward_value_cents: number;
  service_parts_cents: number;
  service_parts_cost_cents: number;
  mechanic_payout_percent: number | null;
};

const CONFIRMED_SQL = CONFIRMED_PAYMENT_STATUSES.map((status) => `'${status}'`).join(", ");

/**
 * Jobs whose customer payment is confirmed and that were not cancelled or declined.
 * A job counts as paid once the customer confirms payment; it becomes "owed" to the
 * mechanic when the job is completed.
 */
export async function confirmedPaidJobs(mechanicId?: string): Promise<PayoutJob[]> {
  return sql<PayoutJob>(
    `select j.id, j.mechanic_id, m.display_name as mechanic_name, c.name as customer_name,
            j.service_type, j.location_label, j.scheduled_at, j.status, j.payment_status, j.payment_provider,
            j.quote_total_cents, j.labor_covered_cents, j.platform_fee_cents, j.mechanic_payout_cents,
            j.payout_paid_at, j.payout_method, j.payout_note,
            j.reward_kind, j.reward_value_cents,
            j.service_parts_cents, j.service_parts_cost_cents, j.mechanic_payout_percent
     from jobs j
     join users c on c.id = j.customer_id
     join mechanic_profiles m on m.user_id = j.mechanic_id
     where j.mechanic_id is not null
       and j.status not in ('cancelled', 'declined')
       and j.payment_status in (${CONFIRMED_SQL})
       and ($1::uuid is null or j.mechanic_id = $1::uuid)
     order by j.scheduled_at desc`,
    [mechanicId ?? null],
  );
}

export type PayoutState = "owed" | "paid_out" | "upcoming";

export function payoutState(job: { status: string; payout_paid_at: string | null }): PayoutState {
  if (job.payout_paid_at) return "paid_out";
  if (job.status === "completed") return "owed";
  return "upcoming";
}
