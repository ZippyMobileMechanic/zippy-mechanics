"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, when } from "@/lib/client";

export type RewardsData = {
  balance: number;
  rewards: { kind: string; label: string; points: number; serviceType: string; canRedeem: boolean; pointsNeeded: number }[];
  history: { id: string; job_id: string | null; kind: string; points: number; note: string; created_at: string }[];
  disclaimer: string;
  mechanicNote: string;
};

const fmt = (n: number) => n.toLocaleString("en-US");

function historyLabel(entry: RewardsData["history"][number]): string {
  if (entry.kind === "earn") return "Points earned on a completed visit";
  if (entry.kind === "reverse_earn") return "Points removed (visit cancelled or refunded)";
  if (entry.kind === "refund_redeem") return "Points returned (reward visit cancelled)";
  return entry.note || "Reward redeemed";
}

export function ZippyRewards() {
  const [data, setData] = useState<RewardsData | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  useEffect(() => {
    let stop = false;
    const load = () =>
      api<RewardsData>("/api/rewards")
        .then((d) => {
          if (!stop) setData(d);
        })
        .catch(() => undefined);
    void load();
    const timer = setInterval(() => void load(), 8000);
    return () => {
      stop = true;
      clearInterval(timer);
    };
  }, []);

  if (!data) return null;

  return (
    <section className="card stack" id="zippy-rewards" style={{ marginTop: 16, border: "1px solid var(--gold, #d4af37)" }}>
      <div className="spread">
        <h2 style={{ margin: 0 }}>Zippy Rewards</h2>
        <span className="pill gold-badge" id="rewards-balance">{fmt(data.balance)} points</span>
      </div>
      <p className="muted" style={{ margin: 0 }}>Earn 1,000 points for every $100 spent. Points are added when your paid visit is completed.</p>
      {data.rewards.map((reward) => {
        const pct = Math.min(100, Math.round((data.balance / reward.points) * 100));
        return (
          <div className="stack" key={reward.kind} id={`reward-${reward.kind}`} style={{ gap: 6 }}>
            <div className="spread">
              <strong>{reward.label}</strong>
              <span className="muted">{fmt(Math.min(data.balance, reward.points))} / {fmt(reward.points)}</span>
            </div>
            <div
              role="progressbar"
              aria-label={`Progress toward ${reward.label}`}
              aria-valuemin={0}
              aria-valuemax={reward.points}
              aria-valuenow={Math.min(data.balance, reward.points)}
              style={{ height: 10, borderRadius: 6, background: "rgba(212, 175, 55, 0.18)", overflow: "hidden" }}
            >
              <div style={{ width: `${pct}%`, height: "100%", background: "linear-gradient(90deg, #b8860b, #f7d774, #d4af37)" }} />
            </div>
            {reward.canRedeem ? (
              <Link className="btn primary block" href={`/customer/book?reward=${reward.kind}`} id={`redeem-${reward.kind}`}>
                Redeem {fmt(reward.points)} points
              </Link>
            ) : (
              <button className="btn secondary block" disabled id={`redeem-${reward.kind}`}>
                Redeem · {fmt(reward.pointsNeeded)} more points needed
              </button>
            )}
          </div>
        );
      })}
      <p className="muted" style={{ margin: 0, fontSize: 13 }}>{data.mechanicNote}</p>
      <button type="button" className="btn ghost" onClick={() => setShowHistory((v) => !v)} id="rewards-history-toggle">
        {showHistory ? "Hide points history" : `Points history (${data.history.length})`}
      </button>
      {showHistory ? (
        <div className="stack" id="rewards-history" style={{ gap: 6 }}>
          {data.history.length === 0 ? <div className="muted">No points yet. Book a visit to start earning.</div> : null}
          {data.history.map((entry) => (
            <div className="spread" key={entry.id}>
              <span>
                {historyLabel(entry)}
                <span className="muted"> · {when(entry.created_at)}</span>
              </span>
              <strong style={{ color: entry.points < 0 ? undefined : "var(--gold, #d4af37)" }}>
                {entry.points > 0 ? "+" : ""}{fmt(entry.points)}
              </strong>
            </div>
          ))}
        </div>
      ) : null}
      <p className="muted" style={{ margin: 0, fontSize: 12 }}>{data.disclaimer}</p>
    </section>
  );
}
