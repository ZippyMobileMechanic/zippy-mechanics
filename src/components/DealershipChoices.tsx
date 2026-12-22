"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";

/**
 * Two dealership options: One-Time Service and Hire a Full-Time Mechanic.
 * Logged-out visitors go through dealership signup; logged-in dealerships go straight to the flow.
 */
export function DealershipChoices({
  oneTimeHref = "/signup?role=dealership&option=one-time",
  hireHref = "/signup?role=dealership&option=hire",
  loggedInOneTimeHref = "/dealership/request",
  loggedInHireHref = "/dealership/hire",
  checkLogin = true,
}: {
  oneTimeHref?: string;
  hireHref?: string;
  loggedInOneTimeHref?: string;
  loggedInHireHref?: string;
  checkLogin?: boolean;
}) {
  const [loggedIn, setLoggedIn] = useState(!checkLogin);
  useEffect(() => {
    if (!checkLogin) return;
    let stop = false;
    api<{ user: { role: string } | null }>("/api/me")
      .then((me) => {
        if (!stop && me.user?.role === "dealership") setLoggedIn(true);
      })
      .catch(() => undefined);
    return () => {
      stop = true;
    };
  }, [checkLogin]);
  const oneTime = loggedIn ? loggedInOneTimeHref : oneTimeHref;
  const hire = loggedIn ? loggedInHireHref : hireHref;
  return (
    <div className="plan-choices" aria-label="Dealership options">
      <div className="plan-card">
        <h3>One-Time Service</h3>
        <ul>
          <li>Book a mobile mechanic for a single vehicle or several vehicles in one request</li>
          <li>Priced per vehicle from the mechanic&apos;s quote</li>
        </ul>
        <Link className="btn primary block" href={oneTime}>Book One-Time Service</Link>
      </div>
      <div className="plan-card best">
        <span className="plan-badge">Staffing</span>
        <h3>Hire a Full-Time Mechanic</h3>
        <ul>
          <li>$1,000 per month Zippy service fee</li>
          <li>Technician wage of at least $50 per hour for each technician</li>
          <li>Minimum 2 technicians for hire</li>
          <li>Tell us your schedule, start date, and skills needed</li>
        </ul>
        <Link className="btn secondary block" href={hire}>Request a full-time hire</Link>
      </div>
    </div>
  );
}
