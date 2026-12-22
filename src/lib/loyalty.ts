import { sql, withTransaction, type TxQuery } from "./db";

/** Zippy Rewards (customers only). 10 points per $1 actually paid = 1,000 points per $100. */
export const POINTS_PER_DOLLAR = 10;

export type RewardKind = "oil_change" | "multipoint";

export const REWARDS: Record<RewardKind, { kind: RewardKind; label: string; points: number; serviceType: string; problem: string }> = {
  oil_change: {
    kind: "oil_change",
    label: "Free Oil Change",
    points: 10_000,
    serviceType: "oil",
    problem: "Zippy Rewards: free oil change redeemed with loyalty points.",
  },
  multipoint: {
    kind: "multipoint",
    label: "Free Routine Service Multi-Point Inspection",
    points: 25_000,
    serviceType: "multipoint",
    problem: "Zippy Rewards: free routine service multi-point inspection redeemed with loyalty points.",
  },
};

export const REWARD_LIST = [REWARDS.oil_change, REWARDS.multipoint];

export const LOYALTY_DISCLAIMER =
  "Points have no cash value and can't be transferred. Zippy may change or end the rewards program.";

export const REWARD_MECHANIC_NOTE =
  "Mechanics are still paid their normal payout for reward visits. Zippy covers that cost.";

/** Captured payment statuses: the visit is completed and the customer's payment was taken. */
const CAPTURED = ["mock_paid", "stripe_paid", "zelle_paid", "cashapp_paid"];

export function pointsForCents(cents: number): number {
  return Math.max(0, Math.floor((Math.max(0, Math.round(cents)) * POINTS_PER_DOLLAR) / 100));
}

function isRewardKind(value: unknown): value is RewardKind {
  return value === "oil_change" || value === "multipoint";
}

/**
 * Bring one customer's ledger up to date with their visits:
 * - completed, captured customer visits earn points on what the customer actually paid (quote_total_cents;
 *   Monthly Plan-covered labor is not included), once per job;
 * - earned points are reversed if that visit is later cancelled, declined, or its payment released/refunded;
 * - points spent on a reward visit are returned if that reward visit is cancelled or declined.
 * Idempotent: unique (job_id, kind) stops duplicates.
 */
export async function syncCustomerPoints(userId: string): Promise<void> {
  const captured = CAPTURED.map((s) => `'${s}'`).join(", ");
  await sql(
    `insert into loyalty_ledger (id, user_id, job_id, kind, points, note)
     select gen_random_uuid(), j.customer_id, j.id, 'earn', floor(j.quote_total_cents * ${POINTS_PER_DOLLAR} / 100.0)::int,
            'Earned on a completed visit'
     from jobs j
     join users u on u.id = j.customer_id
     where j.customer_id = $1
       and u.role = 'customer' and not u.is_guest
       and j.requester_kind = 'customer'
       and j.reward_kind = ''
       and j.status = 'completed'
       and j.payment_status in (${captured})
       and j.quote_total_cents > 0
     on conflict do nothing`,
    [userId],
  );
  await sql(
    `insert into loyalty_ledger (id, user_id, job_id, kind, points, note)
     select gen_random_uuid(), e.user_id, e.job_id, 'reverse_earn', -e.points, 'Points removed: visit cancelled or refunded'
     from loyalty_ledger e
     join jobs j on j.id = e.job_id
     where e.user_id = $1 and e.kind = 'earn'
       and (j.status in ('cancelled', 'declined') or j.payment_status like '%refunded' or j.payment_status like '%canceled')
     on conflict do nothing`,
    [userId],
  );
  await sql(
    `insert into loyalty_ledger (id, user_id, job_id, kind, points, note)
     select gen_random_uuid(), r.user_id, r.job_id, 'refund_redeem', -r.points, 'Points returned: reward visit cancelled'
     from loyalty_ledger r
     join jobs j on j.id = r.job_id
     where r.user_id = $1 and r.kind = 'redeem'
       and j.status in ('cancelled', 'declined')
     on conflict do nothing`,
    [userId],
  );
}

