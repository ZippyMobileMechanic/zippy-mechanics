"use client";

import { SERVICE_BY_ID, type ServiceId } from "@/lib/catalog";
import { DiagnosticFirstOption } from "@/components/DiagnosticFirst";
import { diagnosticSubmission, leaveDiagnosticFirst, startDiagnosticFirst, type DiagnosticFirst } from "@/lib/diagnostic-first";

import { isInPersonService } from "@/lib/in-person-quotes";

import { WarrantyNote } from "@/components/Warranty";
import { StartsAtPrice } from "@/components/StartsAtPrice";

import { useRouter } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { AppNav } from "@/components/AppNav";
import { Brand } from "@/components/Brand";
import { MapView } from "@/components/MapView";
import { TownPicker } from "@/components/TownPicker";
import { mechanicOffersService, findTown, SERVICES, TOWNS } from "@/lib/catalog";
import { api, money, when } from "@/lib/client";
import { formatMiles } from "@/lib/geo";
import { currentPosition, nearestTown } from "@/lib/native";

type Vehicle = {
  id: string;
  vehicle_year: number;
  vehicle_make: string;
  vehicle_model: string;
  unit_number: string;
  plate: string;
};

type Quote = { laborCents: number; totalCents: number; platformFeeCents: number; mechanicPayoutCents: number; platformFeePercent?: number };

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

type Line = { vehicleId: string; unitNumber: string; plate: string; vehicle: string; serviceType: string; quote: Quote };
type Totals = { totalCents: number; platformFeeCents: number; mechanicPayoutCents: number; platformFeePercent: number };

const NAV = [{ href: "/fleet", label: "Fleet" }, { href: "/fleet/request", label: "Request" }];

