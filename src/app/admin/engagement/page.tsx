import type { Metadata } from "next";
import { cookies } from "next/headers";
import { loadEngagementStats, markInternalVisitor, type EngagementCounts, type RangeKey } from "@/lib/engagement";
import { isDeskResponse, requireDesk } from "@/lib/staff";
import { VISITOR_COOKIE, validVisitorId } from "@/lib/visits";
import s from "./engagement.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "AI help & app download stats | Zippy",
  robots: { index: false, follow: false },
};

const RANGES: { key: RangeKey; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "d7", label: "7 days" },
  { key: "d30", label: "30 days" },
  { key: "all", label: "All time" },
];

function dateTime(value: string | null): string {
  if (!value) return "the start of tracking";
  return new Date(value).toLocaleString("en-US", {
    timeZone: "America/Chicago", month: "short", day: "numeric", year: "numeric",
    hour: "numeric", minute: "2-digit",
  }) + " CT";
}

function dayLabel(day: string): string {
  return new Date(day + "T12:00:00Z").toLocaleDateString("en-US", {
    timeZone: "UTC", month: "short", day: "numeric",
  });
}

function Row({ label, counts, uniqueOnly = false }: { label: string; counts: EngagementCounts; uniqueOnly?: boolean }) {
  return (
    <tr>
      <th scope="row">{label}</th>
      {RANGES.map(({ key }) => (
        <td key={key}>
          {(uniqueOnly ? counts.unique[key] : counts.total[key]).toLocaleString("en-US")}
        </td>
      ))}
    </tr>
  );
}

function Table({ children }: { children: React.ReactNode }) {
  return (
    <table className={s.table}>
      <thead>
        <tr>
          <th scope="col"><span className={s.sr}>Metric</span></th>
          {RANGES.map((r) => <th scope="col" key={r.key}>{r.label}</th>)}
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  );
}

export default async function EngagementPage() {
  const desk = await requireDesk("stats");
  if (isDeskResponse(desk) || desk.deskRole !== "owner" || desk.user.role !== "admin") {
    const signedOut = isDeskResponse(desk) && desk.status === 401;
    return (
      <main className={s.page}>
        <div className={s.inner}>
          <h1>{signedOut ? "Sign in to continue" : "Owner access only"}</h1>
          <p>{signedOut ? "This page is only available to the site owner." : "You do not have access to this page."}</p>
          <a className={s.button} href={signedOut ? "/login" : "/"}>{signedOut ? "Sign in" : "Go to home page"}</a>
        </div>
      </main>
    );
  }

  const jar = await cookies();
  const visitor = jar.get(VISITOR_COOKIE)?.value;
  if (validVisitorId(visitor)) {
    try {
      await markInternalVisitor(visitor);
    } catch {
      console.warn("internal browser marking skipped");
    }
  }

  const stats = await loadEngagementStats();
  const m = stats.metrics;
  const max = Math.max(1, ...stats.daily.map((d) => Math.max(d.chat, d.scanner)));

  return (
    <main className={s.page}>
      <div className={s.inner}>
        <nav className={s.nav}>
          <a href="/admin">← Owner desk</a>
          <a className={s.button} href="/admin/engagement">Refresh</a>
        </nav>
        <h1>AI help &amp; app downloads</h1>
        <p className={s.note}>
          Owner only. Counting started {dateTime(stats.startedAt)}. Earlier AI usage, download clicks and install choices were not recorded.
          Bots and identified owner or staff activity are excluded.
        </p>

        <section className={s.card}>
          <h2>Ask Zippy AI chat</h2>
          <Table>
            <Row label="Questions" counts={m.chat} />
            <Row label="Unique people" counts={m.chat} uniqueOnly />
          </Table>
        </section>

        <section className={s.card}>
          <h2>AI scan-my-car</h2>
          <Table>
            <Row label="All AI uses" counts={m.scanner} />
            <Row label="Unique people" counts={m.scanner} uniqueOnly />
            <Row label="Questions" counts={m.scanner_ask} />
            <Row label="Code explanations" counts={m.scanner_explain} />
          </Table>
        </section>

        <section className={s.card}>
          <h2>Daily AI use · last 14 days</h2>
          <div className={s.daily}>
            {stats.daily.slice().reverse().map((d) => (
              <div className={s.day} key={d.day}>
                <span>{dayLabel(d.day)}</span>
                <div className={s.bars} aria-hidden="true">
                  <span className={s.chatBar} style={{ width: (d.chat / max) * 100 + "%" }} />
                  <span className={s.scanBar} style={{ width: (d.scanner / max) * 100 + "%" }} />
                </div>
                <span className={s.dayNumbers}>{d.chat} chat · {d.scanner} scan</span>
              </div>
            ))}
          </div>
        </section>

        <section className={s.card}>
          <h2>Download App</h2>
          <Table>
            <Row label="All clicks" counts={m.download} />
            <Row label="Unique visitors" counts={m.download} uniqueOnly />
            <Row label="Download App" counts={m.download_click} />
            <Row label="Get the app" counts={m.get_app_click} />
          </Table>
          <p className={s.note}>Clicks include the floating Download App button and Get the app links. Closing the download panel is not counted.</p>
        </section>

        <section className={s.card}>
          <h2>App installation</h2>
          <Table>
            <Row label="Prompt accepted" counts={m.install_accepted} />
            <Row label="Prompt dismissed" counts={m.install_dismissed} />
            <Row label="iPhone instructions" counts={m.ios_instructions} />
            <Row label="Unique iPhone viewers" counts={m.ios_instructions} uniqueOnly />
          </Table>
          <p className={s.note}>
            iPhone instructions include earlier page views going back to {dateTime(stats.iosStartedAt)}.
            Some earlier views may be missing because repeat visits within a minute were combined.
          </p>
        </section>

        <details className={s.card}>
          <summary>Earlier page visits</summary>
          <p className={s.note}>
            Before counting started, there were {stats.earlierPages.download.toLocaleString("en-US")} recorded views of the download and Android pages
            and {stats.earlierPages.scanner.toLocaleString("en-US")} views of the scanner page, from {dateTime(stats.earlierPages.since)}.
            These are page views only and are not included in download clicks or AI usage above.
          </p>
        </details>

        <p className={s.note}>
          Today starts at midnight Central Time. The 7-day and 30-day columns cover the last 7 and 30 days.
          Unique AI users are counted by signed-in account or browser; download visitors are counted by browser.
          Only counts are stored here, never the content of AI questions.
        </p>
      </div>
    </main>
  );
}
