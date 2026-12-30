import { sql } from "./db";
import { CONFIRMED_PAYMENT_STATUSES } from "./fees";
import {
  HOLIDAY_ACTIVITY_DAYS,
  HOLIDAY_BONUS_CENTS,
  HOLIDAY_LIFETIME_JOBS_REQUIRED,
  HOLIDAY_RECENT_JOBS_REQUIRED,
  SIGN_ON_BONUS_CENTS,
  SIGN_ON_JOBS_REQUIRED,
  chicagoToday,
  federalHolidays,
  nextFederalHoliday,
  type FederalHoliday,
} from "./bonus-copy";

const CONFIRMED_SQL = CONFIRMED_PAYMENT_STATUSES.map((status) => `'${status}'`).join(", ");

/**
 * A completed work order: the job is completed and its payment is confirmed (reward visits included).
 * Cancelled and declined jobs are not completed; refunded or released payments are excluded.
 */
const COMPLETED_PAID_SQL = `j.status = 'completed'
  and j.payment_status in (${CONFIRMED_SQL})
  and j.payment_status not like '%refunded'
  and j.payment_status not like '%cancel%'`;

/** When the job was completed: the first "completed" job event, else the job's last update. */
const COMPLETED_AT_SQL = `coalesce(
  (select min(e.created_at) from job_events e where e.job_id = j.id and e.status = 'completed'),
  j.updated_at)`;

export async function bonusLaunchDate(): Promise<string> {
  await sql(
    `insert into app_meta (key, value)
     values ('mechanic_bonuses_launch_date', to_char((now() at time zone 'America/Chicago')::date, 'YYYY-MM-DD'))
     on conflict (key) do nothing`,
  );
  const rows = await sql<{ value: string }>("select value from app_meta where key = 'mechanic_bonuses_launch_date'");
  return rows[0]?.value ?? chicagoToday();
}

/** Award the one-time $1,000 sign-on bonus to every mechanic with 100+ completed, paid work orders. */
async function awardSignOnBonuses(mechanicId: string | null): Promise<void> {
  await sql(
    `insert into mechanic_bonuses (id, mechanic_id, bonus_type, amount_cents, lifetime_completed)
     select gen_random_uuid(), m.user_id, 'sign_on', $2, c.n
     from mechanic_profiles m
     cross join lateral (
       select count(*)::int as n from jobs j where j.mechanic_id = m.user_id and ${COMPLETED_PAID_SQL}
     ) c
     where c.n >= $3 and ($1::uuid is null or m.user_id = $1::uuid) and not exists (select 1 from users owner_u where owner_u.id = m.user_id and owner_u.role in ('admin', 'staff'))
     on conflict (mechanic_id) where bonus_type = 'sign_on' do nothing`,
    [mechanicId, SIGN_ON_BONUS_CENTS, SIGN_ON_JOBS_REQUIRED],
  );
}

/**
 * Award the $100 holiday bonus for one holiday to every eligible mechanic.
 * Eligible on the holiday: 100+ lifetime completed jobs and 5+ completed jobs in the 30 days before the holiday.
 * Only jobs completed before the holiday starts (Chicago time) count, so the bonus never depends on taking
 * (or not declining) jobs on the holiday itself. No work is required on holidays.
 */
