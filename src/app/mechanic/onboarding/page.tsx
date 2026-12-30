"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Brand } from "@/components/Brand";
import { DEFAULT_AVAILABILITY, SERVICES, WEEKDAYS, type Availability } from "@/lib/catalog";
import { TownPicker } from "@/components/TownPicker";
import { api } from "@/lib/client";

const CERTS = ["ASE A1", "ASE A4", "ASE A5", "ASE A6", "ASE L1", "ASE Master", "ASE Brakes"];

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [city, setCity] = useState("Libertyville");
  const [radius, setRadius] = useState("15");
  const [rate, setRate] = useState("90");
  const [batteryPrice, setBatteryPrice] = useState("189");
  const [skills, setSkills] = useState<string[]>(["diagnostics"]);
  const [certifications, setCertifications] = useState<string[]>([]);
  const [tools, setTools] = useState("");
  const [vehicle, setVehicle] = useState("");
  const [availability, setAvailability] = useState<Availability>(DEFAULT_AVAILABILITY);
  const [contractorAck, setContractorAck] = useState(false);
  const [w9LegalName, setW9LegalName] = useState("");
  const [w9BusinessName, setW9BusinessName] = useState("");
  const [w9TaxClass, setW9TaxClass] = useState("individual");
  const [w9Address, setW9Address] = useState("");
  const [w9MockLast4, setW9MockLast4] = useState("0000");
  const [backgroundConsent, setBackgroundConsent] = useState(false);
  const [backgroundStatus, setBackgroundStatus] = useState("not_started");
  const [feePercent, setFeePercent] = useState(25);

  useEffect(() => {
    api<{ platformFeePercent?: number }>("/api/payments/config")
      .then((config) => {
        if (typeof config.platformFeePercent === "number") setFeePercent(config.platformFeePercent);
      })
      .catch(() => undefined);
    void (async () => {
      const me = await api<{ user: { role: string; name: string } | null }>("/api/me");
      if (!me.user || me.user.role !== "mechanic") {
        router.replace("/login");
        return;
      }
      const data = await api<{ profile: Record<string, unknown> | null }>("/api/mechanic/profile");
      const profile = data.profile;
      if (!profile) return;
      setDisplayName(String(profile.display_name ?? me.user.name));
      setBio(String(profile.bio ?? ""));
      setCity(String(profile.city || "Libertyville"));
      setRadius(String(profile.service_radius_miles ?? 15));
      setRate(String(Math.round(Number(profile.hourly_rate_cents ?? 9000) / 100)));
      setBatteryPrice(String(Math.round(Number(profile.battery_price_cents ?? 18900) / 100)));
      if (Array.isArray(profile.skills) && profile.skills.length) setSkills(profile.skills as string[]);
      if (Array.isArray(profile.certifications)) setCertifications(profile.certifications as string[]);
      setTools(String(profile.tools ?? ""));
      setVehicle(String(profile.vehicle ?? ""));
      if (profile.availability && typeof profile.availability === "object") setAvailability(profile.availability as Availability);
      setContractorAck(Boolean(profile.contractor_ack));
      setW9LegalName(String(profile.w9_legal_name ?? ""));
      setW9BusinessName(String(profile.w9_business_name ?? ""));
      setW9TaxClass(String(profile.w9_tax_class || "individual"));
      setW9Address(String(profile.w9_address ?? ""));
      setW9MockLast4(String(profile.w9_mock_last4 || "0000"));
      setBackgroundConsent(Boolean(profile.background_consent_at));
      setBackgroundStatus(String(profile.background_check_status || "not_started"));
    })().catch(() => router.replace("/login"));
  }, [router]);

  function toggle(list: string[], value: string, setList: (next: string[]) => void) {
    setList(list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);
  }

  async function save() {
    setBusy(true);
    setError("");
    try {
      await api("/api/mechanic/profile", {
        method: "PUT",
        body: JSON.stringify({
          displayName,
          bio,
          city,
          radius: Number(radius),
          rateCents: Math.round(Number(rate) * 100),
          batteryPriceCents: Math.round(Number(batteryPrice) * 100),
          skills,
          certifications,
          tools,
          vehicle,
          availability,
          contractorAck,
          w9LegalName,
          w9BusinessName,
          w9TaxClass,
          w9Address,
          w9MockLast4,
        }),
      });
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    const saved = await save();
    if (!saved) return;
    if (!w9LegalName.trim() || !w9Address.trim()) {
      setError("Add your legal name and address for the W-9 placeholder to submit.");
      return;
    }
    if (!backgroundConsent) {
      setError("Consent to the background check before submitting.");
      return;
    }
    setBusy(true);
    try {
      await api("/api/mechanic/background", { method: "POST", body: JSON.stringify({ consent: true }) });
      await api("/api/mechanic/submit", { method: "POST" });
      router.push("/mechanic/test");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="shell">
      <Brand href="/mechanic" />
      <h1 style={{ marginTop: 16 }}>Contractor setup</h1>
      <p className="muted">Step {step} of 4. Zippy Mechanics is a marketplace for independent contractors.</p>
      {error ? <div className="error">{error}</div> : null}

      {step === 1 ? (
        <div className="card stack">
          <h2>You are a 1099 contractor</h2>
          <p>Customers pay Zippy for each visit. Your payout tier depends on your ASE-style skills test score: 75% of each job&apos;s labor and flat fees, plus travel, for 100%, 70% for 90–99%, and 65% for 80–89%. Zippy buys the parts after the customer pays. You never pay for parts. Zippy pays out your share.</p>
          <p>You choose which jobs to accept, set your own rate and hours, and bring your own tools and vehicle. Zippy does not set your schedule or treat you as an employee. Year-end tax forms, when this launches for real, would be 1099 forms rather than a W-2.</p>
          <label className="row">
            <input type="checkbox" checked={contractorAck} onChange={(e) => setContractorAck(e.target.checked)} style={{ width: 20 }} />
            I understand I am applying as an independent contractor.
          </label>
          <button className="btn primary block" disabled={!contractorAck} onClick={() => setStep(2)}>Continue</button>
        </div>
      ) : null}

      {step === 2 ? (
        <div className="card stack">
          <label>Name customers see<input value={displayName} onChange={(e) => setDisplayName(e.target.value)} /></label>
          <label>Short bio<textarea value={bio} onChange={(e) => setBio(e.target.value)} /></label>
          <TownPicker label="Home base" value={city} onChange={setCity} />
          <label>Service radius (miles)<input value={radius} onChange={(e) => setRadius(e.target.value)} inputMode="numeric" /></label>
          <label>Hourly rate ($)<input value={rate} onChange={(e) => setRate(e.target.value)} inputMode="decimal" /></label>
          <label>Roadside battery price ($)<input value={batteryPrice} onChange={(e) => setBatteryPrice(e.target.value)} inputMode="decimal" /></label>
          <div className="muted">For emergency battery replacement, the customer pays the flat roadside fee plus this battery price. Zippy buys the parts after the customer pays. You never pay for parts.</div>
          <div className="chips">
            {SERVICES.map((service) => (
              <button type="button" key={service.id} className={`chip ${skills.includes(service.id) ? "on" : ""}`} onClick={() => toggle(skills, service.id, setSkills)}>
                {service.label}
              </button>
            ))}
          </div>
          <div className="chips">
            {CERTS.map((cert) => (
              <button type="button" key={cert} className={`chip ${certifications.includes(cert) ? "on" : ""}`} onClick={() => toggle(certifications, cert, setCertifications)}>
                {cert}
              </button>
            ))}
          </div>
          <label>Tools you bring (required)<input value={tools} onChange={(e) => setTools(e.target.value)} placeholder="e.g. full tool set and scanner" /></label>
          <label>Work vehicle (required)<input value={vehicle} onChange={(e) => setVehicle(e.target.value)} placeholder="e.g. cargo van" /></label>
          <button
            className="btn primary block"
            onClick={() => {
              // Both are required to submit the application later; catch it here instead of at the last step.
              if (!tools.trim() || !vehicle.trim()) {
                setError("Add the tools you bring and your work vehicle to continue.");
                return;
              }
              setError("");
              setStep(3);
            }}
          >Continue</button>
        </div>
      ) : null}

      {step === 3 ? (
        <div className="card stack">
          <h2>Availability</h2>
          {WEEKDAYS.map((day) => {
            const window = availability[day];
            return (
              <div className="spread" key={day}>
                <label className="row">
                  <input
                    type="checkbox"
                    checked={Boolean(window)}
                    style={{ width: 20 }}
                    onChange={(e) => {
                      const next = { ...availability };
                      if (e.target.checked) next[day] = ["08:00", "17:00"];
                      else delete next[day];
                      setAvailability(next);
                    }}
                  />
                  {day.toUpperCase()}
                </label>
                {window ? <span className="muted">{window[0]}–{window[1]}</span> : <span className="muted">Off</span>}
              </div>
            );
          })}
          <button className="btn primary block" onClick={() => setStep(4)}>Continue</button>
        </div>
      ) : null}

      {step === 4 ? (
        <div className="card stack">
          <h2>Mock W-9 and background check</h2>
          <div className="notice">
            This is a placeholder. Do not enter a real Social Security number or tax ID.
            Use the mock last four 0000. Background check status stays pending until the owner reviews the application.
          </div>
          <label>Legal name (required)<input value={w9LegalName} onChange={(e) => setW9LegalName(e.target.value)} /></label>
          <label>Business name<input value={w9BusinessName} onChange={(e) => setW9BusinessName(e.target.value)} /></label>
          <label>Tax classification
            <select value={w9TaxClass} onChange={(e) => setW9TaxClass(e.target.value)}>
              <option value="individual">Individual / sole proprietor</option>
              <option value="llc">LLC</option>
            </select>
          </label>
          <label>Address (required)<input value={w9Address} onChange={(e) => setW9Address(e.target.value)} /></label>
          <label>Mock TIN last 4<input value={w9MockLast4} onChange={(e) => setW9MockLast4(e.target.value)} inputMode="numeric" maxLength={4} /></label>
          <label className="row">
            <input type="checkbox" checked={backgroundConsent} onChange={(e) => setBackgroundConsent(e.target.checked)} style={{ width: 20 }} />
            I consent to a background check before Zippy can approve this application.
          </label>
          <p className="muted">Background check: {backgroundStatus.replaceAll("_", " ")}. Demo screening stays pending until the owner marks it clear.</p>
          <button className="btn primary block" disabled={busy || !backgroundConsent} onClick={() => void submit()}>
            {busy ? "Submitting…" : "Submit for approval"}
          </button>
        </div>
      ) : null}
    </main>
  );
}
