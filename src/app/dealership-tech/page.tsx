"use client";

import { MechanicBonusOffer } from "@/components/MechanicBonusOffer";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { Brand } from "@/components/Brand";
import { TownPicker } from "@/components/TownPicker";
import { SERVICES, WEEKDAYS } from "@/lib/catalog";
import { api, money } from "@/lib/client";

const CERTS = ["ASE A1", "ASE A4", "ASE A5", "ASE A6", "ASE A8", "ASE L1", "ASE Master", "OEM certified"];
const DAY_LABEL: Record<string, string> = { sun: "Sun", mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu", fri: "Fri", sat: "Sat" };

export default function DealershipTechPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [dealershipName, setDealershipName] = useState("");
  const [dealershipCity, setDealershipCity] = useState("Chicago");
  const [brands, setBrands] = useState("");
  const [yearsExperience, setYearsExperience] = useState("");
  const [certifications, setCertifications] = useState<string[]>([]);
  const [otherCerts, setOtherCerts] = useState("");
  const [specialties, setSpecialties] = useState<string[]>([]);
  const [evenings, setEvenings] = useState(true);
  const [weekends, setWeekends] = useState(false);
  const [daysOff, setDaysOff] = useState<string[]>([]);
  const [dayOffStart, setDayOffStart] = useState("08:00");
  const [dayOffEnd, setDayOffEnd] = useState("17:00");
  const [radius, setRadius] = useState("15");
  const [rate, setRate] = useState("90");
  const [ownTools, setOwnTools] = useState(true);
  const [ownVehicle, setOwnVehicle] = useState(true);
  const [agree, setAgree] = useState(false);
  const [feePercent, setFeePercent] = useState(25);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void api<{ platformFeePercent?: number }>("/api/payments/config")
      .then((config) => {
        if (typeof config.platformFeePercent === "number") setFeePercent(config.platformFeePercent);
      })
      .catch(() => undefined);
  });

  const toggle = (list: string[], value: string, set: (next: string[]) => void) =>
    set(list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/api/auth/dealership-tech", {
        method: "POST",
        body: JSON.stringify({
          name,
          email,
          phone,
          password,
          dealershipName,
          dealershipCity,
          brands,
          yearsExperience: Number(yearsExperience),
          certifications: [...certifications, ...otherCerts.split(",").map((item) => item.trim()).filter(Boolean)],
          specialties,
          windows: { evenings, weekends, daysOff, dayOffStart, dayOffEnd },
          radius: Number(radius),
          rateCents: Math.round(Number(rate) * 100),
          ownTools,
          ownVehicle,
          agree1099: agree,
        }),
      });
      router.push("/mechanic/test");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the application.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="shell">
      <header className="topbar">
        <Brand />
        <Link className="btn ghost" href="/login">Log in</Link>
      </header>
      <span className="pill" style={{ marginTop: 16 }}>Dealership tech – side jobs</span>
      <h1 style={{ marginTop: 8 }}>Already a mechanic at a dealership?</h1>
      <p className="muted">
        Pick up side jobs as an independent 1099 mechanic on your evenings, weekends, or days off. You keep {100 - feePercent}% of each job&apos;s labor, travel, and flat fees;
        Zippy keeps a {feePercent}% user fee at the top test tier. After applying, you take the ASE-style skills test, and your score sets your payout tier (75%, 70%, or 65%). We never ask for your Social Security number here.
      </p>
          <div className="muted" data-user-fee-note style={{ fontSize: "0.75rem", lineHeight: 1.3 }}>Keeps Zippy up and running.</div>
      <MechanicBonusOffer />
      <form className="card stack" onSubmit={submit}>
        <strong>Your account</strong>
        <label>Name<input value={name} onChange={(e) => setName(e.target.value)} required /></label>
        <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
        <label>Phone<input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" required /></label>
        <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required /></label>

        <strong>Your dealership work</strong>
        <label>Current dealership name<input value={dealershipName} onChange={(e) => setDealershipName(e.target.value)} required /></label>
        <TownPicker label="Dealership city" value={dealershipCity} onChange={setDealershipCity} />
        <label>Brands you work on<input value={brands} onChange={(e) => setBrands(e.target.value)} placeholder="e.g. Ford, Lincoln" required /></label>
        <label>Years of experience<input value={yearsExperience} onChange={(e) => setYearsExperience(e.target.value)} inputMode="numeric" required /></label>
        <div className="muted">ASE / OEM certifications</div>
        <div className="chips">
          {CERTS.map((cert) => (
            <button type="button" key={cert} className={"chip " + (certifications.includes(cert) ? "on" : "")} onClick={() => toggle(certifications, cert, setCertifications)}>{cert}</button>
          ))}
        </div>
        <label>Other certifications (comma separated)<input value={otherCerts} onChange={(e) => setOtherCerts(e.target.value)} /></label>
        <div className="muted">Specialties</div>
        <div className="chips">
          {SERVICES.map((service) => (
            <button type="button" key={service.id} className={"chip " + (specialties.includes(service.id) ? "on" : "")} onClick={() => toggle(specialties, service.id, setSpecialties)}>{service.label}</button>
          ))}
        </div>

        <strong>Side-job windows</strong>
        <div className="muted">You will only be offered jobs during these times.</div>
        <label className="row"><input type="checkbox" checked={evenings} onChange={(e) => setEvenings(e.target.checked)} style={{ width: 20 }} /> Weekday evenings (5–9 PM)</label>
        <label className="row"><input type="checkbox" checked={weekends} onChange={(e) => setWeekends(e.target.checked)} style={{ width: 20 }} /> Weekends (8 AM–6 PM)</label>
        <div className="muted">Days off</div>
        <div className="chips">
          {WEEKDAYS.map((day) => (
            <button type="button" key={day} className={"chip " + (daysOff.includes(day) ? "on" : "")} onClick={() => toggle(daysOff, day, setDaysOff)}>{DAY_LABEL[day]}</button>
          ))}
        </div>
        {daysOff.length > 0 ? (
          <div className="row">
            <label style={{ flex: 1 }}>From<input type="time" value={dayOffStart} onChange={(e) => setDayOffStart(e.target.value)} /></label>
            <label style={{ flex: 1 }}>To<input type="time" value={dayOffEnd} onChange={(e) => setDayOffEnd(e.target.value)} /></label>
          </div>
        ) : null}
        <div className="row">
          <label style={{ flex: 1 }}>Service radius (miles)<input value={radius} onChange={(e) => setRadius(e.target.value)} inputMode="numeric" /></label>
          <label style={{ flex: 1 }}>Hourly rate ($)<input value={rate} onChange={(e) => setRate(e.target.value)} inputMode="decimal" /></label>
        </div>
        <label className="row"><input type="checkbox" checked={ownTools} onChange={(e) => setOwnTools(e.target.checked)} style={{ width: 20 }} /> I have my own tools</label>
        <label className="row"><input type="checkbox" checked={ownVehicle} onChange={(e) => setOwnVehicle(e.target.checked)} style={{ width: 20 }} /> I have my own vehicle</label>

        <div className="notice">
          You apply as an independent 1099 contractor, not a Zippy employee. You choose which side jobs to accept, and Zippy does not set your dealership schedule.
          Customers pay Zippy; you are owed {100 - feePercent}% of labor, travel, and flat fees ({money(Math.round(10000 * (100 - feePercent) / 100))} of every {money(10000)}), plus your tier share of any parts markup. Zippy buys the parts after the customer pays. You never pay for parts.
        </div>
        <label className="row"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} style={{ width: 20 }} /> I agree to the 1099 independent contractor terms.</label>
        {error ? <div className="error">{error}</div> : null}
        <button className="btn primary block" disabled={busy || !agree}>{busy ? "Sending…" : "Send application"}</button>
      </form>
      <p className="footer-note"><Link href="/warranty">Parts Warranty</Link> · <Link href="/terms">Terms</Link> · <Link href="/privacy">Privacy</Link></p>
    </main>
  );
}
