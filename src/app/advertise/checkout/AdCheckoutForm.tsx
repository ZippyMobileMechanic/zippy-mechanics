"use client";

import { useState } from "react";
import { adPlanLabel, adPriceCents, type AdBilling, type AdPlan } from "@/lib/ad-plans";

function dollars(cents: number): string {
  return "$" + (cents / 100).toLocaleString("en-US");
}

export function AdCheckoutForm({ plan, initialBilling }: { plan: AdPlan; initialBilling: AdBilling }) {
  const [billing, setBilling] = useState<AdBilling>(initialBilling);
  const [company, setCompany] = useState("");
  const [contactName, setContactName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [website, setWebsite] = useState(""); // honeypot
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const yearly = billing === "yearly";
  const price = adPriceCents(plan, billing);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/advertise/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ plan, billing, company, contactName, email, phone, website }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; order?: { id: string } };
      if (!res.ok || !data.ok || !data.order) throw new Error(data.error || "Could not start checkout. Please try again.");
      window.location.href = "/advertise/order/" + data.order.id;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start checkout. Please try again.");
      setBusy(false);
    }
  }

  return (
    <form className="card stack support-form" id="ad-checkout-form" onSubmit={(e) => void submit(e)}>
      <div className="spread">
        <strong>{adPlanLabel(plan)} plan</strong>
        <span className="pill">{dollars(price)} {yearly ? "per year" : "per month"}</span>
      </div>
      <div className="ad-billing-toggle" role="group" aria-label="Billing period">
        <button type="button" className={"ad-billing-option" + (!yearly ? " active" : "")} aria-pressed={!yearly} onClick={() => setBilling("monthly")}>Monthly</button>
        <button type="button" className={"ad-billing-option" + (yearly ? " active" : "")} aria-pressed={yearly} onClick={() => setBilling("yearly")}>
          Yearly <span className="ad-save">Save 25%</span>
        </button>
      </div>
      <label>Company name
        <input name="company" value={company} onChange={(e) => setCompany(e.target.value)} autoComplete="organization" maxLength={120} required />
      </label>
      <label>Contact name
        <input name="contactName" value={contactName} onChange={(e) => setContactName(e.target.value)} autoComplete="name" maxLength={80} required />
      </label>
      <label>Email
        <input name="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" maxLength={160} required />
      </label>
      <label>Phone
        <input name="phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" maxLength={30} required />
      </label>
      <div className="hp-field" aria-hidden="true">
        <label>Website<input name="website" value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" /></label>
      </div>
      <div className="spread ad-total"><span>Amount due</span><strong>{dollars(price)}</strong></div>
      {error ? <div className="error">{error}</div> : null}
      <button className="btn primary block" type="submit" disabled={busy}>{busy ? "Starting checkout…" : "Continue to payment"}</button>
    </form>
  );
}
