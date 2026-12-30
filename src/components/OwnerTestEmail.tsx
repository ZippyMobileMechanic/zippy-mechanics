"use client";

import { useState } from "react";
import { api } from "@/lib/client";

export function OwnerTestEmail() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function send() {
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const result = await api<{ message: string }>("/api/admin/test-email", { method: "POST" });
      setMessage(result.message);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not send the test email.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="stack" style={{ marginTop: 18 }}>
      <h2>Email check</h2>
      <p className="muted">Send a test email to zippymechanicsupport@gmail.com.</p>
      <div>
        <button className="btn ghost" type="button" disabled={busy} onClick={() => void send()}>
          {busy ? "Sending…" : "Send test email"}
        </button>
      </div>
      {message ? <p role="status">{message}</p> : null}
      {error ? <div className="error" role="alert">{error}</div> : null}
    </section>
  );
}
