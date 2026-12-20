"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AppNav } from "@/components/AppNav";
import { Brand } from "@/components/Brand";
import { MapView } from "@/components/MapView";
import { SERVICES, TOWNS } from "@/lib/catalog";
import { api, money, when } from "@/lib/client";
import { formatMiles } from "@/lib/geo";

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

  const place = TOWNS.find((item) => item.name === town) ?? TOWNS[0];
  const pins = useMemo(
    () => [
      { lat: place.lat, lng: place.lng, label: "Your car", kind: "you" as const },
      ...mechanics.map((mechanic) => ({ lat: mechanic.lat, lng: mechanic.lng, label: mechanic.name, kind: "mechanic" as const })),
    ],
    [place, mechanics],
  );

  useEffect(() => {
    void api<{ user: { role: string } | null }>("/api/me").then((me) => {
      if (!me.user || me.user.role !== "customer") router.replace("/login");
    });
  }, [router]);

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
      router.push(`/customer/jobs/${result.id}`);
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
      {error ? <div className="error">{error}</div> : null}

      {step === 1 ? (
        <form className="card stack" onSubmit={(event) => { event.preventDefault(); void findMechanics(); }}>
          <label>Where is the car?
            <select value={town} onChange={(e) => setTown(e.target.value)}>
              {TOWNS.map((item) => <option key={item.name}>{item.name}</option>)}
            </select>
          </label>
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
            <div className="spread"><span>Travel</span><span>{money(picked.quote.travelCents)}</span></div>
            <div className="spread"><span>Parts estimate</span><span>{money(picked.quote.partsCents)}</span></div>
            <div className="spread"><strong>Customer total</strong><strong>{money(picked.quote.totalCents)}</strong></div>
            <div className="spread"><span>Mechanic payout</span><span>{money(picked.quote.mechanicPayoutCents)}</span></div>
            <div className="spread"><span>Zippy platform fee (15%)</span><span>{money(picked.quote.platformFeeCents)}</span></div>
            <div className="notice">Mock payment only. Confirming authorizes a pretend hold. No card is charged.</div>
          </div>
          <button className="btn primary block" disabled={busy || !slot} onClick={() => void book()}>
            {busy ? "Booking…" : "Request this time"}
          </button>
          <button className="btn secondary block" onClick={() => setStep(2)}>Back</button>
        </div>
      ) : null}

      <AppNav items={[{ href: "/customer", label: "Home" }, { href: "/customer/book", label: "Book" }]} />
    </main>
  );
}
