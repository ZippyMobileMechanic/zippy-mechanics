"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { PLAN_DISCLAIMER } from "@/lib/plan-copy";

/**
 * Two customer plan choices, side by side on wide screens and stacked on phones.
 * monthlyHref / payPerRepairHref differ by page: logged-out visitors go through
 * customer signup with ?plan=..., logged-in customers go straight to the target.
 */
export function PlanChoices({
  monthlyHref,
  payPerRepairHref,
  monthlyActive = false,
  heading = "Choose how you pay",
  loggedInMonthlyHref,
  loggedInPayPerRepairHref,
}: {
  monthlyHref: string;
  payPerRepairHref: string;
  monthlyActive?: boolean;
  heading?: string;
  /** Used instead of the signup links when a customer is already logged in. */
  loggedInMonthlyHref?: string;
  loggedInPayPerRepairHref?: string;
}) {
  const [loggedInCustomer, setLoggedInCustomer] = useState(false);
  useEffect(() => {
    if (!loggedInMonthlyHref && !loggedInPayPerRepairHref) return;
    let stop = false;
    api<{ user: { role: string } | null }>("/api/me")
      .then((me) => {
        if (!stop && me.user?.role === "customer") setLoggedInCustomer(true);
      })
      .catch(() => undefined);
    return () => {
      stop = true;
    };
  }, [loggedInMonthlyHref, loggedInPayPerRepairHref]);
  const monthly = loggedInCustomer && loggedInMonthlyHref ? loggedInMonthlyHref : monthlyHref;
  const perRepair = loggedInCustomer && loggedInPayPerRepairHref ? loggedInPayPerRepairHref : payPerRepairHref;
  return (
    <div className="plan-choices" aria-label={heading}>
      <div className="plan-card best">
        <span className="plan-badge">Best value</span>
        <h3>Monthly Plan – $199/month</h3>
        <ul>
          <li>Covers up to $500 of labor per month</li>
          <li>You pay any labor above $500 that month</li>
          <li>Travel and parts are extra</li>
        </ul>
        <p className="muted plan-disclaimer" style={{ fontSize: 13, margin: "0 0 10px" }}>{PLAN_DISCLAIMER}</p>
        <Link className="btn primary block" href={monthly}>
          {monthlyActive ? "View my Monthly Plan" : "Choose Monthly Plan"}
        </Link>
      </div>
      <div className="plan-card">
        <h3>Pay Per Repair – no subscription</h3>
        <ul>
          <li>Pay only for each repair&apos;s quote</li>
          <li>Quote includes labor + parts + travel</li>
        </ul>
        <Link className="btn secondary block" href={perRepair}>Book a repair</Link>
      </div>
    </div>
  );
}
