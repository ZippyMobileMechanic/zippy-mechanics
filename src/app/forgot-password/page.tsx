"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { Brand } from "@/components/Brand";
import { api } from "@/lib/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await api<{ message: string }>("/api/auth/forgot-password", { method: "POST", body: JSON.stringify({ email }) });
      setMessage(result.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the reset link.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="shell">
      <Brand />
      <h1 style={{ marginTop: 22 }}>Forgot password?</h1>
      <p className="muted">Enter the email on your account and we will email you a link to choose a new password.</p>
      <form className="card stack" onSubmit={onSubmit}>
        <label>Email<input value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="email" required /></label>
        {error ? <div className="error">{error}</div> : null}
        {message ? <div className="notice" role="status">{message}</div> : null}
        <button className="btn primary block" disabled={busy}>{busy ? "Sending…" : "Email me a reset link"}</button>
      </form>
      <p className="footer-note"><Link href="/login">Back to log in</Link></p>
    </main>
  );
}
