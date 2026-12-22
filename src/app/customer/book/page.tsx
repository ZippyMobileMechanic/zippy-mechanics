"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AppNav } from "@/components/AppNav";
import { Brand } from "@/components/Brand";
import { MapView } from "@/components/MapView";
import { findTown, SERVICES, TOWNS } from "@/lib/catalog";
import { PLAN_DISCLAIMER } from "@/lib/plan-copy";
import { api, money, when } from "@/lib/client";
import { TownPicker } from "@/components/TownPicker";
import { formatMiles } from "@/lib/geo";
import { currentPosition, nearestTown } from "@/lib/native";

type Mechanic = {
  id: string;
  name: string;
  bio: string;
  city: string;
  lat: number;
  lng: number;
  skills: string[];
  certifications: string[];
  rating: number;
  ratingCount: number;
  miles: number;
  quote: {
    laborCents: number;
    travelCents: number;
    partsCents: number;
    totalCents: number;
    platformFeeCents: number;
    platformFeePercent?: number;
    mechanicPayoutCents: number;
    laborCoveredCents: number;
    customerLaborCents: number;
  };
};

export default function BookPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [town, setTown] = useState("Libertyville");
  const [year, setYear] = useState("2018");
  const [make, setMake] = useState("Toyota");
  const [model, setModel] = useState("Camry");
  const [service, setService] = useState("battery");
  const [problem, setProblem] = useState("The car will not start and the battery seems dead.");
  const [mechanics, setMechanics] = useState<Mechanic[]>([]);
  const [picked, setPicked] = useState<Mechanic | null>(null);
  const [slots, setSlots] = useState<string[]>([]);
  const [slot, setSlot] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [laborCovered, setLaborCovered] = useState(false);
  const [planRemaining, setPlanRemaining] = useState<number | null>(null);

  const place = findTown(town) ?? TOWNS.find((item) => item.name === "Libertyville") ?? TOWNS[0];
  const pins = useMemo(
    () => [
      { lat: place.lat, lng: place.lng, label: "Your car", kind: "you" as const },
      ...mechanics.map((mechanic) => ({ lat: mechanic.lat, lng: mechanic.lng, label: mechanic.name, kind: "mechanic" as const })),
    ],
    [place, mechanics],
  );

  useEffect(() => {
    void (async () => {
      const me = await api<{ user: { role: string } | null }>("/api/me");
      if (!me.user || me.user.role !== "customer") {
        router.replace("/login");
        return;
      }
      const plan = await api<{ subscription: { ends_at: string } | null; planAllowance?: { remainingCents: number } | null }>("/api/subscription");
      setLaborCovered(Boolean(plan.subscription));
      setPlanRemaining(plan.planAllowance ? plan.planAllowance.remainingCents : null);
    })().catch(() => router.replace("/login"));
  }, [router]);

  async function useMyLocation() {
    setError("");
    setBusy(true);
    try {
      const position = await currentPosition();
      const townMatch = nearestTown(TOWNS, position.lat, position.lng);
      setTown(townMatch.name);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read your location.");
    } finally {
      setBusy(false);
    }
  }

  async function findMechanics() {
    setError("");
    setBusy(true);
    try {
      const data = await api<{ mechanics: Mechanic[] }>(
        `/api/mechanics?lat=${place.lat}&lng=${place.lng}&service=${service}`,
      );
      setMechanics(data.mechanics);
      setStep(2);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not find mechanics.");
    } finally {
      setBusy(false);
    }
  }

  async function choose(mechanic: Mechanic) {
    setPicked(mechanic);
    setError("");
    const data = await api<{ slots: string[] }>(`/api/mechanics/${mechanic.id}/slots`);
    setSlots(data.slots);
    setSlot(data.slots[0] ?? "");
    setStep(3);
  }

  async function book() {
    if (!picked || !slot) return;
    setBusy(true);
    setError("");
    try {
      const result = await api<{ id: string }>("/api/jobs", {
        method: "POST",
        body: JSON.stringify({
          mechanicId: picked.id,
          serviceType: service,
          problem,
          vehicleYear: Number(year),
          vehicleMake: make,
          vehicleModel: model,
          locationLabel: `${town}, IL`,
          lat: place.lat,
          lng: place.lng,
          scheduledAt: slot,
        }),
      });
      router.push(`/pay/${result.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not book.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="shell">
      <Brand href="/customer" />
      <h1 style={{ marginTop: 16 }}>{step === 1 ? "What does the car need?" : step === 2 ? "Nearby mechanics" : "Confirm the visit"}</h1>
      {laborCovered ? (
        <div className="notice">
          {PLAN_DISCLAIMER}
          {planRemaining !== null ? ` Plan labor left this month: ${money(planRemaining)}.` : ""}
        </div>
      ) : null}
      {error ? <div className="error">{error}</div> : null}

      {step === 1 ? (
        <form className="card stack" onSubmit={(event) => { event.preventDefault(); void findMechanics(); }}>
          <TownPicker label="Where is the car?" value={town} onChange={setTown} />
          <button type="button" className="btn secondary block" disabled={busy} onClick={() => void useMyLocation()}>
            Use my location
          </button>
          <div className="row">
            <label style={{ flex: 1 }}>Year<input value={year} onChange={(e) => setYear(e.target.value)} inputMode="numeric" /></label>
            <label style={{ flex: 1 }}>Make<input value={make} onChange={(e) => setMake(e.target.value)} /></label>
          </div>
          <label>Model<input value={model} onChange={(e) => setModel(e.target.value)} /></label>
          <div className="chips">
            {SERVICES.map((item) => (
              <button type="button" key={item.id} className={`chip ${service === item.id ? "on" : ""}`} onClick={() => setService(item.id)}>
                {item.label}
              </button>
            ))}
          </div>
          <label>Describe the problem
            <textarea value={problem} onChange={(e) => setProblem(e.target.value)} />
          </label>
          <button className="btn primary block" disabled={busy}>{busy ? "Looking…" : "See nearby mechanics"}</button>
        </form>
      ) : null}

      {step === 2 ? (
        <div className="stack">
          <MapView pins={pins} />
          {mechanics.length === 0 ? <div className="card">No approved mechanic covers that spot for this service yet.</div> : null}
          {mechanics.map((mechanic) => (
            <button key={mechanic.id} className="card mechanic" onClick={() => void choose(mechanic)} style={{ textAlign: "left" }}>
              <div className="spread">
                <strong>{mechanic.name}</strong>
                <span className="stars">{mechanic.rating.toFixed(1)} ★</span>
              </div>
              <div className="muted">{mechanic.city} · {formatMiles(mechanic.miles)} · {mechanic.ratingCount} ratings</div>
              <div className="chips">
                {mechanic.certifications.map((cert) => <span className="pill ink" key={cert}>{cert}</span>)}
              </div>
              <div className="muted">{mechanic.skills.join(" · ")}</div>
              <div className="spread">
                <span className="muted">Estimate</span>
                <span className="price">{money(mechanic.quote.totalCents)}</span>
              </div>
            </button>
          ))}
          <button className="btn secondary block" onClick={() => setStep(1)}>Back</button>
        </div>
      ) : null}

      {step === 3 && picked ? (
        <div className="stack">
          <div className="card stack">
            <div className="spread">
              <strong>{picked.name}</strong>
              <span>{formatMiles(picked.miles)}</span>
            </div>
            <p className="muted">{picked.bio}</p>
            <label>Arrival window
              <select value={slot} onChange={(e) => setSlot(e.target.value)}>
                {slots.map((item) => <option key={item} value={item}>{when(item)}</option>)}
              </select>
            </label>
          </div>
          <div className="card split">
            <div className="spread"><span>Labor</span><span>{money(picked.quote.laborCents)}</span></div>
            {picked.quote.laborCoveredCents ? (
              <div className="spread"><span>Monthly Plan covers labor (up to $500/month)</span><span>-{money(picked.quote.laborCoveredCents)}</span></div>
            ) : null}
            <div className="spread"><span>Travel</span><span>{money(picked.quote.travelCents)}</span></div>
            <div className="spread"><span>Parts estimate</span><span>{money(picked.quote.partsCents)}</span></div>
            <div className="spread"><strong>Customer total</strong><strong>{money(picked.quote.totalCents)}</strong></div>
            <div className="spread"><span>Mechanic payout</span><span>{money(picked.quote.mechanicPayoutCents)}</span></div>
            <div className="spread"><span>Zippy platform fee ({picked.quote.platformFeePercent ?? 25}%)</span><span>{money(picked.quote.platformFeeCents)}</span></div>
            <div className="notice">Next you pay with a card, Zelle, or Cash App. The mechanic sees the request after payment is confirmed.</div>
          </div>
          <button className="btn primary block" disabled={busy || !slot} onClick={() => void book()}>
            {busy ? "Booking…" : "Continue to payment"}
          </button>
          <button className="btn secondary block" onClick={() => setStep(2)}>Back</button>
        </div>
      ) : null}

      <AppNav items={[{ href: "/customer", label: "Home" }, { href: "/customer/book", label: "Book" }, { href: "/customer/membership", label: "Plan" }]} />
    </main>
  );
}
