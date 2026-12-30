"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";

type Counts = { today: number; d7: number; d30: number; all: number };

type Stats = {
  trackingStartedAt: string | null;
  totals: Counts & { uToday: number; u7: number; u30: number; uAll: number };
  areas: { key: string; label: string; visits: Counts; uniques: Counts }[];
  signups?: { key: string; label: string; counts: Counts }[];
  signupTotals?: Counts;
};

const RANGES: { key: keyof Counts; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "d7", label: "7 days" },
  { key: "d30", label: "30 days" },
  { key: "all", label: "All time" },
];

function startedText(value: string | null): string {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("en-US", { timeZone: "America/Chicago", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }) + " CT";
}

/** Site traffic stats. Sign-up stats are owner-only. */
export function OwnerStats({ isOwner = false }: { isOwner?: boolean }) {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setBusy(true);
    try {
      setStats(await api<Stats>("/api/admin/stats"));
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load stats.");
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const t = stats?.totals;
  const signupData = isOwner && stats?.signups && stats.signupTotals
    ? { signups: stats.signups, totals: stats.signupTotals }
    : null;
  const since = startedText(stats?.trackingStartedAt ?? null);

  return (
    <section className="stack owner-stats" id="site-stats" style={{ marginTop: 16 }}>
      <div className="spread">
        <h2>{isOwner ? <>Site traffic &amp; sign-ups</> : "Site traffic"}</h2>
        <button type="button" className="btn ghost" disabled={busy} onClick={() => void load()}>{busy ? "Loading…" : "Refresh"}</button>
      </div>
      <p className="muted">
        Page visits and unique visitors are counted from {since ? <strong>{since}</strong> : "when visit tracking started"} (today). Earlier visits were not recorded.
        {isOwner ? <>Sign-ups come from existing accounts, so they include earlier sign-ups. </> : null}Your own visits while logged in as owner are not counted.
      </p>
      {error ? <div className="error">{error}</div> : null}
      {!stats && !error ? <p className="muted">Loading stats…</p> : null}
      {stats && t ? (
        <>
          <div className="stats-cards">
            <div className="card stat-card"><span className="muted">Page visits</span><strong>{t.all.toLocaleString("en-US")}</strong><span className="muted">Today {t.today} · 7 days {t.d7} · 30 days {t.d30}</span></div>
            <div className="card stat-card"><span className="muted">Unique visitors</span><strong>{t.uAll.toLocaleString("en-US")}</strong><span className="muted">Today {t.uToday} · 7 days {t.u7} · 30 days {t.u30}</span></div>
            {signupData ? <div className="card stat-card"><span className="muted">Sign-ups</span><strong>{signupData.totals.all.toLocaleString("en-US")}</strong><span className="muted">Today {signupData.totals.today} · 7 days {signupData.totals.d7} · 30 days {signupData.totals.d30}</span></div> : null}
          </div>

          <div className="card stack">
            <strong>Visits by area</strong>
            <div className="muted">Each cell shows visits / unique visitors.</div>
            <div className="stats-scroll">
              <table className="stats-table">
                <thead>
                  <tr><th>Area</th>{RANGES.map((r) => <th key={r.key}>{r.label}</th>)}</tr>
                </thead>
                <tbody>
                  {stats.areas.map((a) => (
                    <tr key={a.key}>
                      <td>{a.label}</td>
                      {RANGES.map((r) => <td key={r.key}>{a.visits[r.key]} / {a.uniques[r.key]}</td>)}
                    </tr>
                  ))}
                  <tr className="stats-total">
                    <td>All areas</td>
                    {RANGES.map((r) => <td key={r.key}>{t[r.key]} / {r.key === "today" ? t.uToday : r.key === "d7" ? t.u7 : r.key === "d30" ? t.u30 : t.uAll}</td>)}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {signupData ? <>
          <div className="card stack">
            <strong>Sign-ups by type</strong>
            <div className="stats-scroll">
              <table className="stats-table">
                <thead>
                  <tr><th>Type</th>{RANGES.map((r) => <th key={r.key}>{r.label}</th>)}</tr>
                </thead>
                <tbody>
                  {signupData.signups.map((s) => (
                    <tr key={s.key}>
                      <td>{s.label}</td>
                      {RANGES.map((r) => <td key={r.key}>{s.counts[r.key]}</td>)}
                    </tr>
                  ))}
                  <tr className="stats-total">
                    <td>All sign-ups</td>
                    {RANGES.map((r) => <td key={r.key}>{signupData.totals[r.key]}</td>)}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
          </> : null}
        </>
      ) : null}
    </section>
  );
}