function FleetRequest() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [town, setTown] = useState("Libertyville");
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [selected, setSelected] = useState<Record<string, { serviceType: string; problem: string; diagnostic?: DiagnosticFirst }>>({});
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
      { lat: place.lat, lng: place.lng, label: "Fleet", kind: "you" as const },
      ...mechanics.map((mechanic) => ({ lat: mechanic.lat, lng: mechanic.lng, label: mechanic.name, kind: "mechanic" as const })),
    ],
    [place, mechanics],
  );
  const items = Object.entries(selected).map(([vehicleId, value]) => ({ vehicleId, serviceType: value.serviceType, problem: diagnosticSubmission(value.diagnostic, value.problem) }));

  useEffect(() => {
    void (async () => {
      const me = await api<{ user: { role: string } | null }>("/api/me");
      if (!me.user || me.user.role !== "fleet") {
        router.replace("/login");
        return;
      }
      const [profile, list] = await Promise.all([
        api<{ profile: { city: string } | null }>("/api/fleet/profile"),
        api<{ vehicles: Vehicle[] }>("/api/fleet/vehicles"),
      ]);
      if (profile.profile?.city) setTown(profile.profile.city);
      setVehicles(list.vehicles);
      const preselect = new URLSearchParams(window.location.search).get("vehicle");
      if (preselect && list.vehicles.some((v) => v.id === preselect)) {
        setSelected({ [preselect]: { serviceType: "diagnostics", problem: "" } });
      }
    })().catch(() => router.replace("/login"));
  }, [router]);

  function toggle(id: string) {
    setSelected((current) => {
      const next = { ...current };
      if (next[id]) delete next[id];
      else next[id] = { serviceType: "diagnostics", problem: "" };
      return next;
    });
  }

  async function useMyLocation() {
    setError("");
    setBusy(true);
    try {
      const position = await currentPosition();
      setTown(nearestTown(TOWNS, position.lat, position.lng).name);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read the location.");
    } finally {
      setBusy(false);
    }
  }

  async function findMechanics() {
    setError("");
    if (items.length === 0) {
      setError("Pick at least one vehicle.");
      return;
    }
    if (items.some((item) => item.problem.trim().length < 8)) {
      setError("Describe what each selected vehicle needs in a sentence.");
      return;
    }
    setBusy(true);
    try {
      // Same nearby matching as drivers and dealerships. Keep mechanics who can do every selected service.
      const data = await api<{ mechanics: Mechanic[]; openSlots?: string[] }>("/api/mechanics?lat=" + place.lat + "&lng=" + place.lng + "&service=other");
      setOpenSlots(data.openSlots ?? []);
      const services = [...new Set(items.map((item) => item.serviceType))];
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
        api<{ lines: Line[]; totals: Totals }>("/api/fleet/requests", {
          method: "POST",
          body: JSON.stringify({ preview: true, mechanicId: mechanic.id, lat: place.lat, lng: place.lng, items }),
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

  /** Nobody approved covers this location for every selected service: continue without picking a mechanic. Zippy assigns one. */
  async function continueUnassigned() {
    setError("");
    try {
      const preview = await api<{ lines: Line[]; totals: Totals }>("/api/fleet/requests", {
        method: "POST",
        body: JSON.stringify({ preview: true, lat: place.lat, lng: place.lng, items }),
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
      const result = await api<{ batchId: string }>("/api/fleet/requests", {
        method: "POST",
        body: JSON.stringify({
          mechanicId: picked.id || undefined,
          lat: place.lat,
          lng: place.lng,
          locationLabel: town + " fleet location",
          scheduledAt: slot,
          items,
        }),
      });
      if (lines.length > 0 && lines.every((line) => isInPersonService(line.serviceType))) {
        router.push("/fleet");
        return;
      }
      router.push("/fleet/pay/" + result.batchId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the request.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="shell">
      <Brand href="/fleet" />
      <h1 style={{ marginTop: 16 }}>{step === 1 ? "Request fleet service" : step === 2 ? "Mechanics near the fleet" : "Confirm the fleet visit"}</h1>
      <p className="muted">Pick one or several vehicles. One mechanic comes for all of them, and you pay once.</p>
      <WarrantyNote />
      {error ? <div className="error">{error}</div> : null}

      {step === 1 ? (
        <form className="card stack" onSubmit={(event) => { event.preventDefault(); void findMechanics(); }}>
          <TownPicker label="Where the vehicles are" value={town} onChange={setTown} />
          <button type="button" className="btn secondary block" disabled={busy} onClick={() => void useMyLocation()}>Use my location</button>
          <strong>Vehicles ({items.length} selected)</strong>
          {vehicles.length === 0 ? <div className="muted">Add vehicles on the fleet desk first.</div> : null}
          {vehicles.map((vehicle) => {
            const pickedVehicle = selected[vehicle.id];
            return (
              <div className="stack" key={vehicle.id} style={{ borderTop: "1px solid rgba(212, 175, 55, 0.3)", paddingTop: 8 }}>
                <label className="row">
                  <input type="checkbox" checked={Boolean(pickedVehicle)} onChange={() => toggle(vehicle.id)} style={{ width: 20 }} />
                  <span>
                    <strong>{vehicle.unit_number ? "Unit " + vehicle.unit_number + " · " : ""}{vehicle.vehicle_year} {vehicle.vehicle_make} {vehicle.vehicle_model}</strong>
                    {vehicle.plate ? <span className="muted"> · {vehicle.plate}</span> : null}
                  </span>
                </label>
                {pickedVehicle ? (
                  <>
                    <DiagnosticFirstOption selected={Boolean(pickedVehicle.diagnostic)} disabled={busy} onSelect={() => {
                      if (pickedVehicle.diagnostic) return;
                      const next = startDiagnosticFirst(pickedVehicle.serviceType, pickedVehicle.problem);
                      setSelected({ ...selected, [vehicle.id]: { ...pickedVehicle, serviceType: "diagnostics", problem: next.generated, diagnostic: next } });
                    }} />
                    <div className="chips">
                      {SERVICES.map((service) => (
                        <button type="button" key={service.id} className={"chip " + (pickedVehicle.serviceType === service.id ? "on" : "")}
                          onClick={() => setSelected({ ...selected, [vehicle.id]: {
                            ...pickedVehicle,
                            serviceType: service.id,
                            ...(pickedVehicle.diagnostic ? { problem: leaveDiagnosticFirst(pickedVehicle.diagnostic, pickedVehicle.problem, service.id), diagnostic: undefined } : {}),
                          } })}>
                          {service.label}
                        </button>
                      ))}
                    </div>
                    <label>What does this vehicle need?
                      <textarea value={pickedVehicle.problem} onChange={(e) => setSelected({ ...selected, [vehicle.id]: { ...pickedVehicle, problem: e.target.value } })} />
                    </label>
                  </>
                ) : null}
              </div>
            );
          })}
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
              <div className="spread"><span className="muted">Tap to see the quote for {items.length} vehicle{items.length === 1 ? "" : "s"}</span></div>
            </button>
          ))}
          <button className="btn secondary block" onClick={() => setStep(1)}>Back</button>
        </div>
      ) : null}

      {step === 3 && picked && totals ? (
        <div className="stack">
          <div className="card stack">
            <strong>{picked.name}</strong>
            <div className="muted">{town} · {items.length} vehicle{items.length === 1 ? "" : "s"}</div>
            <label>Arrival window
              <select value={slot} onChange={(e) => setSlot(e.target.value)}>
                {slots.map((item) => <option key={item} value={item}>{when(item)}</option>)}
              </select>
            </label>
          </div>
          <div className="card split">
            {lines.map((line) => (
              <div className="spread" key={line.vehicleId}>
                <span>{line.unitNumber ? "Unit " + line.unitNumber : line.plate} · {line.vehicle} · {isInPersonService(line.serviceType) ? SERVICE_BY_ID[line.serviceType as ServiceId].label : line.serviceType.replaceAll("_", " ")}</span>
                <span>{isInPersonService(line.serviceType) ? "Quote in person" : line.serviceType === "key_programming" || line.serviceType === "towing" ? money(line.quote.totalCents) : <StartsAtPrice cents={line.quote.laborCents} />}</span>
              </div>
            ))}
            {lines.length > 0 && lines.every((line) => isInPersonService(line.serviceType)) ? (
              <>
                <div className="spread"><strong>Fleet total</strong><strong>Quote in person</strong></div>
                <div className="notice">No payment is needed to request an in-person quote visit. You will approve each final price before paying.</div>
              </>
            ) : (
              <>
                {lines.some((line) => isInPersonService(line.serviceType)) ? (
                  <div className="muted">Fleet totals below exclude vehicles with an in-person quote.</div>
                ) : null}
                <div className="spread"><span>Parts</span><span>Quoted after diagnosis</span></div>
                <div className="spread"><strong>Fleet total</strong><strong>{money(totals.totalCents)}</strong></div>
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

export default function FleetRequestPage() {
  return (
    <Suspense>
      <FleetRequest />
    </Suspense>
  );
}
