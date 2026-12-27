"use client";

import { useState } from "react";

export function AdvertiseForm({ initialSent = false }: { initialSent?: boolean }) {
  const [company, setCompany] = useState("");
  const [contactName, setContactName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState(""); // honeypot
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(initialSent);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/advertise", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ company, contactName, email, phone, message, website }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) throw new Error(data.error || "Could not send your inquiry. Please try again.");
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send your inquiry. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div className="card stack support-done" role="status" id="advertise-confirmation">
        <h2>Thanks! Your advertising inquiry was received.</h2>
        <p className="muted">We&apos;ll get back to you by email with rates and options.</p>
        <button
          type="button"
          className="btn secondary"
          onClick={() => {
            setCompany(""); setContactName(""); setEmail(""); setPhone(""); setMessage(""); setSent(false);
          }}
        >
          Send another inquiry
        </button>
      </div>
    );
  }

  return (
    <form className="card stack support-form" method="post" action="/api/advertise" onSubmit={(e) => void submit(e)}>
      <label>Company
        <input name="company" value={company} onChange={(e) => setCompany(e.target.value)} autoComplete="organization" maxLength={120} required />
      </label>
      <label>Contact name
        <input name="contactName" value={contactName} onChange={(e) => setContactName(e.target.value)} autoComplete="name" maxLength={80} required />
      </label>
      <label>Email
        <input name="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" maxLength={160} required />
      </label>
      <label>Phone (optional)
        <input name="phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" maxLength={30} />
      </label>
      <label>Message
        <textarea name="message" value={message} onChange={(e) => setMessage(e.target.value)} rows={6} maxLength={4000} required placeholder="Tell us which ad option you're interested in." />
      </label>
      <div className="hp-field" aria-hidden="true">
        <label>Website<input name="website" value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" /></label>
      </div>
      {error ? <div className="error">{error}</div> : null}
      <button className="btn primary block" type="submit" disabled={busy}>{busy ? "Sending…" : "Send inquiry"}</button>
    </form>
  );
}
