
import { cookies, headers } from "next/headers";
import { SESSION_COOKIE } from "./auth";
import { sql } from "./db";
import { hashToken } from "./password";
import { VISITOR_COOKIE, VISITOR_MAX_AGE, isBotUserAgent, validVisitorId } from "./visits";

export type EngagementEvent =
  | "chat" | "scanner_ask" | "scanner_explain"
  | "download_click" | "get_app_click"
  | "install_accepted" | "install_dismissed" | "ios_instructions";

export const CLIENT_ENGAGEMENT_EVENTS: readonly string[] = [
  "download_click", "get_app_click", "install_accepted", "install_dismissed", "ios_instructions",
];

type VisitorIdentity = { id: string; internal: boolean; role: string };

export async function engagementIdentity(token: string | undefined): Promise<VisitorIdentity | null> {
  if (!token) return null;
  return (await sql<VisitorIdentity>(
    "select u.id, u.role, (u.role in ('admin', 'staff') or exists (select 1 from staff_members sm where sm.user_id = u.id)) as internal from sessions s join users u on u.id = s.user_id where s.token_hash = $1 and s.expires_at > now()",
    [hashToken(token)],
  ))[0] ?? null;
}

export async function markInternalVisitor(visitor: string): Promise<void> {
  await sql("insert into engagement_internal_visitors (visitor_id) values ($1) on conflict (visitor_id) do nothing", [visitor]);
}

/** Record a count only. Tracking failures must never interrupt chat, scanning or installation. */
export async function recordEngagement(event: EngagementEvent): Promise<void> {
  try {
    const h = await headers();
    if (isBotUserAgent(h.get("user-agent"))) return;
    if ((h.get("purpose") ?? h.get("sec-purpose") ?? "").includes("prefetch")) return;
    const jar = await cookies();
    const identity = await engagementIdentity(jar.get(SESSION_COOKIE)?.value);
    let visitor = jar.get(VISITOR_COOKIE)?.value;
    if (!validVisitorId(visitor)) {
      visitor = crypto.randomUUID();
      jar.set(VISITOR_COOKIE, visitor, {
        httpOnly: true,
        sameSite: "lax",
        secure: (h.get("x-forwarded-proto") ?? "") === "https",
        path: "/",
        maxAge: VISITOR_MAX_AGE,
      });
    }
    if (identity?.internal) {
      await markInternalVisitor(visitor);
      return;
    }
    await sql(
      [
        "insert into engagement_events (event, visitor_id, user_id)",
        "select $1::text, $2::text, $3::uuid",
        "where not exists (select 1 from engagement_internal_visitors where visitor_id = $2::text)",
        "and not ($1::text = 'ios_instructions' and exists (",
        "select 1 from engagement_events where event = 'ios_instructions' and visitor_id = $2::text",
        "and created_at > now() - interval '3 seconds'))",
      ].join(" "),
      [event, visitor, identity?.id ?? null],
    );
  } catch {
    console.warn("engagement tracking skipped");
  }
}

export type RangeKey = "today" | "d7" | "d30" | "all";
export type EngagementCounts = {
  total: Record<RangeKey, number>;
  unique: Record<RangeKey, number>;
};
export type EngagementStats = {
  startedAt: string | null;
  iosStartedAt: string | null;
  metrics: Record<string, EngagementCounts>;
  daily: { day: string; chat: number; scanner: number }[];
  earlierPages: { download: number; scanner: number; since: string | null };
};

const GROUPS: Record<string, { events: string[]; identity: "person" | "visitor" }> = {
  chat: { events: ["chat"], identity: "person" },
  scanner: { events: ["scanner_ask", "scanner_explain"], identity: "person" },
  scanner_ask: { events: ["scanner_ask"], identity: "person" },
  scanner_explain: { events: ["scanner_explain"], identity: "person" },
  download: { events: ["download_click", "get_app_click"], identity: "visitor" },
  download_click: { events: ["download_click"], identity: "visitor" },
  get_app_click: { events: ["get_app_click"], identity: "visitor" },
  install_accepted: { events: ["install_accepted"], identity: "visitor" },
  install_dismissed: { events: ["install_dismissed"], identity: "visitor" },
  ios_instructions: { events: ["ios_instructions"], identity: "visitor" },
};

