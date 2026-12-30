"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { AppNav } from "@/components/AppNav";
import { Brand } from "@/components/Brand";
import { TownPicker } from "@/components/TownPicker";
import { api, money } from "@/lib/client";

type Quote = { totalCents: number; platformFeeCents: number; mechanicPayoutCents: number; platformFeePercent: number };

export default function InsurerRequestPage() {
  const router = useRouter();
  const [quote, setQuote] = useState<Quote | null>(null);
  const [claimNumber, setClaimNumber] = useState("");
  const [year, setYear] = useState("");
  const [make, setMake] = useState("");
  const [model, setModel] = useState("");
  const [vin, setVin] = useState("");
  const [town, setTown] = useState("Chicago");
  const [address, setAddress] = useState("");
  const [ownerContact, setOwnerContact] = useState("");
  const [damageNotes, setDamageNotes] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void (async () => {
      const me = await api<{ user: { role: string } | null }>("/api/me");
      if (!me.user || me.user.role !== "insurer") {
        router.replace("/login");
        return;
      }
      const data = await api<{ quote: Quote }>("/api/insurer/requests");
      setQuote(data.quote);
    })().catch(() => router.replace("/login"));
  }, [router]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await api<{ id: string }>("/api/insurer/requests", {
        method: "POST",
        body: JSON.stringify({
          claimNumber,
          vehicleYear: Number(year),
          vehicleMake: make,
          vehicleModel: model,
          vin,
          town,
          address,
          ownerContact,
          damageNotes,
          dueDate,
        }),
      });
      router.push("/pay/" + result.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit the request.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="shell">
      <Brand href="/insurer" />
      <h1 style={{ marginTop: 16 }}>New claim photo inspection</h1>
      <p className="muted">
        A nearby mobile mechanic photographs the vehicle: front, rear, both sides, four corners, VIN plate, odometer, and damage close-ups.
      </p>
      <form className="card stack" onSubmit={submit}>
        <label>Claim number<input value={claimNumber} onChange={(e) => setClaimNumber(e.target.value)} required /></label>
        <div className="row">
          <label style={{ flex: 1 }}>Year<input value={year} onChange={(e) => setYear(e.target.value)} inputMode="numeric" required /></label>
          <label style={{ flex: 1 }}>Make<input value={make} onChange={(e) => setMake(e.target.value)} required /></label>
        </div>
        <label>Model<input value={model} onChange={(e) => setModel(e.target.value)} required /></label>
        <label>VIN (if known)<input value={vin} onChange={(e) => setVin(e.target.value)} maxLength={17} /></label>
        <TownPicker label="Town where the vehicle is" value={town} onChange={setTown} />
        <label>Street address or location details<input value={address} onChange={(e) => setAddress(e.target.value)} /></label>
        <label>Vehicle owner contact (name and phone)<input value={ownerContact} onChange={(e) => setOwnerContact(e.target.value)} required /></label>
        <label>Damage notes<textarea value={damageNotes} onChange={(e) => setDamageNotes(e.target.value)} required /></label>
        <label>Due date<input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} required /></label>
        {quote ? (
          <div className="split">
            <div className="spread"><strong>Flat fee per inspection</strong><strong>{money(quote.totalCents)}</strong></div>
            <div className="spread"><span>Mechanic payout</span><span>{money(quote.mechanicPayoutCents)}</span></div>
            <div className="muted" style={{ fontSize: "0.75rem", lineHeight: 1.3 }}>Mechanic payout is based on labor and travel. Zippy buys the parts after payment.</div>
            <div className="spread"><span>User fee (25% of labor + markup)</span><span>{money(quote.platformFeeCents)}</span></div>
          <div className="muted" data-user-fee-note style={{ fontSize: "0.75rem", lineHeight: 1.3 }}>Keeps Zippy up and running.</div>
          </div>
        ) : null}
        <div className="notice">Next you pay Zippy directly: scan to pay or Cash App $ZippyMechanics. After payment, nearby mechanics can accept the inspection.</div>
        {error ? <div className="error">{error}</div> : null}
        <button className="btn primary block" disabled={busy}>{busy ? "Submitting…" : "Submit and continue to payment"}</button>
      </form>
      <AppNav items={[{ href: "/insurer", label: "Claims" }, { href: "/insurer/request", label: "New request" }]} />
    </main>
  );
}
