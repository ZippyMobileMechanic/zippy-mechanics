"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { Brand } from "@/components/Brand";
import { api } from "@/lib/client";

export default function ResetPasswordPage() {
  const [token, setToken] = useState("");
  const [checking, setChecking] = useState(true);
  const [valid, setValid] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [done, setDone] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const value = new URLSearchParams(window.location.search).get("token") ?? "";
    setToken(value);
    if (!value) {
      setChecking(false);
      return;
    }
    api<{ valid: boolean }>("/api/auth/reset-password?token=" + encodeURIComponent(value))
      .then((result) => setValid(result.valid))
      .catch(() => setValid(false))
      .finally(() => setChecking(false));
  }, []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (password !== confirm) {
      setError("The two passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const result = await api<{ message: string }>("/api/auth/reset-password", { method: "POST", body: JSON.stringify({ token, password }) });
      setDone(result.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not change the password.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="shell">
      <Brand />
      <h1 style={{ marginTop: 22 }}>Choose a new password</h1>
      {checking ? <p className="muted">Checking your reset link…</p> : null}
      {!checking && done ? (
        <div className="card stack">
          <div className="notice" role="status">{done}</div>
          <Link className="btn primary block" href="/login">Log in</Link>
        </div>
      ) : null}
      {!checking && !done && !valid ? (
        <div className="card stack">
          <div className="error">This reset link is invalid or has expired.</div>
          <Link className="btn primary block" href="/forgot-password">Request a new reset link</Link>
        </div>
      ) : null}
      {!checking && !done && valid ? (
        <form className="card stack" onSubmit={onSubmit}>
          <label>New password<input value={password} onChange={(e) => setPassword(e.target.value)} type="password" autoComplete="new-password" minLength={8} required /></label>
          <label>Confirm new password<input value={confirm} onChange={(e) => setConfirm(e.target.value)} type="password" autoComplete="new-password" minLength={8} required /></label>
          {error ? <div className="error">{error}</div> : null}
          <button className="btn primary block" disabled={busy}>{busy ? "Saving…" : "Save new password"}</button>
        </form>
      ) : null}
      <p className="footer-note"><Link href="/login">Back to log in</Link></p>
    </main>
  );
}
