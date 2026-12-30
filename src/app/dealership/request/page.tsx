"use client";

import { SERVICE_BY_ID, type ServiceId } from "@/lib/catalog";
import { DiagnosticFirstOption } from "@/components/DiagnosticFirst";
import { diagnosticSubmission, leaveDiagnosticFirst, startDiagnosticFirst, type DiagnosticFirst } from "@/lib/diagnostic-first";

import { isInPersonService } from "@/lib/in-person-quotes";

import { WarrantyNote } from "@/components/Warranty";
import { StartsAtPrice } from "@/components/StartsAtPrice";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AppNav } from "@/components/AppNav";
import { Brand } from "@/components/Brand";
import { MapView } from "@/components/MapView";
import { mechanicOffersService, findTown, SERVICES, TOWNS } from "@/lib/catalog";
import { api, money, when } from "@/lib/client";
import { TownPicker } from "@/components/TownPicker";
import { formatMiles } from "@/lib/geo";
import { currentPosition, nearestTown } from "@/lib/native";

type Quote = {
  laborCents: number;
  travelCents: number;
  partsCents: number;
  totalCents: number;
  platformFeeCents: number;
  mechanicPayoutCents: number;
};

type Mechanic = {
  id: string;
  name: string;
  city: string;
  lat: number;
  lng: number;
  skills: string[];
  certifications: string[];
  rating: number;
  ratingCount: number;
  miles: number;
  quote: Quote;
};

type VehicleDraft = {
  key: string;
  vin: string;
  stockNumber: string;
  year: string;
  make: string;
  model: string;
  serviceType: string;
  problem: string;
  diagnostic?: DiagnosticFirst;
};

type Line = { vin: string; stockNumber: string; vehicle: string; serviceType: string; quote: Quote };
type Totals = { totalCents: number; platformFeeCents: number; mechanicPayoutCents: number; platformFeePercent: number };

const NAV = [
  { href: "/dealership", label: "Lot" },
  { href: "/dealership/request", label: "One-time" },
  { href: "/dealership/hire", label: "Full-time" },
];

let counter = 0;
function blankVehicle(): VehicleDraft {
  counter += 1;
  return { key: "v" + counter, vin: "", stockNumber: "", year: "", make: "", model: "", serviceType: "diagnostics", problem: "" };
}

