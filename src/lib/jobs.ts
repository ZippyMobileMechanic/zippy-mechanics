import { sql } from "./db";
import type { SessionUser } from "./auth";

export type JobRow = {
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
  payment_status: string;
  created_at: string;
  updated_at: string;
  customer_name: string;
  mechanic_name: string | null;
  mechanic_city: string | null;
  mechanic_lat: number | null;
  mechanic_lng: number | null;
  review_rating: number | null;
  review_comment: string | null;
};

const JOB_SELECT = `
  select j.*,
    c.name as customer_name,
    m.display_name as mechanic_name,
    m.city as mechanic_city,
    m.lat as mechanic_lat,
    m.lng as mechanic_lng,
    r.rating as review_rating,
    r.comment as review_comment
  from jobs j
  join users c on c.id = j.customer_id
  left join mechanic_profiles m on m.user_id = j.mechanic_id
  left join reviews r on r.job_id = j.id
`;

export async function listJobsFor(user: SessionUser): Promise<JobRow[]> {
  if (user.role === "admin") {
    return sql<JobRow>(`${JOB_SELECT} order by j.created_at desc`);
  }
  if (user.role === "mechanic") {
    return sql<JobRow>(`${JOB_SELECT} where j.mechanic_id = $1 order by j.scheduled_at asc`, [user.id]);
  }
  return sql<JobRow>(`${JOB_SELECT} where j.customer_id = $1 order by j.created_at desc`, [user.id]);
}

export async function getJob(id: string): Promise<JobRow | null> {
  const rows = await sql<JobRow>(`${JOB_SELECT} where j.id = $1`, [id]);
  return rows[0] ?? null;
}

export function canSeeJob(user: SessionUser, job: JobRow): boolean {
  if (user.role === "admin") return true;
  if (user.role === "customer") return job.customer_id === user.id;
  return job.mechanic_id === user.id;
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