/** Sync every customer who has ledger entries or reward visits (used for owner totals). */
export async function syncAllCustomers(): Promise<void> {
  const users = await sql<{ id: string }>(
    `select distinct u.id from users u
     where u.role = 'customer' and not u.is_guest
       and (exists (select 1 from loyalty_ledger l where l.user_id = u.id)
            or exists (select 1 from jobs j where j.customer_id = u.id and j.status = 'completed'))`,
  );
  for (const u of users) await syncCustomerPoints(u.id);
}

async function balanceWith(tx: TxQuery | typeof sql, userId: string): Promise<number> {
  const rows = await tx<{ balance: string | number }>(
    "select coalesce(sum(points), 0) as balance from loyalty_ledger where user_id = $1",
    [userId],
  );
  return Number(rows[0]?.balance ?? 0);
}

export type LedgerEntry = {
  id: string;
  job_id: string | null;
  kind: string;
  points: number;
  note: string;
  created_at: string;
  service_type: string | null;
  reward_kind: string | null;
};

export async function customerRewards(userId: string) {
  await syncCustomerPoints(userId);
  const balance = await balanceWith(sql, userId);
  const history = await sql<LedgerEntry>(
    `select l.id, l.job_id, l.kind, l.points, l.note, l.created_at, j.service_type, j.reward_kind
     from loyalty_ledger l left join jobs j on j.id = l.job_id
     where l.user_id = $1
     order by l.created_at desc, l.kind asc
     limit 50`,
    [userId],
  );
  return {
    balance,
    pointsPerDollar: POINTS_PER_DOLLAR,
    rewards: REWARD_LIST.map((reward) => ({
      kind: reward.kind,
      label: reward.label,
      points: reward.points,
      serviceType: reward.serviceType,
      canRedeem: balance >= reward.points,
      pointsNeeded: Math.max(0, reward.points - balance),
    })),
    history,
    disclaimer: LOYALTY_DISCLAIMER,
    mechanicNote: REWARD_MECHANIC_NOTE,
  };
}

/** Points earned (net of any reversal) on one job, for the customer's job page. */
export async function jobPoints(userId: string, jobId: string): Promise<{ earned: number; reversed: boolean; redeemed: number; refunded: boolean }> {
  await syncCustomerPoints(userId);
  const rows = await sql<{ kind: string; points: number }>(
    "select kind, points from loyalty_ledger where user_id = $1 and job_id = $2",
    [userId, jobId],
  );
  const earned = rows.find((r) => r.kind === "earn")?.points ?? 0;
  const reversed = rows.some((r) => r.kind === "reverse_earn");
  const redeemed = -(rows.find((r) => r.kind === "redeem")?.points ?? 0);
  const refunded = rows.some((r) => r.kind === "refund_redeem");
  return { earned, reversed, redeemed, refunded };
}

export class RedeemError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export type RewardBooking = {
  mechanicId: string;
  vehicleYear: number;
  vehicleMake: string;
  vehicleModel: string;
  locationLabel: string;
  lat: number;
  lng: number;
  scheduledAt: string;
  problem?: string;
};

/**
 * Redeem a reward: checks the balance under a per-customer lock, creates a $0 reward visit
 * (normal quote kept for the mechanic's payout), and deducts the points. All or nothing.
 */
