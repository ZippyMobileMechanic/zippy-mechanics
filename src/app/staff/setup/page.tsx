"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { Brand } from "@/components/Brand";
import { api } from "@/lib/client";

export default function StaffSetupPage() {
  const [token, setToken] = useState("");
  const [info, setInfo] = useState<{ name: string; phone: string; roleLabel: string } | null>(null);
  const [error, setError] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("token") ?? "";
    setToken(t);
    api<{ name: string; phone: string; roleLabel: string }>("/api/staff/setup?token=" + encodeURIComponent(t))
      .then(setInfo)
      .catch((err) => setError(err instanceof Error ? err.message : "This setup link is invalid."));
  }, []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (password !== confirm) {
      setError("The passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      await api("/api/staff/setup", { method: "POST", body: JSON.stringify({ token, password }) });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save your password.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="shell">
      <Brand />
      <h1 style={{ marginTop: 22 }}>Set up your staff login</h1>
      {info && !done ? (
        <p className="muted">Hi {info.name}. You&apos;re joining Zippy Mechanics as {info.roleLabel}. Choose a password; you&apos;ll sign in with {info.phone}.</p>
      ) : null}
      {done ? (
        <div className="card stack">
          <div className="notice">Your password is saved. Sign in with your phone number and password.</div>
          <Link className="btn primary block" href="/login?staff=1">Staff sign in</Link>
        </div>
      ) : info ? (
        <form className="card stack" onSubmit={onSubmit}>
          <label>New password<input value={password} onChange={(e) => setPassword(e.target.value)} type="password" autoComplete="new-password" minLength={8} required /></label>
          <label>Confirm password<input value={confirm} onChange={(e) => setConfirm(e.target.value)} type="password" autoComplete="new-password" minLength={8} required /></label>
          {error ? <div className="error">{error}</div> : null}
          <button className="btn primary block" disabled={busy}>{busy ? "Saving…" : "Save password"}</button>
        </form>
      ) : error ? (
        <div className="error">{error}</div>
      ) : (
        <p className="muted">Checking your link…</p>
      )}
    </main>
  );
}
