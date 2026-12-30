import { isDeskResponse, requireDesk } from "@/lib/staff";
import { sql } from "@/lib/db";
import { AREAS } from "@/lib/visits";

export const dynamic = "force-dynamic";

const TZ = "America/Chicago";

type Counts = { today: number; d7: number; d30: number; all: number };
type VisitCounts = Counts & { uToday: number; u7: number; u30: number; uAll: number };

const SIGNUP_TYPES = [
  { key: "customer", label: "Customers" },
  { key: "join_free", label: "Join for free" },
  { key: "mechanic", label: "Mechanics" },
  { key: "dealership_tech", label: "Dealership tech side jobs" },
  { key: "dealership", label: "Dealerships" },
  { key: "fleet", label: "Fleet businesses" },
  { key: "insurer", label: "Insurance companies" },
] as const;

export async function GET() {
  const user = await requireDesk("stats");
  if (isDeskResponse(user)) return user;
  const isOwner = user.deskRole === "owner" && user.user.role === "admin";

  const todayStart = `((now() at time zone '${TZ}')::date)::timestamp at time zone '${TZ}'`;
  const ranges = {
    today: `created_at >= ${todayStart}`,
    d7: "created_at >= now() - interval '7 days'",
    d30: "created_at >= now() - interval '30 days'",
  };

  const visitRows = await sql<Record<string, string | number>>(
    `select area,
       count(*) filter (where ${ranges.today})::int as today,
       count(*) filter (where ${ranges.d7})::int as d7,
       count(*) filter (where ${ranges.d30})::int as d30,
       count(*)::int as all,
       count(distinct visitor_id) filter (where ${ranges.today})::int as u_today,
       count(distinct visitor_id) filter (where ${ranges.d7})::int as u7,
       count(distinct visitor_id) filter (where ${ranges.d30})::int as u30,
       count(distinct visitor_id)::int as u_all
     from page_visits group by area`,
  );
  const totalsRows = await sql<Record<string, number>>(
    `select count(*) filter (where ${ranges.today})::int as today,
       count(*) filter (where ${ranges.d7})::int as d7,
       count(*) filter (where ${ranges.d30})::int as d30,
       count(*)::int as all,
       count(distinct visitor_id) filter (where ${ranges.today})::int as u_today,
       count(distinct visitor_id) filter (where ${ranges.d7})::int as u7,
       count(distinct visitor_id) filter (where ${ranges.d30})::int as u30,
       count(distinct visitor_id)::int as u_all
     from page_visits`,
  );
  const signupRows = isOwner ? await sql<Record<string, string | number>>(
    `select kind,
       count(*) filter (where ${ranges.today})::int as today,
       count(*) filter (where ${ranges.d7})::int as d7,
       count(*) filter (where ${ranges.d30})::int as d30,
       count(*)::int as all
     from (
       select u.created_at,
         case
           when u.role = 'customer' and u.joined_for_future then 'join_free'
           when u.role = 'customer' then 'customer'
           when u.role = 'mechanic' and coalesce(mp.is_dealership_tech, false) then 'dealership_tech'
           else u.role
         end as kind
       from users u left join mechanic_profiles mp on mp.user_id = u.id
       where u.role <> 'admin'
     ) s group by kind`,
  ) : [];
  const started = await sql<{ value: string }>("select value from site_stats_meta where key = 'tracking_started_at'");

  const n = (v: unknown) => Number(v ?? 0);
  const byArea = new Map(visitRows.map((r) => [String(r.area), r]));
  const areas = AREAS.map((a) => {
    const r = byArea.get(a.key) ?? {};
    return {
      key: a.key,
      label: a.label,
      visits: { today: n(r.today), d7: n(r.d7), d30: n(r.d30), all: n(r.all) },
      uniques: { today: n(r.u_today), d7: n(r.u7), d30: n(r.u30), all: n(r.u_all) },
    };
  });
  // Any area keys no longer listed still show under Other.
  for (const r of visitRows) {
    if (AREAS.some((a) => a.key === r.area)) continue;
    const other = areas.find((a) => a.key === "other")!;
    other.visits.today += n(r.today); other.visits.d7 += n(r.d7); other.visits.d30 += n(r.d30); other.visits.all += n(r.all);
    other.uniques.today += n(r.u_today); other.uniques.d7 += n(r.u7); other.uniques.d30 += n(r.u30); other.uniques.all += n(r.u_all);
  }

  const byKind = new Map(signupRows.map((r) => [String(r.kind), r]));
  const signups = SIGNUP_TYPES.map((t) => {
    const r = byKind.get(t.key) ?? {};
    return { key: t.key, label: t.label, counts: { today: n(r.today), d7: n(r.d7), d30: n(r.d30), all: n(r.all) } };
  });
  const known = new Set<string>(SIGNUP_TYPES.map((t) => t.key));
  const extra: Counts = { today: 0, d7: 0, d30: 0, all: 0 };
  for (const r of signupRows) {
    if (known.has(String(r.kind))) continue;
    extra.today += n(r.today); extra.d7 += n(r.d7); extra.d30 += n(r.d30); extra.all += n(r.all);
  }
  if (extra.all > 0) signups.push({ key: "other" as never, label: "Other" as never, counts: extra });
  const signupTotals: Counts = { today: 0, d7: 0, d30: 0, all: 0 };
  for (const s of signups) {
    signupTotals.today += s.counts.today; signupTotals.d7 += s.counts.d7; signupTotals.d30 += s.counts.d30; signupTotals.all += s.counts.all;
  }

  const t = totalsRows[0] ?? {};
  const totals: VisitCounts = {
    today: n(t.today), d7: n(t.d7), d30: n(t.d30), all: n(t.all),
    uToday: n(t.u_today), u7: n(t.u7), u30: n(t.u30), uAll: n(t.u_all),
  };

  const response = Response.json({
    trackingStartedAt: started[0]?.value ?? null,
    timezone: TZ,
    totals,
    areas,
    ...(isOwner ? { signups, signupTotals } : {}),
  });
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
