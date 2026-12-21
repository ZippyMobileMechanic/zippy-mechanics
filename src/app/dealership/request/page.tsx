"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AppNav } from "@/components/AppNav";
import { Brand } from "@/components/Brand";
import { MapView } from "@/components/MapView";
import { findTown, SERVICES, TOWNS } from "@/lib/catalog";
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
    mechanicPayoutCents: number;
  };
};

export default function DealershipRequestPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [town, setTown] = useState("Libertyville");
  const [stock, setStock] = useState("LM-3188");
  const [year, setYear] = useState("2021");
  const [make, setMake] = useState("Ford");
  const [model, setModel] = useState("F-150");
  const [service, setService] = useState("diagnostics");
  const [problem, setProblem] = useState("Trade-in will not start on the lot and needs a mobile diagnosis.");
  const [mechanics, setMechanics] = useState<Mechanic[]>([]);
  const [picked, setPicked] = useState<Mechanic | null>(null);
  const [slots, setSlots] = useState<string[]>([]);
  const [slot, setSlot] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const place = findTown(town) ?? TOWNS.find((item) => item.name === "Libertyville") ?? TOWNS[0];
  const pins = useMemo(
    () => [
      { lat: place.lat, lng: place.lng, label: "Dealership", kind: "you" as const },
      ...mechanics.map((mechanic) => ({ lat: mechanic.lat, lng: mechanic.lng, label: mechanic.name, kind: "mechanic" as const })),
    ],
    [place, mechanics],
  );

  useEffect(() => {
    void (async () => {
      const me = await api<{ user: { role: string } | null }>("/api/me");
      if (!me.user || me.user.role !== "dealership") {
        router.replace("/login");
        return;
      }
      const data = await api<{ profile: { city: string } | null }>("/api/dealership/profile");
      if (data.profile?.city) setTown(data.profile.city);
    })().catch(() => router.replace("/login"));
  }, [router]);

  async function useMyLocation() {
    setError("");
    setBusy(true);
    try {
      const position = await currentPosition();
      setTown(nearestTown(TOWNS, position.lat, position.lng).name);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read the lot location.");
    } finally {
      setBusy(false);
    }
  }

  async function findMechanics() {
    setError("");
    setBusy(true);
    try {
      const data = await api<{ mechanics: Mechanic[] }>(`/api/mechanics?lat=${place.lat}&lng=${place.lng}&service=${service}`);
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
          locationLabel: `${town} dealership lot`,
          lat: place.lat,
          lng: place.lng,
          scheduledAt: slot,
          stockNumber: stock,
        }),
      });
      router.push(`/pay/${result.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the request.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="shell">
      <Brand href="/dealership" />
      <h1 style={{ marginTop: 16 }}>{step === 1 ? "Request a mechanic" : step === 2 ? "Mechanics near the lot" : "Confirm the lot visit"}</h1>
      <p className="muted">For a vehicle on the dealership lot, not a retail customer driveway.</p>
      {error ? <div className="error">{error}</div> : null}

      {step === 1 ? (
        <form className="card stack" onSubmit={(event) => { event.preventDefault(); void findMechanics(); }}>
          <TownPicker label="Lot location" value={town} onChange={setTown} />
          <button type="button" className="btn secondary block" disabled={busy} onClick={() => void useMyLocation()}>
            Use lot location
          </button>
          <label>Stock number<input value={stock} onChange={(e) => setStock(e.target.value)} required /></label>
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
          <label>What does the vehicle need?
            <textarea value={problem} onChange={(e) => setProblem(e.target.value)} />
          </label>
          <button className="btn primary block" disabled={busy}>{busy ? "Looking…" : "See nearby mechanics"}</button>
        </form>
      ) : null}

      {step === 2 ? (
        <div className="stack">
          <MapView pins={pins} />
          {mechanics.length === 0 ? <div className="card">No approved mechanic covers this lot for that service.</div> : null}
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
            <strong>{picked.name}</strong>
            <div className="muted">Stock {stock} · {year} {make} {model}</div>
            <label>Arrival window
              <select value={slot} onChange={(e) => setSlot(e.target.value)}>
                {slots.map((item) => <option key={item} value={item}>{when(item)}</option>)}
              </select>
            </label>
          </div>
          <div className="card split">
            <div className="spread"><strong>Dealership total</strong><strong>{money(picked.quote.totalCents)}</strong></div>
            <div className="spread"><span>Mechanic payout</span><span>{money(picked.quote.mechanicPayoutCents)}</span></div>
            <div className="spread"><span>Zippy platform fee</span><span>{money(picked.quote.platformFeeCents)}</span></div>
            <div className="notice">Next you can pay with a card, Zelle, or Cash App.</div>
          </div>
          <button className="btn primary block" disabled={busy || !slot} onClick={() => void book()}>
            {busy ? "Sending…" : "Continue to payment"}
          </button>
          <button className="btn secondary block" onClick={() => setStep(2)}>Back</button>
        </div>
      ) : null}

      <AppNav items={[{ href: "/dealership", label: "Lot" }, { href: "/dealership/request", label: "Request" }]} />
    </main>
  );
}
