import { syncMechanicBonuses } from "@/lib/bonuses";
import { isResponse, requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { listJobsFor } from "@/lib/jobs";
import { sweepPendingVinDecodes } from "@/lib/vin-retry";

export async function GET() {
  const user = await requireUser(["admin"]);
  if (isResponse(user)) return user;
  const mechanics = await sql(
    `select p.user_id, p.display_name, p.city, p.status, p.background_check_status, p.w9_status,
            p.rating_avg, p.jobs_completed, p.hourly_rate_cents, p.service_radius_miles, u.email, u.phone, p.is_dealership_tech, p.dealership_employer, p.dealership_city, p.brands, p.years_experience,
            p.side_job_windows, p.has_own_tools, p.has_own_vehicle, p.certifications, p.skills, p.payout_percent, p.payout_percent_override,
            (select count(*) from mechanic_test_attempts a where a.mechanic_id = p.user_id and a.submitted_at is not null)::int as test_attempts,
            (select max(a.score_percent) from mechanic_test_attempts a where a.mechanic_id = p.user_id and a.submitted_at is not null)::int as test_best_score,
            (select bool_or(a.passed) from mechanic_test_attempts a where a.mechanic_id = p.user_id and a.submitted_at is not null) as test_passed,
            (select a.score_percent from mechanic_test_attempts a where a.mechanic_id = p.user_id and a.submitted_at is not null order by a.submitted_at desc limit 1)::int as test_last_score
     from mechanic_profiles p
     join users u on u.id = p.user_id
     order by case p.status when 'pending' then 0 when 'draft' then 1 else 2 end, p.display_name`,
  );
  const fleets = await sql(
    `select f.user_id, f.company_name, f.contact_name, f.fleet_size, f.city, u.email,
            (select count(*) from fleet_vehicles v where v.owner_id = f.user_id and not v.retired)::int as vehicles,
            (select count(*) from jobs j where j.customer_id = f.user_id)::int as jobs
     from fleet_profiles f join users u on u.id = f.user_id
     order by f.company_name`,
  );
  const insurers = await sql(
    "select i.user_id, i.company_name, i.adjuster_name, i.phone, u.email, " +
      "(select count(*) from jobs j where j.customer_id = i.user_id)::int as jobs " +
      "from insurer_profiles i join users u on u.id = i.user_id order by i.company_name",
  );
  const customers = await sql(
    `select u.id, u.name, u.email, u.phone, u.created_at, u.joined_for_future,
            (select count(*) from jobs j where j.customer_id = u.id)::int as jobs,
            exists (select 1 from customer_subscriptions cs where cs.user_id = u.id) as has_subscription
     from users u where u.role = 'customer'
     order by u.created_at desc`,
  );
  // Retry a few VINs that were confirmed while the NHTSA lookup was down.
  await sweepPendingVinDecodes(3);
  // Award any mechanic sign-on or holiday bonuses that are due.
  await syncMechanicBonuses();
  const jobs = await listJobsFor(user);
  return Response.json({ mechanics, fleets, insurers, customers, jobs });
}