export async function redeemReward(input: {
  userId: string;
  reward: unknown;
  booking: RewardBooking;
  quote: {
    laborCents: number;
    travelCents: number;
    partsCents: number;
    totalCents: number;
    platformFeeCents: number;
    mechanicPayoutCents: number;
    payoutPercent: number;
  };
}): Promise<{ id: string; balance: number }> {
  if (!isRewardKind(input.reward)) throw new RedeemError("Pick a reward.");
  const reward = REWARDS[input.reward];
  await syncCustomerPoints(input.userId);
  return withTransaction(async (tx) => {
    // Serialize redemptions per customer so two clicks can't spend the same points twice.
    await tx("select pg_advisory_xact_lock(hashtext($1))", [`loyalty:${input.userId}`]);
    const role = await tx<{ role: string; is_guest: boolean }>("select role, is_guest from users where id = $1", [input.userId]);
    if (role[0]?.role !== "customer" || role[0]?.is_guest) throw new RedeemError("Rewards are for customer accounts.", 403);
    const balance = await balanceWith(tx, input.userId);
    if (balance < reward.points) {
      throw new RedeemError(`You need ${reward.points.toLocaleString("en-US")} points for ${reward.label}. You have ${balance.toLocaleString("en-US")}.`);
    }
    const id = crypto.randomUUID();
    const b = input.booking;
    const q = input.quote;
    const problem = (b.problem ?? "").trim().length >= 8 ? (b.problem ?? "").trim() : reward.problem;
    await tx(
      `insert into jobs (
         id, customer_id, mechanic_id, status, service_type, problem, vehicle_year, vehicle_make, vehicle_model,
         location_label, lat, lng, scheduled_at, quote_labor_cents, quote_travel_cents, quote_parts_cents,
         quote_total_cents, platform_fee_cents, mechanic_payout_cents, mechanic_payout_percent, payment_status, payment_provider,
         requester_kind, labor_covered_cents, reward_kind, reward_points, reward_value_cents
       ) values ($1,$2,$3,'requested',$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,0,$16,$17,$18,'reward_covered','reward','customer',0,$19,$20,$21)`,
      [
        id, input.userId, b.mechanicId, reward.serviceType, problem, b.vehicleYear, b.vehicleMake, b.vehicleModel,
        b.locationLabel, b.lat, b.lng, new Date(b.scheduledAt).toISOString(),
        q.laborCents, q.travelCents, q.partsCents, q.platformFeeCents, q.mechanicPayoutCents, q.payoutPercent,
        reward.kind, reward.points, q.totalCents,
      ],
    );
    await tx(
      "insert into loyalty_ledger (id, user_id, job_id, kind, points, note) values ($1, $2, $3, 'redeem', $4, $5)",
      [crypto.randomUUID(), input.userId, id, -reward.points, `Redeemed: ${reward.label}`],
    );
    await tx(
      "insert into job_events (id, job_id, status, note, actor_id) values ($1, $2, 'requested', $3, $4)",
      [crypto.randomUUID(), id, `Zippy Rewards visit booked with ${reward.points.toLocaleString("en-US")} points. $0 due from the customer; Zippy covers the mechanic's payout. Waiting for the mechanic to accept.`, input.userId],
    );
    return { id, balance: balance - reward.points };
  });
}

export async function ownerLoyaltySummary() {
  await syncAllCustomers();
  const totals = await sql<{ outstanding: string | number; earned: string | number; redeemed_points: string | number }>(
    `select coalesce(sum(points), 0) as outstanding,
            coalesce(sum(points) filter (where kind = 'earn'), 0) as earned,
            coalesce(-sum(points) filter (where kind in ('redeem', 'refund_redeem')), 0) as redeemed_points
     from loyalty_ledger`,
  );
  const rewards = await sql<{ reward_kind: string; redeemed: number; active: number; cancelled: number; completed: number; cost_cents: string | number; owed_cents: string | number }>(
    `select reward_kind,
            count(*)::int as redeemed,
            count(*) filter (where status not in ('cancelled', 'declined'))::int as active,
            count(*) filter (where status in ('cancelled', 'declined'))::int as cancelled,
            count(*) filter (where status = 'completed')::int as completed,
            coalesce(sum(mechanic_payout_cents) filter (where status not in ('cancelled', 'declined')), 0) as cost_cents,
            coalesce(sum(mechanic_payout_cents) filter (where status = 'completed' and payout_paid_at is null), 0) as owed_cents
     from jobs where reward_kind <> ''
     group by reward_kind`,
  );
  return {
    pointsOutstanding: Number(totals[0]?.outstanding ?? 0),
    pointsEarned: Number(totals[0]?.earned ?? 0),
    pointsRedeemed: Number(totals[0]?.redeemed_points ?? 0),
    rewardsRedeemed: rewards.reduce((sum, r) => sum + r.active, 0),
    rewardsCancelled: rewards.reduce((sum, r) => sum + r.cancelled, 0),
    rewardCostCents: rewards.reduce((sum, r) => sum + Number(r.cost_cents), 0),
    rewardOwedCents: rewards.reduce((sum, r) => sum + Number(r.owed_cents), 0),
    byReward: REWARD_LIST.map((reward) => {
      const row = rewards.find((r) => r.reward_kind === reward.kind);
      return {
        kind: reward.kind,
        label: reward.label,
        redeemed: row?.active ?? 0,
        completed: row?.completed ?? 0,
        cancelled: row?.cancelled ?? 0,
        costCents: Number(row?.cost_cents ?? 0),
      };
    }),
  };
}
