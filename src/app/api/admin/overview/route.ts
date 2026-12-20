import { isResponse, requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { listJobsFor } from "@/lib/jobs";

export async function GET() {
  const user = await requireUser(["admin"]);
  if (isResponse(user)) return user;
  const mechanics = await sql(
    `select p.user_id, p.display_name, p.city, p.status, p.background_check_status, p.w9_status,
            p.rating_avg, p.jobs_completed, p.hourly_rate_cents, p.service_radius_miles, u.email
     from mechanic_profiles p
     join users u on u.id = p.user_id
     order by case p.status when 'pending' then 0 when 'draft' then 1 else 2 end, p.display_name`,
  );
  const jobs = await listJobsFor(user);
  return Response.json({ mechanics, jobs });
}