async function awardHoliday(holiday: FederalHoliday, mechanicId: string | null): Promise<void> {
  await sql(
    `insert into mechanic_bonuses (id, mechanic_id, bonus_type, amount_cents, holiday_date, holiday_name, lifetime_completed, recent_completed)
     select gen_random_uuid(), m.user_id, 'holiday', $2, $3::date, $4, c.lifetime, c.recent
     from mechanic_profiles m
     cross join lateral (
       select
         count(*) filter (where ${COMPLETED_AT_SQL} < ($3::date::timestamp at time zone 'America/Chicago'))::int as lifetime,
         count(*) filter (where ${COMPLETED_AT_SQL} >= (($3::date - $7::int)::timestamp at time zone 'America/Chicago')
                            and ${COMPLETED_AT_SQL} < ($3::date::timestamp at time zone 'America/Chicago'))::int as recent
       from jobs j where j.mechanic_id = m.user_id and ${COMPLETED_PAID_SQL}
     ) c
     where c.lifetime >= $5 and c.recent >= $6 and ($1::uuid is null or m.user_id = $1::uuid) and not exists (select 1 from users owner_u where owner_u.id = m.user_id and owner_u.role in ('admin', 'staff'))
     on conflict (mechanic_id, holiday_date) where bonus_type = 'holiday' do nothing`,
    [mechanicId, HOLIDAY_BONUS_CENTS, holiday.date, holiday.name, HOLIDAY_LIFETIME_JOBS_REQUIRED, HOLIDAY_RECENT_JOBS_REQUIRED, HOLIDAY_ACTIVITY_DAYS],
  );
}

/** Federal holidays that have arrived (today or earlier, Chicago) on or after the launch date. */
export function holidaysToCheck(launchDate: string, today: string): FederalHoliday[] {
  const out: FederalHoliday[] = [];
  for (let year = Number(launchDate.slice(0, 4)); year <= Number(today.slice(0, 4)); year++) {
    for (const h of federalHolidays(year)) {
      if (h.date >= launchDate && h.date <= today) out.push(h);
    }
  }
  return out;
}

/**
 * Create any bonus entries that are due. Safe to run as often as needed (unique indexes keep it idempotent).
 * Runs when the admin overview, admin payouts, or mechanic dashboard loads.
 */
export async function syncMechanicBonuses(mechanicId?: string, now: Date = new Date()): Promise<void> {
  const id = mechanicId ?? null;
  try {
    await awardSignOnBonuses(id);
    const launch = await bonusLaunchDate();
    for (const holiday of holidaysToCheck(launch, chicagoToday(now))) {
      await awardHoliday(holiday, id);
    }
  } catch (error) {
    // Bonuses must never break a page load.
    console.error("mechanic bonus sync failed", error);
  }
}

export type BonusRow = {
  id: string;
  mechanic_id: string;
  mechanic_name: string;
  bonus_type: "sign_on" | "holiday";
  amount_cents: number;
  holiday_date: string | null;
  holiday_name: string;
  status: "owed" | "paid";
  earned_at: string;
  paid_at: string | null;
  lifetime_completed: number;
  recent_completed: number;
};

export async function listBonuses(mechanicId?: string): Promise<BonusRow[]> {
  return sql<BonusRow>(
    `select b.id, b.mechanic_id, m.display_name as mechanic_name, b.bonus_type, b.amount_cents,
            to_char(b.holiday_date, 'YYYY-MM-DD') as holiday_date, b.holiday_name, b.status,
            b.earned_at, b.paid_at, b.lifetime_completed, b.recent_completed
     from mechanic_bonuses b
     join mechanic_profiles m on m.user_id = b.mechanic_id
     where ($1::uuid is null or b.mechanic_id = $1::uuid)
     order by b.earned_at desc, b.holiday_date desc nulls first`,
    [mechanicId ?? null],
  );
}

