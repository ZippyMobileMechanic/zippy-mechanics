"use client";

import { WarrantyNote } from "@/components/Warranty";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Brand } from "@/components/Brand";
import { TownPicker } from "@/components/TownPicker";
import { findTown, TOWNS } from "@/lib/catalog";
import { api, money } from "@/lib/client";
import { currentPosition, nearestTown } from "@/lib/native";

type RoadsideType = { id: string; label: string; blurb: string; battery: boolean };
type Quote = {
  priceCents: number;
  batteryCents: number;
  totalCents: number;
  platformFeeCents: number;
  mechanicPayoutCents: number;
  platformFeePercent: number;
};
type Nearby = { name: string; miles: number; rating: number; batteryPriceCents: number };

export default function RoadsidePage() {
  const router = useRouter();
  const [types, setTypes] = useState<RoadsideType[]>([]);
  const [priceCents, setPriceCents] = useState(14900);
  const [type, setType] = useState("spare_tire");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [town, setTown] = useState("");
  const [spot, setSpot] = useState("");
  const [year, setYear] = useState("");
  const [make, setMake] = useState("");
  const [model, setModel] = useState("");
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [notes, setNotes] = useState("");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [nearby, setNearby] = useState<Nearby[]>([]);
  const [nearbyCount, setNearbyCount] = useState(0);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ priceCents: number; types: RoadsideType[] }>("/api/roadside/quote")
      .then((data) => {
        setPriceCents(data.priceCents);
        setTypes(data.types);
      })
      .catch(() => undefined);
  }, []);

  const place = coords ?? (town ? findTown(town) ?? null : null);
  const locationLabel = coords
    ? "Shared location" + (spot ? " · " + spot : "") + (town ? " · near " + town : "")
    : town
      ? town + ", IL" + (spot ? " · " + spot : "")
      : "";

  useEffect(() => {
    if (!place) {
      setQuote(null);
      return;
    }
    api<{ quote: Quote; nearest: Nearby[]; nearbyCount: number }>(
      "/api/roadside/quote?lat=" + place.lat + "&lng=" + place.lng + "&type=" + type,
    )
      .then((data) => {
        setQuote(data.quote);
        setNearby(data.nearest);
        setNearbyCount(data.nearbyCount);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not price this request."));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [place?.lat, place?.lng, type]);

  async function shareLocation() {
    setError("");
    setLocating(true);
    try {
      const position = await currentPosition();
      setCoords(position);
      setTown(nearestTown(TOWNS, position.lat, position.lng).name);
    } catch (err) {
      setError((err instanceof Error ? err.message : "Could not read your location.") + " Pick your town below instead.");
    } finally {
      setLocating(false);
    }
  }

  async function submit() {
    if (!place) {
      setError("Share your location or pick your town.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await api<{ id: string }>("/api/roadside", {
        method: "POST",
        body: JSON.stringify({
          type,
          lat: place.lat,
          lng: place.lng,
          locationLabel,
          vehicleYear: Number(year),
          vehicleMake: make,
          vehicleModel: model,
          phone,
          name,
          notes,
        }),
      });
      router.push("/pay/" + result.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the request.");
    } finally {
      setBusy(false);
    }
  }

  const selected = types.find((item) => item.id === type);

  return (
    <main className="shell">
      <header className="topbar">
        <Brand />
        <Link className="btn ghost" href="/">Home</Link>
      </header>
      <div className="roadside-hero">
        <span className="pill emergency">Emergency Roadside</span>
        <h1 style={{ marginTop: 8 }}>Stuck? Help is on the way.</h1>
        <p className="muted">
          Flat {money(priceCents)} for a spare tire change, jump start, battery replacement, or 5-gallon gas delivery.
          No account needed. If anyone is hurt or you are in danger, call 911 first.
        </p>
      </div>
      {error ? <div className="error">{error}</div> : null}

      <section className="card stack" style={{ marginTop: 12 }}>
        <strong>1. What do you need?</strong>
        <div className="chips">
          {types.map((item) => (
            <button type="button" key={item.id} className={"chip " + (type === item.id ? "on" : "")} onClick={() => setType(item.id)}>
              {item.label}
            </button>
          ))}
        </div>
        {selected ? (type === "gas" ? <div><span className="pill gold-badge">FREE GAS – 5 gallons included at no cost</span></div> : <div className="muted">{selected.blurb}</div>) : null}
      </section>

      <section className="card stack" style={{ marginTop: 12 }}>
        <strong>2. Where are you?</strong>
        <button type="button" className="btn secondary block" disabled={locating} onClick={() => void shareLocation()}>
          {locating ? "Finding you…" : coords ? "Location shared ✓ (share again)" : "Share my location"}
        </button>
        <TownPicker label={coords ? "Nearest town (or pick another if you entered manually)" : "Or pick your town"} value={town || "Choose a town"} onChange={(value) => { setTown(value); setCoords(null); }} />
        <label>Cross street, address, or landmark
          <input value={spot} onChange={(e) => setSpot(e.target.value)} placeholder="e.g. I-94 westbound near exit 10" />
        </label>
      </section>

      <section className="card stack" style={{ marginTop: 12 }}>
        <strong>3. Vehicle and phone</strong>
        <div className="row">
          <label style={{ flex: 1 }}>Year<input value={year} onChange={(e) => setYear(e.target.value)} inputMode="numeric" /></label>
          <label style={{ flex: 1 }}>Make<input value={make} onChange={(e) => setMake(e.target.value)} /></label>
        </div>
        <label>Model<input value={model} onChange={(e) => setModel(e.target.value)} /></label>
        <label>Phone the mechanic can call<input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" /></label>
        <label>Your name (optional)<input value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label>Anything else? (optional)<textarea value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
      </section>

      <section className="card split" style={{ marginTop: 12 }}>
        <strong>4. Price</strong>
        <div className="spread"><span>Emergency roadside flat fee</span><span>{money(quote?.priceCents ?? priceCents)}</span></div>
        {selected?.battery ? (
          <div className="spread"><span>New battery (nearest mechanic&apos;s battery price)</span><span>{quote ? money(quote.batteryCents) : "Share location"}</span></div>
        ) : null}
        {type === "gas" ? (
          <div className="spread"><span>5 gallons of gas</span><span><span className="pill gold-badge">FREE GAS</span> {money(0)} / Free</span></div>
        ) : null}
        <div className="spread"><strong>Total</strong><strong>{money(quote?.totalCents ?? priceCents)}</strong></div>
        {quote ? (
          <>
            <div className="spread"><span>Mechanic payout</span><span>{money(quote.mechanicPayoutCents)}</span></div>
            <div className="muted" style={{ fontSize: "0.75rem", lineHeight: 1.3 }}>Mechanic payout is based on labor and travel. Zippy buys the parts after payment.</div>
            <div className="spread"><span>User fee (25% of labor + markup)</span><span>{money(quote.platformFeeCents)}</span></div>
          <div className="muted" data-user-fee-note style={{ fontSize: "0.75rem", lineHeight: 1.3 }}>Keeps Zippy up and running.</div>
          </>
        ) : null}
        {place ? (
          <div className="muted">
            {nearbyCount > 0
              ? nearbyCount + " nearby mechanic" + (nearbyCount === 1 ? "" : "s") + " can take this. After payment, the nearest are alerted and the first to accept comes to you."
              : "A mechanic is being assigned shortly. You can still request help here, and Zippy will assign a mechanic."}
          </div>
        ) : null}
        {nearby.length > 0 ? (
          <div className="muted">Nearest: {nearby.map((m) => m.name + " (" + m.miles + " mi)").join(", ")}</div>
        ) : null}
        <div className="notice">Next you pay Zippy directly: scan to pay or Cash App $ZippyMechanics. Your request is marked priority for nearby mechanics.</div>
      </section>

      <WarrantyNote />
      <button className="btn primary block" style={{ marginTop: 12 }} disabled={busy || !place} onClick={() => void submit()}>
        {busy ? "Sending…" : "Request help and continue to payment"}
      </button>
      <p className="footer-note">Already requested? <Link href="/login">Log in</Link> to track it, or keep this browser open on the tracking page.</p>
    </main>
  );
}