export default function DealershipRequestPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [town, setTown] = useState("Libertyville");
  const [vehicles, setVehicles] = useState<VehicleDraft[]>([blankVehicle()]);
  const [mechanics, setMechanics] = useState<Mechanic[]>([]);
  const [openSlots, setOpenSlots] = useState<string[]>([]);
  const [picked, setPicked] = useState<Mechanic | null>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const [totals, setTotals] = useState<Totals | null>(null);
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

  function update(key: string, patch: Partial<VehicleDraft>) {
    setVehicles((current) => current.map((v) => (v.key === key ? { ...v, ...patch } : v)));
  }

  function payload() {
    return vehicles.map((v) => ({
      vin: v.vin,
      stockNumber: v.stockNumber,
      year: Number(v.year),
      make: v.make,
      model: v.model,
      serviceType: v.serviceType,
      problem: diagnosticSubmission(v.diagnostic, v.problem),
    }));
  }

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
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      const n = "Vehicle " + (i + 1) + ": ";
      if (!v.vin.trim() && !v.stockNumber.trim()) return setError(n + "enter the VIN or a stock number.");
      if (!v.year.trim()) return setError(n + "enter the vehicle year.");
      if (v.make.trim().length < 2 || !v.model.trim()) return setError(n + "enter the make and model.");
      if (v.problem.trim().length < 8) return setError(n + "describe what it needs in a sentence.");
    }
    setBusy(true);
    try {
      const data = await api<{ mechanics: Mechanic[]; openSlots?: string[] }>("/api/mechanics?lat=" + place.lat + "&lng=" + place.lng + "&service=other");
      setOpenSlots(data.openSlots ?? []);
      const services = [...new Set(vehicles.map((v) => v.serviceType))];
      setMechanics(data.mechanics.filter((mechanic) =>
        services.every((service) => mechanicOffersService(mechanic.skills, service)),
      ));
      setStep(2);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not find mechanics.");
    } finally {
      setBusy(false);
    }
  }

  async function choose(mechanic: Mechanic) {
    setError("");
    try {
      const [preview, slotData] = await Promise.all([
        api<{ lines: Line[]; totals: Totals }>("/api/dealership/requests", {
          method: "POST",
          body: JSON.stringify({ preview: true, mechanicId: mechanic.id, lat: place.lat, lng: place.lng, vehicles: payload() }),
        }),
        api<{ slots: string[] }>("/api/mechanics/" + mechanic.id + "/slots"),
      ]);
      setPicked(mechanic);
      setLines(preview.lines);
      setTotals(preview.totals);
      setSlots(slotData.slots);
      setSlot(slotData.slots[0] ?? "");
      setStep(3);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not price this request.");
    }
  }

  /** Nobody approved covers this lot for every selected service: continue without picking a mechanic. Zippy assigns one. */
  async function continueUnassigned() {
    setError("");
    try {
      const preview = await api<{ lines: Line[]; totals: Totals }>("/api/dealership/requests", {
        method: "POST",
        body: JSON.stringify({ preview: true, lat: place.lat, lng: place.lng, vehicles: payload() }),
      });
      setPicked({ id: "", name: "A mechanic is being assigned shortly", city: town, lat: place.lat, lng: place.lng, skills: [], certifications: [], rating: 0, ratingCount: 0, miles: 0, quote: preview.lines[0]?.quote as Mechanic["quote"] });
      setLines(preview.lines);
      setTotals(preview.totals);
      setSlots(openSlots);
      setSlot(openSlots[0] ?? "");
      setStep(3);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not price this request.");
    }
  }

  async function book() {
    if (!picked || !slot) return;
    setBusy(true);
    setError("");
    try {
      const result = await api<{ batchId: string }>("/api/dealership/requests", {
        method: "POST",
        body: JSON.stringify({
          mechanicId: picked.id || undefined,
          lat: place.lat,
          lng: place.lng,
          locationLabel: town + " dealership lot",
          scheduledAt: slot,
          vehicles: payload(),
        }),
      });
      if (lines.length > 0 && lines.every((line) => isInPersonService(line.serviceType))) {
        router.push("/dealership");
        return;
      }
      router.push("/dealership/pay/" + result.batchId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the request.");
    } finally {
      setBusy(false);
    }
  }

  const count = vehicles.length;

  return (
    <main className="shell">
      <Brand href="/dealership" />
      <span className="pill" style={{ marginTop: 16, display: "inline-flex" }}>One-Time Service</span>
      <h1 style={{ marginTop: 6 }}>{step === 1 ? "Book a lot mechanic" : step === 2 ? "Mechanics near the lot" : "Confirm the lot visit"}</h1>
      <p className="muted">Add one vehicle or several. One mechanic comes for all of them, each vehicle is priced separately, and you pay once.</p>
      <WarrantyNote />
      {error ? <div className="error">{error}</div> : null}

      {step === 1 ? (
        <form className="card stack" onSubmit={(event) => { event.preventDefault(); void findMechanics(); }}>
          <TownPicker label="Lot location" value={town} onChange={setTown} />
          <button type="button" className="btn secondary block" disabled={busy} onClick={() => void useMyLocation()}>
            Use lot location
          </button>
          {vehicles.map((v, index) => (
            <div className="stack vehicle-block" key={v.key}>
              <div className="spread">
                <strong>Vehicle {index + 1}</strong>
                {count > 1 ? (
                  <button type="button" className="btn ghost" onClick={() => setVehicles(vehicles.filter((item) => item.key !== v.key))}>Remove</button>
                ) : null}
              </div>
              <label>VIN<input value={v.vin} onChange={(e) => update(v.key, { vin: e.target.value.toUpperCase() })} maxLength={17} autoCapitalize="characters" placeholder="17-character VIN" /></label>
              <label>Stock number (if no VIN)<input value={v.stockNumber} onChange={(e) => update(v.key, { stockNumber: e.target.value })} /></label>
              <div className="row">
                <label style={{ flex: 1 }}>Year<input value={v.year} onChange={(e) => update(v.key, { year: e.target.value })} inputMode="numeric" /></label>
                <label style={{ flex: 1 }}>Make<input value={v.make} onChange={(e) => update(v.key, { make: e.target.value })} /></label>
              </div>
              <label>Model<input value={v.model} onChange={(e) => update(v.key, { model: e.target.value })} /></label>
              <div className="muted" style={{ fontWeight: 800 }}>Service for this vehicle</div>
              <DiagnosticFirstOption selected={Boolean(v.diagnostic)} disabled={busy} onSelect={() => {
                if (v.diagnostic) return;
                const next = startDiagnosticFirst(v.serviceType, v.problem);
                update(v.key, { serviceType: "diagnostics", problem: next.generated, diagnostic: next });
              }} />
              <div className="chips">
                {SERVICES.map((item) => (
                  <button type="button" key={item.id} className={"chip " + (v.serviceType === item.id ? "on" : "")} onClick={() => update(v.key, {
                    serviceType: item.id,
                    ...(v.diagnostic ? { problem: leaveDiagnosticFirst(v.diagnostic, v.problem, item.id), diagnostic: undefined } : {}),
                  })}>
                    {item.label}
                  </button>
                ))}
              </div>
              <label>What does this vehicle need?
                <textarea value={v.problem} onChange={(e) => update(v.key, { problem: e.target.value })} />
              </label>
            </div>
          ))}
          <button type="button" className="btn secondary block" onClick={() => setVehicles([...vehicles, blankVehicle()])}>+ Add another vehicle</button>
          <button className="btn primary block" disabled={busy}>{busy ? "Looking…" : "See nearby mechanics"}</button>
        </form>
      ) : null}

      {step === 2 ? (
        <div className="stack">
          <MapView pins={pins} />
          {mechanics.length === 0 ? (
            <div className="card stack" id="assigning-soon">
              <strong>A mechanic is being assigned shortly</strong>
              <div className="muted">You can still send this request. Zippy will assign a mechanic.</div>
              <button type="button" className="btn primary block" onClick={() => void continueUnassigned()}>Continue to request</button>
            </div>
          ) : null}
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
              <div className="spread"><span className="muted">Tap to see the quote for {count} vehicle{count === 1 ? "" : "s"}</span></div>
            </button>
          ))}
          <button className="btn secondary block" onClick={() => setStep(1)}>Back</button>
        </div>
      ) : null}

      {step === 3 && picked && totals ? (
        <div className="stack">
          <div className="card stack">
            <strong>{picked.name}</strong>
            <div className="muted">{town} lot · {count} vehicle{count === 1 ? "" : "s"}</div>
            <label>Arrival window
              <select value={slot} onChange={(e) => setSlot(e.target.value)}>
                {slots.map((item) => <option key={item} value={item}>{when(item)}</option>)}
              </select>
            </label>
          </div>
          <div className="card split">
            {lines.map((line, index) => (
              <div className="spread" key={index}>
                <span>{line.stockNumber ? "Stock " + line.stockNumber : "VIN " + line.vin} · {line.vehicle} · {isInPersonService(line.serviceType) ? SERVICE_BY_ID[line.serviceType as ServiceId].label : line.serviceType.replaceAll("_", " ")}</span>
                <span>{isInPersonService(line.serviceType) ? "Quote in person" : line.serviceType === "key_programming" || line.serviceType === "towing" ? money(line.quote.totalCents) : <StartsAtPrice cents={line.quote.laborCents} />}</span>
              </div>
            ))}
            {lines.length > 0 && lines.every((line) => isInPersonService(line.serviceType)) ? (
              <>
                <div className="spread"><strong>Dealership total</strong><strong>Quote in person</strong></div>
                <div className="notice">No payment is needed to request an in-person quote visit. You will approve each final price before paying.</div>
              </>
            ) : (
              <>
                {lines.some((line) => isInPersonService(line.serviceType)) ? (
                  <div className="muted">Dealership totals below exclude vehicles with an in-person quote.</div>
                ) : null}
                <div className="spread"><span>Parts</span><span>Quoted after diagnosis</span></div>
                <div className="spread"><strong>Dealership total</strong><strong>{money(totals.totalCents)}</strong></div>
                <div className="spread"><span>Mechanic payout</span><span>{money(totals.mechanicPayoutCents)}</span></div>
                <div className="muted" style={{ fontSize: "0.75rem", lineHeight: 1.3 }}>Mechanic payout is based on labor and travel. Zippy buys the parts after payment.</div>
                <div className="spread"><span>User fee (25% of labor + markup)</span><span>{money(totals.platformFeeCents)}</span></div>
          <div className="muted" data-user-fee-note style={{ fontSize: "0.75rem", lineHeight: 1.3 }}>Keeps Zippy up and running.</div>
                <div className="notice">Next you can pay Zippy for all vehicles at once: scan to pay or Cash App $ZippyMechanics.</div>
              </>
            )}
          </div>
          <button className="btn primary block" disabled={busy || !slot} onClick={() => void book()}>
            {busy ? "Sending…" : lines.length > 0 && lines.every((line) => isInPersonService(line.serviceType)) ? "Request in-person quote visit" : "Continue to payment"}
          </button>
          <button className="btn secondary block" onClick={() => setStep(2)}>Back</button>
        </div>
      ) : null}

      <AppNav items={NAV} />
    </main>
  );
}
