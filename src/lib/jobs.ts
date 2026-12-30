import { sql } from "./db";
import { openEmergenciesFor } from "./roadside";
import type { SessionUser } from "./auth";

export type JobRow = {
  is_in_person_quote?: boolean;
  in_person_quote_status?: string;
  in_person_quote_note?: string;
  in_person_quote_revision?: number;
  service_parts_cents?: number;
  service_base_total_cents?: number | null;
  payout_paid_at?: string | null;
  id: string;
  customer_id: string;
  mechanic_id: string | null;
  status: string;
  service_type: string;
  problem: string;
  vehicle_year: number;
  vehicle_make: string;
  vehicle_model: string;
  location_label: string;
  lat: number;
  lng: number;
  scheduled_at: string;
  quote_labor_cents: number;
  quote_travel_cents: number;
  quote_parts_cents: number;
  quote_total_cents: number;
  platform_fee_cents: number;
  mechanic_payout_cents: number;
  mechanic_payout_percent?: number | null;
  payment_status: string;
  created_at: string;
  updated_at: string;
  customer_name: string;
  mechanic_name: string | null;
  mechanic_is_owner?: boolean;
  mechanic_city: string | null;
  mechanic_lat: number | null;
  mechanic_lng: number | null;
  review_rating: number | null;
  review_comment: string | null;
  requester_kind: string;
  stock_number: string;
  dealership_name: string;
  payment_provider: string;
  stripe_payment_intent_id: string;
  card_last4: string;
  payment_reference: string;
  labor_covered_cents: number;
  fleet_vehicle_id: string | null;
  fleet_batch_id: string | null;
  fleet_company_name: string;
  is_emergency: boolean;
  roadside_type: string;
  contact_phone: string;
  roadside_parts_cents: number;
  is_inspection: boolean;
  is_key_programming?: boolean;
  is_towing?: boolean;
  claim_number: string;
  vin: string;
  owner_contact: string;
  damage_notes: string;
  due_date: string | null;
  insurer_company_name: string;
  inspection_submitted_at: string | null;
  reward_kind: string;
  reward_points: number;
  reward_value_cents: number;
  scanned_vin: string;
  scanned_vin_year: string;
  scanned_vin_make: string;
  scanned_vin_model: string;
  scanned_vin_trim: string;
  scanned_vin_engine: string;
  vin_scanned_at: string | null;
  vin_scanned_by: string | null;
  vin_entry_method: string;
  vin_check_digit_ok: boolean | null;
  vin_decoded: boolean;
  vin_mismatch: boolean;
  vin_mismatch_note: string;
};

const JOB_SELECT = `
  select j.*,
    c.name as customer_name,
    case when (m.is_owner or m.is_staff)
      then coalesce(nullif(trim(owner_mechanic.name), ''), 'Zippy Mobile Mechanic')
        || case when coalesce(nullif(trim(owner_mechanic.name), ''), '') in ('', 'Zippy Mobile Mechanic') then '' else ' — Zippy Mobile Mechanic' end
      else m.display_name end as mechanic_name,
    coalesce(m.is_owner or m.is_staff, false) as mechanic_is_owner,
    m.city as mechanic_city,
    case when (m.is_owner or m.is_staff) then null else m.lat end as mechanic_lat,
    case when (m.is_owner or m.is_staff) then null else m.lng end as mechanic_lng,
    r.rating as review_rating,
    r.comment as review_comment
  from jobs j
  join users c on c.id = j.customer_id
  left join mechanic_profiles m on m.user_id = j.mechanic_id
  left join users owner_mechanic on owner_mechanic.id = m.user_id and (m.is_owner or m.is_staff)
  left join reviews r on r.job_id = j.id
`;

