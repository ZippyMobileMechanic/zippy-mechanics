import { syncMechanicBonuses } from "@/lib/bonuses";
import { sql } from "@/lib/db";
import { listJobsFor, type JobRow } from "@/lib/jobs";
import { diagnosisSummariesForJobs, partsBreakdown } from "@/lib/service-mode";
import { sweepPendingVinDecodes } from "@/lib/vin-retry";
import { currentUser } from "@/lib/auth";
import { can, currentDesk, isDeskResponse } from "@/lib/staff";
import { ensureOwnerMechanic } from "@/lib/owner-mechanic";

export async function GET() {
  const desk = await requireDeskAny();
  if (isDeskResponse(desk)) return desk;
  const isOwner = desk.deskRole === "owner";
  if (isOwner) await ensureOwnerMechanic(desk.user.id);

  const mechanics = can(desk, "mechanics")
    ? await sql<Record<string, unknown>>(
        `select p.user_id, p.display_name, p.city, p.status, p.background_check_status, p.w9_status,
            p.rating_avg, p.jobs_completed, p.hourly_rate_cents, p.service_radius_miles, u.email, u.phone, p.is_owner, p.is_staff, coalesce(sm_team.status = 'active', false) as staff_active, p.covers_all_illinois, p.is_dealership_tech, p.dealership_employer, p.dealership_city, p.brands, p.years_experience,
            p.side_job_windows, p.has_own_tools, p.has_own_vehicle, p.certifications, p.skills, p.payout_percent, p.payout_percent_override,
            (select count(*) from mechanic_test_attempts a where a.mechanic_id = p.user_id and a.submitted_at is not null)::int as test_attempts,
            (select max(a.score_percent) from mechanic_test_attempts a where a.mechanic_id = p.user_id and a.submitted_at is not null)::int as test_best_score,
            (select bool_or(a.passed) from mechanic_test_attempts a where a.mechanic_id = p.user_id and a.submitted_at is not null) as test_passed,
            (select a.score_percent from mechanic_test_attempts a where a.mechanic_id = p.user_id and a.submitted_at is not null order by a.submitted_at desc limit 1)::int as test_last_score,
            (select s.signed_at from contractor_agreement_signatures s where s.mechanic_id = p.user_id and s.agreement_version = '1.0' order by s.signed_at desc limit 1) as agreement_signed_at,
            (select s.signed_name from contractor_agreement_signatures s where s.mechanic_id = p.user_id and s.agreement_version = '1.0' order by s.signed_at desc limit 1) as agreement_signed_name,
            (select e.status from contractor_agreement_emails e where e.mechanic_id = p.user_id order by e.created_at desc limit 1) as agreement_email_status,
            (select e.created_at from contractor_agreement_emails e where e.mechanic_id = p.user_id order by e.created_at desc limit 1) as agreement_email_at
     from mechanic_profiles p
     join users u on u.id = p.user_id
     left join staff_members sm_team on sm_team.user_id = p.user_id
     order by case p.status when 'pending' then 0 when 'draft' then 1 else 2 end, p.display_name`,
      )
    : [];
  if (!isOwner) {
    // Payout tiers are the owner's payout settings.
    for (const m of mechanics) {
      delete m.payout_percent;
      delete m.payout_percent_override;
    }
  }
  const fleets = can(desk, "business")
    ? await sql(
        `select f.user_id, f.company_name, f.contact_name, f.fleet_size, f.city, u.email,
            (select count(*) from fleet_vehicles v where v.owner_id = f.user_id and not v.retired)::int as vehicles,
            (select count(*) from jobs j where j.customer_id = f.user_id)::int as jobs
     from fleet_profiles f join users u on u.id = f.user_id
     order by f.company_name`,
      )
    : [];
  const insurers = can(desk, "business")
    ? await sql(
        "select i.user_id, i.company_name, i.adjuster_name, i.phone, u.email, " +
          "(select count(*) from jobs j where j.customer_id = i.user_id)::int as jobs " +
          "from insurer_profiles i join users u on u.id = i.user_id order by i.company_name",
      )
    : [];
  const dealerships = can(desk, "business")
    ? await sql(
        `select d.user_id, d.dealership_name, d.city, u.email, u.phone,
            (select count(*) from jobs j where j.customer_id = d.user_id)::int as jobs
     from dealership_profiles d join users u on u.id = d.user_id
     order by d.dealership_name`,
      )
    : [];
  const customers = can(desk, "customers")
    ? await sql(
        `select u.id, u.name, u.email, u.phone, u.created_at, u.joined_for_future,
            (select count(*) from jobs j where j.customer_id = u.id)::int as jobs
     from users u where u.role = 'customer'
     order by u.created_at desc`,
      )
    : [];
  if (!isOwner) {
    // Sign-up dates and join-for-free details are visible only to the owner.
    for (const c of customers as Record<string, unknown>[]) {
      delete c.created_at;
      delete c.joined_for_future;
    }
  }
  let jobs: Record<string, unknown>[] = [];
  if (can(desk, "bookings")) {
    // Retry a few VINs that were confirmed while the NHTSA lookup was down.
    await sweepPendingVinDecodes(3);
    // Award any mechanic sign-on or holiday bonuses that are due.
    await syncMechanicBonuses();
    jobs = (await listJobsFor({ ...desk.user, role: "admin" })) as unknown as Record<string, unknown>[];
    const summaries = await diagnosisSummariesForJobs(jobs as unknown as JobRow[], isOwner).catch(() => new Map());
    jobs = jobs.map((job) => ({ ...job, service: summaries.get(String(job.id)) ?? null, partsBreakdown: isOwner ? partsBreakdown(job as { service_parts_cents?: number; service_parts_cost_cents?: number; mechanic_payout_percent?: number | null }) : null }));
    if (!isOwner) {
      jobs = jobs.map((job) => {
        const copy = { ...job };
        delete copy.platform_fee_cents;
        delete copy.mechanic_payout_cents;
        delete copy.mechanic_payout_percent;
        return copy;
      });
    }
  }
  // Sales managers do not manage all bookings, but can see and take unassigned jobs and work their own.
  if (!can(desk, "bookings") && desk.user.role === "staff") {
    jobs = (await listJobsFor({ ...desk.user, role: "admin" }))
      .filter((job) => (!job.mechanic_id && ["requested", "accepted"].includes(job.status)) || job.mechanic_id === desk.user.id)
      .map((job) => {
        const copy = { ...job } as Record<string, unknown>;
        delete copy.platform_fee_cents;
        delete copy.mechanic_payout_cents;
        delete copy.mechanic_payout_percent;
        return copy;
      });
  }
  return Response.json({
    mechanics,
    fleets,
    insurers,
    dealerships,
    customers,
    jobs,
    ownerId: isOwner ? desk.user.id : undefined,
    workerId: desk.user.id,
    deskRole: desk.deskRole,
    areas: desk.areas,
  });
}

/** Any desk role may load the overview; each section is filtered by role. */
async function requireDeskAny() {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  const desk = await currentDesk();
  if (!desk) return Response.json({ error: "You do not have access to that." }, { status: 403 });
  return desk;
}
