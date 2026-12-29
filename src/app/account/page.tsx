"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { Brand } from "@/components/Brand";
import { api, homeFor } from "@/lib/client";
import { isNativeApp } from "@/lib/native";

export default function AccountPage() {
  const router = useRouter();
  const [role, setRole] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [serverUrl, setServerUrl] = useState("");
  const [native, setNative] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setNative(isNativeApp());
    setServerUrl(window.localStorage.getItem("zippy_server_url") || window.location.origin);
    void api<{ user: { role: string; email: string } | null }>("/api/me")
      .then((me) => {
        if (!me.user) {
          router.replace("/login");
          return;
        }
        setRole(me.user.role);
        setEmail(me.user.email);
      })
      .catch(() => router.replace("/login"));
  }, [router]);

  async function remove(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/api/account", { method: "DELETE", body: JSON.stringify({ password }) });
      router.push("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the account.");
    } finally {
      setBusy(false);
    }
  }

  function saveServer(event: FormEvent) {
    event.preventDefault();
    const url = serverUrl.trim().replace(/\/$/, "");
    if (!/^https?:\/\/.+/i.test(url)) {
      setError("Enter a full server address, starting with https:// or http://.");
      return;
    }
    window.localStorage.setItem("zippy_server_url", url);
    window.localStorage.setItem("zippy_api_base", url);
    window.location.assign(url + "/");
  }

  return (
    <main className="shell">
      <Brand href={role ? homeFor(role) : "/"} />
      <h1 style={{ marginTop: 18 }}>Account</h1>
      <p className="muted">{email || "Your Zippy Mechanics account"}</p>
      {native ? (
        <form className="card stack" onSubmit={saveServer}>
          <h2>Server address</h2>
          <p className="muted">The app uses this address for booking, payments, and job updates.</p>
          <label>API base URL<input value={serverUrl} onChange={(e) => setServerUrl(e.target.value)} inputMode="url" /></label>
          <button className="btn secondary block">Save server</button>
        </form>
      ) : null}
      <div className="card stack" style={{ marginTop: 12 }}>
        <h2>Delete account</h2>
        <p className="muted">This removes your login and profile. Enter your password to confirm.</p>
        {role === "admin" ? <div className="notice">The owner account stays in place so the marketplace can still be reviewed.</div> : null}
        <form className="stack" onSubmit={(event) => void remove(event)}>
          <label>Password<input value={password} onChange={(e) => setPassword(e.target.value)} type="password" required /></label>
          {error ? <div className="error">{error}</div> : null}
          <button className="btn danger block" disabled={busy || role === "admin"}>{busy ? "Deleting…" : "Delete my account"}</button>
        </form>
      </div>
      <p className="footer-note"><Link href="/privacy">Privacy</Link> · <Link href="/warranty">Parts Warranty</Link> · <Link href="/terms">Terms</Link></p>
    </main>
  );
}
