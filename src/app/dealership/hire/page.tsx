"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { AppNav } from "@/components/AppNav";
import { Brand } from "@/components/Brand";
import { api } from "@/lib/client";
import {
  HIRE_DEFAULT_HOURS_PER_WEEK,
  HIRE_MIN_HOURLY_WAGE,
  HIRE_MIN_TECHNICIANS,
  HIRE_WEEKS_PER_MONTH,
  hireDollars,
  hireEstimate,
} from "@/lib/dealership-hire";

type Profile = { dealership_name: string; contact_name: string; city: string; address: string };

const NAV = [
  { href: "/dealership", label: "Lot" },
  { href: "/dealership/request", label: "One-time" },
  { href: "/dealership/hire", label: "Full-time" },
];

export default function DealershipHirePage() {
  const router = useRouter();
  const [dealershipName, setDealershipName] = useState("");
  const [location, setLocation] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [schedule, setSchedule] = useState("");
  const [startDate, setStartDate] = useState("");
  const [mechanicsNeeded, setMechanicsNeeded] = useState(String(HIRE_MIN_TECHNICIANS));
  const [hourlyWage, setHourlyWage] = useState(String(HIRE_MIN_HOURLY_WAGE));
  const [hoursPerWeek, setHoursPerWeek] = useState(String(HIRE_DEFAULT_HOURS_PER_WEEK));
  const [skills, setSkills] = useState("");
  const [payRange, setPayRange] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    void (async () => {
      const me = await api<{ user: { role: string; email: string; name: string; phone: string } | null }>("/api/me");
      if (!me.user || me.user.role !== "dealership") {
        router.replace("/login");
        return;
      }
      setContactEmail(me.user.email);
      setContactPhone(me.user.phone ?? "");
      const data = await api<{ profile: Profile | null }>("/api/dealership/profile");
      if (data.profile) {
        setDealershipName(data.profile.dealership_name);
        setContactName(data.profile.contact_name || me.user.name);
        const parts = [data.profile.address, data.profile.city].map((v) => (v ?? "").trim()).filter(Boolean);
        const city = (data.profile.city ?? "").trim().toLowerCase();
        const address = (data.profile.address ?? "").trim();
        const unique = address && city && address.toLowerCase().includes(city) ? [address] : parts.filter((v, i) => parts.findIndex((o) => o.toLowerCase() === v.toLowerCase()) === i);
        const joined = unique.join(", ");
        setLocation(joined && !/\bIL\b|Illinois/i.test(joined) ? joined + ", IL" : joined);
      }
    })().catch(() => router.replace("/login"));
  }, [router]);

  const techs = Number(mechanicsNeeded);
  const wage = Number(hourlyWage);
  const hours = Number(hoursPerWeek);
  const techsOk = Number.isInteger(techs) && techs >= HIRE_MIN_TECHNICIANS;
  const wageOk = Number.isFinite(wage) && hourlyWage.trim() !== "" && wage >= HIRE_MIN_HOURLY_WAGE;
  const hoursOk = Number.isFinite(hours) && hours >= 1 && hours <= 168;
  const estimate = hireEstimate(techsOk ? techs : HIRE_MIN_TECHNICIANS, wageOk ? wage : HIRE_MIN_HOURLY_WAGE, hoursOk ? hours : HIRE_DEFAULT_HOURS_PER_WEEK);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!techsOk) {
      setError("Full-time hire requires at least 2 technicians.");
      return;
    }
    if (!wageOk) {
      setError("The technician hourly wage must be at least $50 per hour.");
      return;
    }
    if (!hoursOk) {
      setError("Enter hours per week from 1 to 168.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api("/api/dealership/hire", {
        method: "POST",
        body: JSON.stringify({
          dealershipName, location, contactName, contactEmail, contactPhone, schedule, startDate,
          mechanicsNeeded: techs, hourlyWage: wage, hoursPerWeek: hours, skills, payRange, notes,
        }),
      });
      setSent(true);
      window.scrollTo({ top: 0 });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the request.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="shell">
      <Brand href="/dealership" />
      <span className="pill" style={{ marginTop: 16, display: "inline-flex" }}>Hire a Full-Time Mechanic</span>
      <h1 style={{ marginTop: 6 }}>Full-time mechanic staffing request</h1>
      <div className="notice">
        <strong>Pricing:</strong> $1,000 per month Zippy service fee, plus a technician wage of at least $50 per hour for each technician.
        Minimum 2 technicians for hire. We&apos;ll match you with qualified technicians and follow up to confirm the details.
      </div>
      {sent ? (
        <div className="card stack" style={{ marginTop: 12 }}>
          <h2>Request sent</h2>
          <p className="muted">Zippy has your full-time hire request. We&apos;ll match you with qualified technicians and follow up to confirm the details: a $1,000 per month Zippy service fee plus at least $50 per hour for each technician. You can see its status on your dealership desk.</p>
          <Link className="btn primary block" href="/dealership">Back to the dealership desk</Link>
        </div>
      ) : (
        <form className="card stack" style={{ marginTop: 12 }} onSubmit={(event) => void submit(event)}>
          <label>Dealership name<input value={dealershipName} onChange={(e) => setDealershipName(e.target.value)} required /></label>
          <label>Location<input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Street address, city, IL" required /></label>
          <label>Contact name<input value={contactName} onChange={(e) => setContactName(e.target.value)} required /></label>
          <label>Contact email<input value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} type="email" /></label>
          <label>Contact phone<input value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} inputMode="tel" /></label>
          <label>Schedule (days and hours)
            <textarea value={schedule} onChange={(e) => setSchedule(e.target.value)} placeholder="Example: Monday to Friday, 8 AM to 5 PM, some Saturdays" required />
          </label>
          <div className="row">
            <label style={{ flex: 1 }}>Start date<input value={startDate} onChange={(e) => setStartDate(e.target.value)} type="date" /></label>
            <label style={{ flex: 1 }}>Technicians needed (minimum 2)<input value={mechanicsNeeded} onChange={(e) => setMechanicsNeeded(e.target.value)} type="number" min={HIRE_MIN_TECHNICIANS} max={100} step={1} inputMode="numeric" required /></label>
          </div>
          <label>Skills and certifications wanted
            <textarea value={skills} onChange={(e) => setSkills(e.target.value)} placeholder="Example: ASE certified, Ford OEM training, diagnostics, electrical" />
          </label>
          <div className="row">
            <label style={{ flex: 1 }}>Hourly wage per technician (minimum $50)
              <input value={hourlyWage} onChange={(e) => setHourlyWage(e.target.value)} type="number" min={HIRE_MIN_HOURLY_WAGE} step="0.5" inputMode="decimal" required />
            </label>
            <label style={{ flex: 1 }}>Hours per week (per technician)
              <input value={hoursPerWeek} onChange={(e) => setHoursPerWeek(e.target.value)} type="number" min={1} max={168} step="0.5" inputMode="decimal" required />
            </label>
          </div>
          <div className="card stack" style={{ borderColor: "rgba(212, 175, 55, 0.6)" }} aria-live="polite">
            <strong>Cost estimate</strong>
            <div className="spread"><span>Zippy service fee</span><span>{hireDollars(estimate.serviceFeeCents)}/month</span></div>
            <div className="spread">
              <span>Technician wages ({techsOk ? techs : HIRE_MIN_TECHNICIANS} × {hireDollars(Math.round((wageOk ? wage : HIRE_MIN_HOURLY_WAGE) * 100))}/hr × {hoursOk ? hours : HIRE_DEFAULT_HOURS_PER_WEEK} hrs/week)</span>
              <span>{hireDollars(estimate.weeklyWageCents)}/week</span>
            </div>
            <div className="spread"><span>Technician wages, approx. monthly (× {HIRE_WEEKS_PER_MONTH} weeks)</span><span>{hireDollars(estimate.monthlyWageCents)}/month</span></div>
            <div className="spread" style={{ borderTop: "1px solid rgba(212, 175, 55, 0.3)", paddingTop: 8 }}>
              <strong>Estimated monthly total</strong><strong>{hireDollars(estimate.monthlyTotalCents)}/month</strong>
            </div>
            <p className="muted" style={{ margin: 0 }}>The $1,000 monthly service fee is Zippy&apos;s fee. Technician wages are paid to the technicians with no extra Zippy percentage. Pay Zippy directly by Zelle to zippymobilemechanicowner@gmail.com or Cash App at $ZippyMechanics. Zippy pays the technicians; technicians never collect payment from dealerships.</p>
            {!techsOk || !wageOk ? <div className="error">{!techsOk ? "Full-time hire requires at least 2 technicians." : "The technician hourly wage must be at least $50 per hour."}</div> : null}
          </div>
          <label>Pay notes (optional)
            <input value={payRange} onChange={(e) => setPayRange(e.target.value)} placeholder="Example: overtime, bonuses, or benefits offered" />
          </label>
          <label>Notes<textarea value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
          {error ? <div className="error">{error}</div> : null}
          <button className="btn primary block" disabled={busy}>{busy ? "Sending…" : "Send staffing request"}</button>
        </form>
      )}
      <AppNav items={NAV} />
    </main>
  );
}
