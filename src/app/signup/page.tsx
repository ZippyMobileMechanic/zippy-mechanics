"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useState } from "react";
import { Brand } from "@/components/Brand";
import { TOWNS } from "@/lib/catalog";
import { api, homeFor } from "@/lib/client";

type Role = "customer" | "dealership" | "mechanic";

function SignupForm() {
  const router = useRouter();
  const params = useSearchParams();
  const requested = params.get("role");
  const initial: Role = requested === "mechanic" || requested === "dealership" ? requested : "customer";
  const [role, setRole] = useState<Role>(initial);
  const [name, setName] = useState("");
  const [dealershipName, setDealershipName] = useState("");
  const [city, setCity] = useState("Libertyville");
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
        body: JSON.stringify({ name, email, phone, password, role, dealershipName, city }),
      });
      router.push(role === "mechanic" ? "/mechanic/onboarding" : homeFor(role));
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
        <button type="button" className={`chip ${role === "customer" ? "on" : ""}`} onClick={() => setRole("customer")}>Driver</button>
        <button type="button" className={`chip ${role === "dealership" ? "on" : ""}`} onClick={() => setRole("dealership")}>Dealership</button>
        <button type="button" className={`chip ${role === "mechanic" ? "on" : ""}`} onClick={() => setRole("mechanic")}>Mechanic</button>
      </div>
      <form className="card stack" onSubmit={onSubmit}>
        <label>{role === "dealership" ? "Contact name" : "Name"}<input value={name} onChange={(e) => setName(e.target.value)} required /></label>
        {role === "dealership" ? (
          <>
            <label>Dealership name<input value={dealershipName} onChange={(e) => setDealershipName(e.target.value)} required /></label>
            <label>Lot town
              <select value={city} onChange={(e) => setCity(e.target.value)}>
                {TOWNS.map((town) => <option key={town.name}>{town.name}</option>)}
              </select>
            </label>
          </>
        ) : null}
        <label>Email<input value={email} onChange={(e) => setEmail(e.target.value)} type="email" required /></label>
        <label>Phone<input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" /></label>
        <label>Password<input value={password} onChange={(e) => setPassword(e.target.value)} type="password" minLength={8} required /></label>
        {role === "mechanic" ? (
          <div className="notice">
            Mechanics join as independent 1099 contractors. You set your rate, hours, and service area.
            Zippy Mechanics is a marketplace, not your employer.
          </div>
        ) : null}
        {role === "dealership" ? (
          <div className="notice">
            Dealership accounts request mobile mechanics for vehicles on the lot. Each request includes a stock number.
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
