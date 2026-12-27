"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";

/**
 * Customer pricing: pay per repair. Logged-out visitors go to customer signup,
 * logged-in customers go straight to booking.
 */
export function PayPerRepair({
  signupHref,
  loggedInHref,
}: {
  signupHref: string;
  /** Used instead of the signup link when a customer is already logged in. */
  loggedInHref?: string;
}) {
  const [loggedInCustomer, setLoggedInCustomer] = useState(false);
  useEffect(() => {
    if (!loggedInHref) return;
    let stop = false;
    api<{ user: { role: string } | null }>("/api/me")
      .then((me) => {
        if (!stop && me.user?.role === "customer") setLoggedInCustomer(true);
      })
      .catch(() => undefined);
    return () => {
      stop = true;
    };
  }, [loggedInHref]);
  const href = loggedInCustomer && loggedInHref ? loggedInHref : signupHref;
  return (
    <div className="plan-choices" aria-label="Pay per repair" style={{ gridTemplateColumns: "1fr" }}>
      <div className="plan-card">
        <h3>Pay Per Repair</h3>
        <ul>
          <li>Pay only for each repair&apos;s quote</li>
          <li>Quote includes labor + parts + travel</li>
        </ul>
        <Link className="btn primary block" href={href}>Book a repair</Link>
      </div>
    </div>
  );
}