export async function listJobsFor(user: SessionUser): Promise<JobRow[]> {
  if (user.role === "admin") {
    return sql<JobRow>(`${JOB_SELECT} order by j.created_at desc`);
  }
  if (user.role === "mechanic") {
    const own = await sql<JobRow>(
      `${JOB_SELECT}
       where j.mechanic_id = $1
         and (j.status <> 'requested' or j.is_in_person_quote or j.payment_status in ('mock_authorized', 'stripe_authorized', 'mock_paid', 'stripe_paid', 'zelle_authorized', 'zelle_paid', 'cashapp_authorized', 'cashapp_paid', 'reward_covered'))
       order by j.scheduled_at asc`,
      [user.id],
    );
    // Paid emergency roadside or insurance inspection jobs that no mechanic has claimed yet and this mechanic can take.
    const emergencyIds = await openEmergenciesFor(user.id);
    const open = emergencyIds.length
      ? await sql<JobRow>(`${JOB_SELECT} where j.id = any($1::uuid[])`, [emergencyIds])
      : [];
    // Unclaimed Key Programming / Towing requests near this technician, if they offer that service.
    const specialtyIds = await openSpecialtyFor(user.id);
    const specialty = specialtyIds.length
      ? await sql<JobRow>(`${JOB_SELECT} where j.id = any($1::uuid[])`, [specialtyIds])
      : [];
    return [...open, ...specialty, ...own].sort((a, b) => Number(b.is_emergency) - Number(a.is_emergency));
  }
  return sql<JobRow>(`${JOB_SELECT} where j.customer_id = $1 order by j.created_at desc`, [user.id]);
}

export async function getJob(id: string): Promise<JobRow | null> {
  const rows = await sql<JobRow>(`${JOB_SELECT} where j.id = $1`, [id]);
  return rows[0] ?? null;
}

export function canSeeJob(user: SessionUser, job: JobRow): boolean {
  if (user.role === "admin") return true;
  if (user.role === "customer" || user.role === "dealership" || user.role === "fleet" || user.role === "insurer") return job.customer_id === user.id;
  if (job.mechanic_id === user.id) return true;
  return false;
}

/** Mechanics can also open an unclaimed emergency roadside job they are eligible for. */
export async function mechanicCanSeeJob(user: SessionUser, job: JobRow): Promise<boolean> {
  if (canSeeJob(user, job)) return true;
  if (user.role !== "mechanic" || job.mechanic_id) return false;
  if (job.is_key_programming || job.is_towing) return (await openSpecialtyFor(user.id)).includes(job.id);
  if (!(job.is_emergency || job.is_inspection)) return false;
  return (await openEmergenciesFor(user.id)).includes(job.id);
}

export async function addEvent(jobId: string, status: string, note: string, actorId: string): Promise<void> {
  await sql("insert into job_events (id, job_id, status, note, actor_id) values ($1, $2, $3, $4, $5)", [
    crypto.randomUUID(),
    jobId,
    status,
    note,
    actorId,
  ]);
}

export async function jobEvents(jobId: string) {
  return sql<{ id: string; status: string; note: string; created_at: string }>(
    "select id, status, note, created_at from job_events where job_id = $1 order by created_at asc",
    [jobId],
  );
}

/** Unclaimed Key Programming or Towing requests this approved technician can take (offers the service and covers the location). */
export async function openSpecialtyFor(mechanicId: string): Promise<string[]> {
  const profile = await sql<{ lat: number; lng: number; service_radius_miles: number; skills: string[]; status: string }>(
    "select lat, lng, service_radius_miles, skills, status from mechanic_profiles where user_id = $1",
    [mechanicId],
  );
  const me = profile[0];
  if (!me || me.status !== "approved") return [];
  const skills = Array.isArray(me.skills) ? me.skills : [];
  const rows = await sql<{ id: string; lat: number; lng: number; service_type: string }>(
    "select j.id, j.lat, j.lng, j.service_type from jobs j " +
      "where (j.is_key_programming or j.is_towing) and j.mechanic_id is null and j.status = 'requested' " +
      "and not exists (select 1 from job_events e where e.job_id = j.id and e.status = 'passed' and e.actor_id = $1)",
    [mechanicId],
  );
  const { milesBetween } = await import("./geo");
  return rows
    .filter((row) => skills.includes(row.service_type))
    .filter((row) => milesBetween(Number(row.lat), Number(row.lng), Number(me.lat), Number(me.lng)) <= Number(me.service_radius_miles))
    .map((row) => row.id);
}
