"use client";

import { FormEvent, useEffect, useState } from "react";
import { Brand } from "@/components/Brand";
import { api } from "@/lib/client";

export default function PartnerSetupPage() {
  const [token, setToken] = useState("");
  const [info, setInfo] = useState<{ name: string; roleLabel: string } | null>(null);
  const [error, setError] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("token") ?? "";
    setToken(t);
    api<{ name: string; roleLabel: string }>("/api/partner/setup?token=" + encodeURIComponent(t))
      .then(setInfo)
      .catch((e: Error) => setError(e.message));
  }, []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await api<{ next: string }>("/api/partner/setup", { method: "POST", body: JSON.stringify({ token, password }) });
      window.location.href = res.next || "/mechanic";
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <main className="shell">
      <header className="topbar"><Brand /></header>
      <h1 style={{ marginTop: 22 }}>Set up your account</h1>
      {info ? <p className="muted">Welcome, {info.name}. You are approved as a <strong>{info.roleLabel}</strong>. Choose a password to sign in.</p> : null}
      {error ? <div className="error">{error}</div> : null}
      {info ? (
        <form className="card stack" onSubmit={onSubmit}>
          <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} autoComplete="new-password" required /></label>
          <button className="btn primary block" disabled={busy}>{busy ? "Saving…" : "Save password and sign in"}</button>
        </form>
      ) : null}
    </main>
  );
}
