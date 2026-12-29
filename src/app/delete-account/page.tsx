"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { Brand } from "@/components/Brand";
import { api } from "@/lib/client";

export default function DeleteAccountPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function remove(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/api/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
      await api("/api/account", { method: "DELETE", body: JSON.stringify({ password }) });
      await api("/api/auth/logout", { method: "POST" }).catch(() => undefined);
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the account.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="shell">
      <Brand />
      <h1 style={{ marginTop: 18 }}>Delete your Zippy Mobile Mechanic account</h1>
      <p className="muted">
        Use this page to delete your Zippy Mobile Mechanic account and its data from the web, without reinstalling the app.
        You can also delete it in the app or on this site from <Link href="/account">Account</Link>.
      </p>
      <div className="card stack">
        <h2>What gets deleted</h2>
        <p className="muted">Your login, name, email, phone number, profile, vehicles you added, and the service requests and jobs you created, along with your reviews.</p>
        <h2>What may be kept</h2>
        <p className="muted">Records needed to finish or document a visit with another person, such as a mechanic&apos;s completed job or payment record, may keep a job reference without your login or contact details. We do not keep your password.</p>
      </div>
      {done ? (
        <div className="card stack" style={{ marginTop: 12 }}>
          <h2>Your account has been deleted</h2>
          <p className="muted">Your login and profile are removed. Questions: zippymobilemechanicowner@gmail.com.</p>
        </div>
      ) : (
        <form className="card stack" style={{ marginTop: 12 }} onSubmit={(event) => void remove(event)}>
          <h2>Delete my account</h2>
          <p className="muted">Sign in with the account you want to delete. Deletion is permanent.</p>
          <label>Email<input value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="email" required /></label>
          <label>Password<input value={password} onChange={(e) => setPassword(e.target.value)} type="password" autoComplete="current-password" required /></label>
          <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <input type="checkbox" checked={confirm} onChange={(e) => setConfirm(e.target.checked)} style={{ width: "auto" }} />
            I understand this permanently deletes my account.
          </label>
          {error ? <div className="error">{error}</div> : null}
          <button className="btn danger block" disabled={busy || !confirm}>{busy ? "Deleting…" : "Delete my account"}</button>
        </form>
      )}
      <p className="muted" style={{ marginTop: 12 }}>
        Prefer email? Write to <a href="mailto:zippymobilemechanicowner@gmail.com?subject=Delete%20my%20Zippy%20account">zippymobilemechanicowner@gmail.com</a> from the email on your account and ask for deletion.
      </p>
      <p className="footer-note"><Link href="/privacy">Privacy</Link> · <Link href="/warranty">Parts Warranty</Link> · <Link href="/terms">Terms</Link> · <Link href="/">Home</Link></p>
    </main>
  );
}
