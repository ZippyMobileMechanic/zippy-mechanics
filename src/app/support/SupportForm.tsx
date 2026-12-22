"use client";

import { useState } from "react";
import { SUPPORT_CONFIRMATION, SUPPORT_TOPICS } from "@/lib/support-copy";

export function SupportForm({ initialSent = false }: { initialSent?: boolean }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [topic, setTopic] = useState("");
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
      const res = await fetch("/api/support", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, email, phone, topic, message, website }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) throw new Error(data.error || "Could not send your ticket. Please try again.");
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send your ticket. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div className="card stack support-done" role="status" id="support-confirmation">
        <h2>{SUPPORT_CONFIRMATION}</h2>
        <p className="muted">Your support ticket was received.</p>
        <button
          type="button"
          className="btn secondary"
          onClick={() => {
            setName(""); setEmail(""); setPhone(""); setTopic(""); setMessage(""); setSent(false);
          }}
        >
          Send another ticket
        </button>
      </div>
    );
  }

  return (
    <form className="card stack support-form" method="post" action="/api/support" onSubmit={(e) => void submit(e)}>
      <label>Name
        <input name="name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={80} required />
      </label>
      <label>Email
        <input name="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" maxLength={160} required />
      </label>
      <label>Phone (optional)
        <input name="phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" maxLength={30} />
      </label>
      <label>Topic
        <select name="topic" value={topic} onChange={(e) => setTopic(e.target.value)} required>
          <option value="">Choose a topic</option>
          {SUPPORT_TOPICS.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </label>
      <label>Message
        <textarea name="message" value={message} onChange={(e) => setMessage(e.target.value)} rows={6} maxLength={4000} required />
      </label>
      <div className="hp-field" aria-hidden="true">
        <label>Website<input name="website" value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" /></label>
      </div>
      {error ? <div className="error">{error}</div> : null}
      <button className="btn primary block" type="submit" disabled={busy}>{busy ? "Sending…" : "Send support ticket"}</button>
    </form>
  );
}
