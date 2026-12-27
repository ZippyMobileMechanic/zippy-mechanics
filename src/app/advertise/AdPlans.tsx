"use client";

import Link from "next/link";
import { useState } from "react";
import { AD_PLANS, adPriceCents, type AdBilling } from "@/lib/ad-plans";

function dollars(cents: number): string {
  return "$" + (cents / 100).toLocaleString("en-US");
}

/** Plan cards with a monthly/yearly toggle. Each plan links to checkout. */
export function AdPlans() {
  const [billing, setBilling] = useState<AdBilling>("monthly");
  const yearly = billing === "yearly";
  return (
    <section className="stack" style={{ marginTop: 18 }} id="ad-plans">
      <h2>Advertising plans</h2>
      <div className="ad-billing-toggle" role="group" aria-label="Billing period">
        <button type="button" className={"ad-billing-option" + (!yearly ? " active" : "")} aria-pressed={!yearly} onClick={() => setBilling("monthly")}>Monthly</button>
        <button type="button" className={"ad-billing-option" + (yearly ? " active" : "")} aria-pressed={yearly} onClick={() => setBilling("yearly")}>
          Yearly <span className="ad-save">Save 25%</span>
        </button>
      </div>
      {yearly ? <p className="ad-save-note" id="ad-save-note">Save 25% when you pay per year.</p> : null}
      <div className="ad-plan-grid">
        {AD_PLANS.map((p) => {
          const price = adPriceCents(p.id, billing);
          return (
            <div className="card stack ad-plan" key={p.id} data-plan={p.id}>
              <strong>{p.label}</strong>
              <div className="ad-plan-price">
                {dollars(price)} <span className="muted">{yearly ? "per year" : "per month"}</span>
              </div>
              {yearly ? <div className="muted ad-plan-was"><s>{dollars(p.monthlyCents * 12)}</s> per year · Save 25%</div> : null}
              <Link className="btn primary block" href={"/advertise/checkout?plan=" + p.id + "&billing=" + billing}>
                Check out
              </Link>
            </div>
          );
        })}
      </div>
      <p className="muted" style={{ margin: 0 }}>Pay by scanning the Scan to pay QR code at checkout. After checkout you upload your company logo and website.</p>
    </section>
  );
}
