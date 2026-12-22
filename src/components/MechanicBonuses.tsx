"use client";

import { useEffect, useState } from "react";
import { api, money, when } from "@/lib/client";
import { BONUS_TERMS_COPY, federalHolidays, formatHolidayDate } from "@/lib/bonus-copy";

type Summary = {
  lifetimeCompleted: number;
  signOnJobsRequired: number;
  signOnBonusCents: number;
  signOn: { status: "owed" | "paid"; earnedAt: string; paidAt: string | null; amountCents: number } | null;
  holiday: {
    bonusCents: number;
    lifetimeRequired: number;
    recentCompleted: number;
    recentRequired: number;
    activityDays: number;
    eligibleNow: boolean;
    next: { date: string; name: string; beforeLaunch: boolean };
  };
  launchDate: string;
  owedCents: number;
  paidCents: number;
  history: {
    id: string;
    type: "sign_on" | "holiday";
    label: string;
    holidayDate: string | null;
    amountCents: number;
    status: "owed" | "paid";
    earnedAt: string;
    paidAt: string | null;
  }[];
};

function useBonusSummary() {
  const [data, setData] = useState<Summary | null>(null);
  useEffect(() => {
    let stop = false;
    async function load() {
      try {
        const next = await api<Summary>("/api/mechanic/bonuses");
        if (!stop) setData(next);
      } catch {
        // Keep the last summary if a refresh fails.
      }
    }
    void load();
    const timer = setInterval(() => void load(), 15000);
    return () => {
      stop = true;
      clearInterval(timer);
    };
  }, []);
  return data;
}

/** Prominent gold "$1,000 Sign-On Bonus" progress bar at the top of the mechanic dashboard. */
export function SignOnBonusBar() {
  const data = useBonusSummary();
  if (!data) return null;
  const goal = data.signOnJobsRequired;
  const done = Math.min(data.lifetimeCompleted, goal);
  const pct = Math.round((done / goal) * 100);
  const earned = Boolean(data.signOn) || data.lifetimeCompleted >= goal;
  const paid = data.signOn?.status === "paid";
  const remaining = Math.max(0, goal - data.lifetimeCompleted);
  return (
    <section className="card stack sign-on-bonus-bar" id="sign-on-bonus" style={{ marginTop: 12, borderColor: "rgba(212, 175, 55, 0.7)" }}>
      <div className="spread">
        <strong style={{ fontSize: "1.15rem", color: "#f5d76e" }}>🏆 $1,000 Sign-On Bonus</strong>
        <span className={"pill " + (earned ? "mint" : "")}>{paid ? "Paid" : earned ? "Earned" : done + " / " + goal}</span>
      </div>
      <div className="test-progress" role="progressbar" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={done} aria-label="$1,000 Sign-On Bonus progress" style={{ height: 18 }}>
        <div style={{ width: (earned ? 100 : pct) + "%" }} />
      </div>
      <div className="spread">
        <strong>{data.lifetimeCompleted} of {goal} completed work orders</strong>
        <span>{earned ? "" : remaining + " to go"}</span>
      </div>
      {earned ? (
        <div style={{ fontSize: "1.1rem" }}>
          <strong style={{ color: "#f5d76e" }}>
            {paid ? "Paid" : "Earned! $1,000 bonus owed"}
          </strong>
          {paid && data.signOn?.paidAt ? <span className="muted"> · paid {when(data.signOn.paidAt)}</span> : null}
          {!paid ? <div className="muted">Zippy owes you your $1,000 sign-on bonus. It shows as paid here once the owner marks it paid.</div> : null}
        </div>
      ) : (
        <div className="muted">{remaining} more completed work order{remaining === 1 ? "" : "s"} to earn your $1,000 sign-on bonus.</div>
      )}
    </section>
  );
}

/** Mechanic dashboard card: sign-on bonus status, holiday bonus eligibility, next holiday, bonus history. */
export function MechanicBonuses() {
  const data = useBonusSummary();
  if (!data) return null;
  const goal = data.signOnJobsRequired;
  const h = data.holiday;
  const lifetimeOk = data.lifetimeCompleted >= h.lifetimeRequired;
  const recentOk = h.recentCompleted >= h.recentRequired;
  const year = Number(h.next.date.slice(0, 4));

  return (
    <section className="card stack" id="mechanic-bonuses" style={{ marginTop: 12 }}>
      <div className="spread">
        <strong>🎁 Zippy mechanic bonuses</strong>
        {data.owedCents > 0 ? <span className="pill">Bonus owed {money(data.owedCents)}</span> : null}
      </div>

      <div className="muted">
        Sign-on bonus: {data.signOn
          ? data.signOn.status === "paid"
            ? "Paid" + (data.signOn.paidAt ? " " + when(data.signOn.paidAt) : "") + "."
            : "Earned " + when(data.signOn.earnedAt) + ". " + money(data.signOn.amountCents) + " owed to you by Zippy."
          : Math.min(data.lifetimeCompleted, goal) + " of " + goal + " completed work orders. See the progress bar at the top of this page."}
      </div>

      <div style={{ borderTop: "1px solid rgba(212, 175, 55, 0.3)", paddingTop: 8 }}>
        <div style={{ marginBottom: 6 }}><span className="pill mint no-work-badge"><strong>No work required on holidays</strong></span></div>
        <div className="spread">
          <span>$100 holiday bonus</span>
          <span className={"pill " + (h.eligibleNow ? "mint" : "")}>{h.eligibleNow ? "On track to qualify" : "Not eligible yet"}</span>
        </div>
        <div className="spread"><span className="muted">Lifetime completed jobs</span><span>{data.lifetimeCompleted} / {h.lifetimeRequired}{lifetimeOk ? " ✓" : ""}</span></div>
        <div className="spread"><span className="muted">Completed jobs in the last {h.activityDays} days</span><span>{h.recentCompleted} / {h.recentRequired} needed{recentOk ? " ✓" : ""}</span></div>
        <div className="spread"><span className="muted">Next federal holiday</span><strong>{h.next.name} · {formatHolidayDate(h.next.date)}</strong></div>
        <div className="muted">
          Eligibility is checked on each holiday: 100+ lifetime completed jobs and 5+ completed repair jobs in the 30 days before it. Only jobs completed before the holiday count, so declining or not taking jobs on a holiday never counts against you.
        </div>
        <details style={{ marginTop: 6 }}>
          <summary>See the 11 federal holidays ({year})</summary>
          <ul style={{ margin: "6px 0", paddingLeft: 18 }}>
            {federalHolidays(year).map((item) => (
              <li key={item.date}>{item.name} — {formatHolidayDate(item.date)}</li>
            ))}
          </ul>
        </details>
      </div>

      <div style={{ borderTop: "1px solid rgba(212, 175, 55, 0.3)", paddingTop: 8 }}>
        <div className="spread"><span>Bonus history</span><span className="muted">Paid {money(data.paidCents)}</span></div>
        {data.history.length === 0 ? <div className="muted">No bonuses earned yet.</div> : null}
        {data.history.map((b) => (
          <div className="spread" key={b.id}>
            <span>{b.label}{b.holidayDate ? " · " + formatHolidayDate(b.holidayDate) : ""}</span>
            <span><strong>{money(b.amountCents)}</strong> · {b.status === "paid" ? "Paid" + (b.paidAt ? " " + when(b.paidAt) : "") : "Owed"}</span>
          </div>
        ))}
      </div>
      <div className="muted">{BONUS_TERMS_COPY}</div>
    </section>
  );
}
