"use client";

import { MechanicBonusOffer } from "@/components/MechanicBonusOffer";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useState } from "react";
import { Mascot } from "@/components/Mascot";
import { Brand } from "@/components/Brand";
import { TownPicker } from "@/components/TownPicker";
import { api, homeFor } from "@/lib/client";

type Role = "customer" | "dealership" | "fleet" | "insurer" | "mechanic";

function SignupForm() {
  const router = useRouter();
  const params = useSearchParams();
  const requested = params.get("role");
  const requestedPlan = params.get("plan");
  const requestedOption = params.get("option");
  const futureIntent = params.get("intent") === "future";
  const initial: Role = requested === "mechanic" || requested === "dealership" || requested === "fleet" || requested === "insurer" ? requested : "customer";
  const [role, setRole] = useState<Role>(initial);
  const [name, setName] = useState("");
  const [dealershipName, setDealershipName] = useState("");
  const [city, setCity] = useState("Libertyville");
  const [companyName, setCompanyName] = useState("");
  const [fleetSize, setFleetSize] = useState("5");
  const [insurerCompany, setInsurerCompany] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [plan, setPlan] = useState<"per-repair" | "monthly">(requestedPlan === "monthly" ? "monthly" : "per-repair");
  const [dealerOption, setDealerOption] = useState<"one-time" | "hire">(requestedOption === "hire" ? "hire" : "one-time");

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const joinForFuture = futureIntent && role === "customer";
      await api("/api/auth/signup", {
        method: "POST",
        body: JSON.stringify({ name, email, phone, password, role, dealershipName, city, companyName, fleetSize: Number(fleetSize), insurerCompany, intent: joinForFuture ? "future" : undefined }),
      });
      if (joinForFuture) {
        router.push("/customer");
        return;
      }
      if (role === "customer") {
        const next = params.get("next") ?? "";
        if (next.startsWith("/customer") && !next.startsWith("//")) {
          router.push(next);
          return;
        }
        router.push(plan === "monthly" ? "/customer/membership" : "/customer/book");
        return;
      }
      if (role === "dealership") {
        router.push(dealerOption === "hire" ? "/dealership/hire" : "/dealership/request");
        return;
      }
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
      <div className="mascot-center sparkles" style={{ width: 120 }}><Mascot size={120} priority /></div>
      <h1 style={{ marginTop: 22 }}>Join Zippy Mechanics</h1>
      <p className="muted">Choose how you will use the marketplace. You can log in later with the same email.</p>
      {futureIntent ? null : (
        <div className="card stack join-free" style={{ marginBottom: 14, border: "1px solid var(--gold, #d4af37)" }}>
          <strong>I don&apos;t need service now but will need it in the future</strong>
          <p className="muted" style={{ margin: 0 }}>Create a free customer account now, with no booking and no payment, so you&apos;re ready when you need a mechanic.</p>
          <Link className="btn primary block" href="/signup?role=customer&intent=future">Join for free</Link>
        </div>
      )}
      <div className="chips" style={{ marginBottom: 12 }}>
        <button type="button" className={`chip ${role === "customer" ? "on" : ""}`} onClick={() => setRole("customer")}>Driver</button>
        <button type="button" className={`chip ${role === "dealership" ? "on" : ""}`} onClick={() => setRole("dealership")}>Dealership</button>
        <button type="button" className={`chip ${role === "fleet" ? "on" : ""}`} onClick={() => setRole("fleet")}>Fleet owner</button>
        <button type="button" className={"chip " + (role === "insurer" ? "on" : "")} onClick={() => setRole("insurer")}>Insurance</button>
        <button type="button" className={`chip ${role === "mechanic" ? "on" : ""}`} onClick={() => setRole("mechanic")}>Mechanic</button>
      </div>
        {role === "dealership" ? (
          <fieldset className="plan-picker card" style={{ border: "1px solid var(--line)", margin: "0 0 12px" }}>
            <legend style={{ fontWeight: 800, marginBottom: 6 }}>What does your dealership need?</legend>
            <label className={"plan-option " + (dealerOption === "one-time" ? "on" : "")}>
              <input type="radio" name="dealerOption" value="one-time" checked={dealerOption === "one-time"} onChange={() => setDealerOption("one-time")} />
              <span>
                <strong>One-Time Service</strong>
                <small>Book a mobile mechanic for a single vehicle or several vehicles in one request, priced per vehicle.</small>
              </span>
            </label>
            <label className={"plan-option " + (dealerOption === "hire" ? "on" : "")}>
              <input type="radio" name="dealerOption" value="hire" checked={dealerOption === "hire"} onChange={() => setDealerOption("hire")} />
              <span>
                <strong>Hire a Full-Time Mechanic</strong>
                <small>$1,000 per month Zippy service fee, plus at least $50 per hour for each technician. Minimum 2 technicians.</small>
              </span>
            </label>
          </fieldset>
        ) : null}
      <form className="card stack" onSubmit={onSubmit}>
        <label>{role === "dealership" || role === "fleet" ? "Contact name" : role === "insurer" ? "Adjuster name" : "Name"}<input value={name} onChange={(e) => setName(e.target.value)} required /></label>
        {role === "dealership" ? (
          <>
            <label>Dealership name<input value={dealershipName} onChange={(e) => setDealershipName(e.target.value)} required /></label>
            <TownPicker label="Lot town" value={city} onChange={setCity} />
          </>
        ) : null}
        {role === "fleet" ? (
          <>
            <label>Company name<input value={companyName} onChange={(e) => setCompanyName(e.target.value)} required /></label>
            <label>Fleet size (vehicles)<input value={fleetSize} onChange={(e) => setFleetSize(e.target.value)} inputMode="numeric" required /></label>
            <TownPicker label="Home base town" value={city} onChange={setCity} />
          </>
        ) : null}
        {role === "insurer" ? (
          <label>Insurance company name<input value={insurerCompany} onChange={(e) => setInsurerCompany(e.target.value)} required /></label>
        ) : null}
        {role === "customer" && futureIntent ? (
          <div className="notice join-free-notice">
            <strong>Free customer account.</strong> Free to join. No booking or payment needed. Book anytime when you need a mechanic.
          </div>
        ) : null}
        {role === "customer" && !futureIntent ? (
          <fieldset className="plan-picker card" style={{ border: "1px solid var(--line)", margin: "0 0 12px" }}>
            <legend style={{ fontWeight: 800, marginBottom: 6 }}>Choose your plan</legend>
            <label className={"plan-option " + (plan === "per-repair" ? "on" : "")}>
              <input type="radio" name="plan" value="per-repair" checked={plan === "per-repair"} onChange={() => setPlan("per-repair")} />
              <span>
                <strong>Pay Per Repair – no subscription</strong>
                <small>Pay only for each repair&apos;s quote (labor + parts + travel). You can switch to the Monthly Plan later.</small>
              </span>
            </label>
            <label className={"plan-option " + (plan === "monthly" ? "on" : "")}>
              <input type="radio" name="plan" value="monthly" checked={plan === "monthly"} onChange={() => setPlan("monthly")} />
              <span>
                <strong>Monthly Plan – $199/month · Best value</strong>
                <small>Covers up to $500 of labor per month. You pay any labor above $500 that month. Travel and parts are extra. Next you&apos;ll go to the membership checkout.</small>
              </span>
            </label>
          </fieldset>
        ) : null}
        <label>Email<input value={email} onChange={(e) => setEmail(e.target.value)} type="email" required /></label>
        <label>Phone<input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" /></label>
        <label>Password<input value={password} onChange={(e) => setPassword(e.target.value)} type="password" minLength={8} required /></label>
        {role === "mechanic" ? (
          <div className="notice">
            Mechanics join as independent 1099 contractors. You set your rate, hours, and service area.
            Zippy Mechanics is a marketplace, not your employer.
            <MechanicBonusOffer compact />
          </div>
        ) : null}
        {role === "dealership" ? (
          <div className="notice">
            Dealership accounts request mobile mechanics for vehicles on the lot. Each request includes a stock number.
          </div>
        ) : null}
        {role === "fleet" ? (
          <div className="notice">
            Fleet accounts add their vehicles, request service for one or several at once, and track every vehicle's service history.
          </div>
        ) : null}
        {role === "insurer" ? (
          <div className="notice">
            Insurance accounts submit claim photo requests. Nearby mechanics photograph the vehicle with the required checklist, and you view or download the photo report.
          </div>
        ) : null}
        {error ? <div className="error">{error}</div> : null}
        <button className="btn primary block" disabled={busy}>{busy ? "Creating…" : futureIntent && role === "customer" ? "Join for free" : "Create account"}</button>
      </form>
      <p className="footer-note">Already have an account? <Link href="/login"><strong>Log in</strong></Link></p>
      <p className="footer-note"><Link href="/privacy">Privacy</Link> · <Link href="/terms">Terms</Link></p>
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