const VISIBLE = `
  with internal_users as (
    select id from users where role in ('admin', 'staff')
    union
    select user_id from staff_members
  ),
  hidden_visitors as (
    select visitor_id from engagement_internal_visitors
    union
    select e.visitor_id from engagement_events e join internal_users iu on iu.id = e.user_id
  ),
  linked as (
    select distinct on (e.visitor_id) e.visitor_id, e.user_id
    from engagement_events e
    where e.user_id is not null
    order by e.visitor_id, e.created_at desc, e.id desc
  ),
  visible as (
    select e.event, e.created_at,
      'v:' || e.visitor_id as visitor,
      case
        when coalesce(e.user_id, l.user_id) is not null then 'u:' || coalesce(e.user_id, l.user_id)::text
        else 'v:' || e.visitor_id
      end as person
    from engagement_events e
    left join linked l on l.visitor_id = e.visitor_id
    where not exists (select 1 from hidden_visitors hv where hv.visitor_id = e.visitor_id)
      and (e.user_id is null or not exists (select 1 from internal_users iu where iu.id = e.user_id))
  )
`;

function iso(value: unknown): string | null {
  if (!value) return null;
  const d = new Date(String(value));
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export async function loadEngagementStats(): Promise<EngagementStats> {
  const ranges: Record<RangeKey, string> = {
    today: "v.created_at >= ((now() at time zone 'America/Chicago')::date)::timestamp at time zone 'America/Chicago'",
    d7: "v.created_at >= now() - interval '7 days'",
    d30: "v.created_at >= now() - interval '30 days'",
    all: "true",
  };
  const parts = Object.entries(GROUPS).map(([key, group]) => {
    const list = group.events.map((e) => "'" + e + "'").join(", ");
    const counts = Object.entries(ranges).map(([range, condition]) =>
      "count(*) filter (where " + condition + ")::int as t_" + range + ", " +
      "count(distinct v." + group.identity + ") filter (where " + condition + ")::int as u_" + range,
    ).join(", ");
    return "select '" + key + "' as metric, " + counts + " from visible v where v.event in (" + list + ")";
  });

  const [rows, daily, meta, earlier] = await Promise.all([
    sql<Record<string, string | number>>(VISIBLE + parts.join(" union all ")),
    sql<{ day: string; chat: number; scanner: number }>(VISIBLE + `
      select to_char(d.day, 'YYYY-MM-DD') as day,
        count(v.event) filter (where v.event = 'chat')::int as chat,
        count(v.event) filter (where v.event in ('scanner_ask', 'scanner_explain'))::int as scanner
      from generate_series(
        (now() at time zone 'America/Chicago')::date - 13,
        (now() at time zone 'America/Chicago')::date,
        interval '1 day'
      ) as d(day)
      left join visible v
        on v.created_at >= ((now() at time zone 'America/Chicago')::date - 13)::timestamp at time zone 'America/Chicago'
       and (v.created_at at time zone 'America/Chicago')::date = d.day::date
      group by d.day
      order by d.day`),
    sql<{ key: string; value: string }>(
      "select key, value from site_stats_meta where key in ('engagement_tracking_started_at', 'tracking_started_at')",
    ),
    sql<{ download: number; scanner: number }>(`
      select
        count(*) filter (where split_part(split_part(p.path, '?', 1), '#', 1) in ('/download', '/download/', '/download/android', '/download/android/'))::int as download,
        count(*) filter (where split_part(split_part(p.path, '?', 1), '#', 1) in ('/scanner', '/scanner/'))::int as scanner
      from page_visits p
      where p.created_at < (select value::timestamptz from site_stats_meta where key = 'engagement_tracking_started_at')
        and not exists (select 1 from engagement_internal_visitors x where x.visitor_id = p.visitor_id)`),
  ]);

  const metrics: Record<string, EngagementCounts> = {};
  for (const row of rows) {
    const n = (k: string) => Number(row[k] ?? 0);
    metrics[String(row.metric)] = {
      total: { today: n("t_today"), d7: n("t_d7"), d30: n("t_d30"), all: n("t_all") },
      unique: { today: n("u_today"), d7: n("u_d7"), d30: n("u_d30"), all: n("u_all") },
    };
  }
  const values = new Map(meta.map((m) => [m.key, m.value]));
  return {
    startedAt: iso(values.get("engagement_tracking_started_at")),
    iosStartedAt: iso(values.get("tracking_started_at")),
    metrics,
    daily: daily.map((d) => ({ day: d.day, chat: Number(d.chat), scanner: Number(d.scanner) })),
    earlierPages: {
      download: Number(earlier[0]?.download ?? 0),
      scanner: Number(earlier[0]?.scanner ?? 0),
      since: iso(values.get("tracking_started_at")),
    },
  };
}