export async function mechanicBonusSummary(mechanicId: string, now: Date = new Date()) {
  await syncMechanicBonuses(mechanicId, now);
  const today = chicagoToday(now);
  const counts = await sql<{ lifetime: number; recent: number }>(
    `select count(*)::int as lifetime,
            count(*) filter (where ${COMPLETED_AT_SQL} >= (($2::date - $3::int)::timestamp at time zone 'America/Chicago'))::int as recent
     from jobs j where j.mechanic_id = $1::uuid and ${COMPLETED_PAID_SQL}`,
    [mechanicId, today, HOLIDAY_ACTIVITY_DAYS],
  );
  const lifetime = counts[0]?.lifetime ?? 0;
  const recent = counts[0]?.recent ?? 0;
  const bonuses = await listBonuses(mechanicId);
  const signOn = bonuses.find((b) => b.bonus_type === "sign_on") ?? null;
  const launchDate = await bonusLaunchDate();
  const next = nextFederalHoliday(today);
  const sum = (status: string) => bonuses.filter((b) => b.status === status).reduce((t, b) => t + b.amount_cents, 0);
  return {
    lifetimeCompleted: lifetime,
    signOnJobsRequired: SIGN_ON_JOBS_REQUIRED,
    signOnBonusCents: SIGN_ON_BONUS_CENTS,
    signOn: signOn
      ? { status: signOn.status, earnedAt: signOn.earned_at, paidAt: signOn.paid_at, amountCents: signOn.amount_cents }
      : null,
    holiday: {
      bonusCents: HOLIDAY_BONUS_CENTS,
      lifetimeRequired: HOLIDAY_LIFETIME_JOBS_REQUIRED,
      recentCompleted: recent,
      recentRequired: HOLIDAY_RECENT_JOBS_REQUIRED,
      activityDays: HOLIDAY_ACTIVITY_DAYS,
      eligibleNow: lifetime >= HOLIDAY_LIFETIME_JOBS_REQUIRED && recent >= HOLIDAY_RECENT_JOBS_REQUIRED,
      next: { ...next, beforeLaunch: next.date < launchDate },
    },
    launchDate,
    owedCents: sum("owed"),
    paidCents: sum("paid"),
    history: bonuses.map((b) => ({
      id: b.id,
      type: b.bonus_type,
      label: b.bonus_type === "sign_on" ? "Sign-on bonus ($1,000 after 100 completed work orders)" : `Holiday bonus: ${b.holiday_name}`,
      holidayDate: b.holiday_date,
      amountCents: b.amount_cents,
      status: b.status,
      earnedAt: b.earned_at,
      paidAt: b.paid_at,
    })),
  };
}

export async function ownerBonusSummary() {
  const bonuses = await listBonuses();
  const byMechanic = new Map<string, {
    mechanicId: string;
    mechanicName: string;
    owedCents: number;
    paidCents: number;
    bonuses: ReturnType<typeof toPublic>[];
  }>();
  function toPublic(b: BonusRow) {
    return {
      id: b.id,
      type: b.bonus_type,
      label: b.bonus_type === "sign_on" ? "Sign-on bonus" : `Holiday bonus: ${b.holiday_name}`,
      holidayDate: b.holiday_date,
      amountCents: b.amount_cents,
      status: b.status,
      earnedAt: b.earned_at,
      paidAt: b.paid_at,
      lifetimeCompleted: b.lifetime_completed,
      recentCompleted: b.recent_completed,
    };
  }
  for (const b of bonuses) {
    const entry = byMechanic.get(b.mechanic_id) ?? { mechanicId: b.mechanic_id, mechanicName: b.mechanic_name, owedCents: 0, paidCents: 0, bonuses: [] };
    if (b.status === "owed") entry.owedCents += b.amount_cents;
    else entry.paidCents += b.amount_cents;
    entry.bonuses.push(toPublic(b));
    byMechanic.set(b.mechanic_id, entry);
  }
  const total = (status: string, type?: string) =>
    bonuses.filter((b) => b.status === status && (!type || b.bonus_type === type)).reduce((t, b) => t + b.amount_cents, 0);
  return {
    launchDate: await bonusLaunchDate(),
    owedCents: total("owed"),
    paidCents: total("paid"),
    signOnOwedCents: total("owed", "sign_on"),
    signOnPaidCents: total("paid", "sign_on"),
    holidayOwedCents: total("owed", "holiday"),
    holidayPaidCents: total("paid", "holiday"),
    count: bonuses.length,
    mechanics: [...byMechanic.values()].sort((a, b) => b.owedCents - a.owedCents || a.mechanicName.localeCompare(b.mechanicName)),
  };
}
