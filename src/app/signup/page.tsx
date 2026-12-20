"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useState } from "react";
import { Brand } from "@/components/Brand";
import { api } from "@/lib/client";

function SignupForm() {
  const router = useRouter();
  const params = useSearchParams();
  const initial = params.get("role") === "mechanic" ? "mechanic" : "customer";
  const [role, setRole] = useState<"customer" | "mechanic">(initial);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/api/auth/signup", {
        method: "POST",
        body: JSON.stringify({ name, email, phone, password, role }),
      });
      router.push(role === "mechanic" ? "/mechanic/onboarding" : "/customer");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the account.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="shell">
      <Brand />
      <h1 style={{ marginTop: 22 }}>Join Zippy Mechanics</h1>
      <p className="muted">Choose how you will use the marketplace. You can log in later with the same email.</p>
      <div className="chips" style={{ marginBottom: 12 }}>
        <button type="button" className={`chip ${role === "customer" ? "on" : ""}`} onClick={() => setRole("customer")}>I need a mechanic</button>
        <button type="button" className={`chip ${role === "mechanic" ? "on" : ""}`} onClick={() => setRole("mechanic")}>I am a mechanic</button>
      </div>
      <form className="card stack" onSubmit={onSubmit}>
        <label>Name<input value={name} onChange={(e) => setName(e.target.value)} required /></label>
        <label>Email<input value={email} onChange={(e) => setEmail(e.target.value)} type="email" required /></label>
        <label>Phone<input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" /></label>
        <label>Password<input value={password} onChange={(e) => setPassword(e.target.value)} type="password" minLength={8} required /></label>
        {role === "mechanic" ? (
          <div className="notice">
            Mechanics join as independent 1099 contractors. You set your rate, hours, and service area.
            Zippy Mechanics is a marketplace, not your employer.
          </div>
        ) : null}
        {error ? <div className="error">{error}</div> : null}
        <button className="btn primary block" disabled={busy}>{busy ? "Creating…" : "Create account"}</button>
      </form>
      <p className="footer-note">Already have an account? <Link href="/login"><strong>Log in</strong></Link></p>
    </main>
  );
}

export default function SignupPage() {
  return (
    <Suspense>
      <SignupForm />
    </Suspense>
  );
}
