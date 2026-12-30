"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Brand } from "@/components/Brand";
import { VinScanPanel, type VinJob } from "@/components/VinScanner";
import { ObdScannerPanel } from "@/components/ObdScannerPanel";
import { DtcExplanations } from "@/components/DtcExplanations";
import type { ObdScanResult } from "@/lib/obd-ble";
import { api, money, when } from "@/lib/client";
import { nearbyPartsStoresUrl, partsSearchQuery, storeLinks } from "@/lib/parts-links";

type Dtc = { code: string; description: string; parts: string[]; known: boolean; system: string };
type Part = { key: string; code: string; name: string; store: string; productUrl: string; cost: string; markupPercent: number };
type Data = {
  job: {
    id: string; mechanic_is_owner?: boolean; status: string; editable: boolean; customer_name: string; problem: string; location_label: string; lat: number; lng: number;
    vehicle_year: number; vehicle_make: string; vehicle_model: string; scanned_vin: string; vin_decoded: boolean;
    quote_labor_cents: number; quote_travel_cents: number; quote_parts_cents: number; quote_total_cents: number;
    is_in_person_quote?: boolean; in_person_quote_status?: string;
    mechanic_payout_cents: number; platform_fee_cents: number; payment_status: string; service_parts_cents: number; service_base_total_cents: number | null;
  } & VinJob;
  vehicle: { vin: string; year: string; make: string; model: string; trim: string; engine: string; source: string; needsManual: boolean };
  steps: { vin: boolean; scanner: boolean; battery: boolean; codes: boolean };
  unlockedStep: number;
  scanner: { name: string; diagnosisAt: string | null };
  battery: { voltage: number | null; ccaMeasured: number | null; ccaRated: number | null; result: string; testedAt: string | null };
  codes: Dtc[];
  codesSavedAt: string | null;
  parts: { id: string; code: string; name: string; store: string; productUrl: string; costCents: number; markupPercent: number; customerPriceCents: number }[];
  partsFinalizedAt: string | null;
  defaultMarkupPercent: number;
  payoutPercent: number;
  partsQuote: {
    status: "none" | "draft" | "sent" | "approved" | "declined" | "paid";
    mechanicLabel: string;
    declineNote: string;
    revision: number;
    paymentPendingConfirmation: boolean;
    paid: boolean;
  } | null;
};

const SCANNERS = ["Zippy AI Scanner", "Autel", "Launch", "Snap-on", "Innova", "BlueDriver", "Foxwell", "Bosch", "TOPDON", "OBDLink"];
const STORES = ["AutoZone", "O'Reilly Auto Parts", "Advance Auto Parts", "NAPA", "Amazon", "Other"];
const QUICK_MARKUPS = [0, 10, 20, 30, 40, 50];
const STEP_TITLES = ["Scan VIN", "Connect scanner and run diagnosis", "Battery test", "Enter diagnostic codes", "Parts lookup and markup"];

function cents(cost: string): number {
  const n = Number(String(cost).replace(/[$,\s]/g, ""));
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : 0;
}
function price(cost: string, markup: number): number {
  return Math.round(cents(cost) * (1 + (Number.isFinite(markup) ? markup : 0) / 100));
}
let keySeq = 0;
const newKey = () => "p" + ++keySeq + "-" + Math.random().toString(36).slice(2, 7);

export default function ServiceModePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [data, setData] = useState<Data | null>(null);
  const [jobFull, setJobFull] = useState<VinJob | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<number | null>(null);

  // step 1 manual fallback
  const [mv, setMv] = useState({ year: "", make: "", model: "", engine: "", trim: "" });
  // step 2
  const [connected, setConnected] = useState(false);
  const [diagnosed, setDiagnosed] = useState(false);
  const [scanner, setScanner] = useState("");
  // step 3
  const [voltage, setVoltage] = useState("");
  const [ccaM, setCcaM] = useState("");
  const [ccaR, setCcaR] = useState("");
  const [battResult, setBattResult] = useState("");
  // step 4
  const [codeInput, setCodeInput] = useState("");
  // Zippy AI Scanner (Bluetooth OBD-II) results
  const [obd, setObd] = useState<ObdScanResult | null>(null);
  const [obdVin, setObdVin] = useState<{ vin: string; seq: number } | null>(null);
  const [obdFilled, setObdFilled] = useState<string[]>([]);
  const [codes, setCodes] = useState<string[]>([]);
  const [noCodes, setNoCodes] = useState(false);
  // step 5
  const [parts, setParts] = useState<Part[]>([]);
  const [partsDirty, setPartsDirty] = useState(false);

  const apply = useCallback((d: Data, resetForms: boolean) => {
    setData(d);
    if (!resetForms) return;
    setScanner(d.scanner.name || "");
    setConnected(Boolean(d.scanner.diagnosisAt));
    setDiagnosed(Boolean(d.scanner.diagnosisAt));
    if (d.battery.testedAt) {
      setVoltage(d.battery.voltage !== null ? String(d.battery.voltage) : "");
      setCcaM(d.battery.ccaMeasured !== null ? String(d.battery.ccaMeasured) : "");
      setCcaR(d.battery.ccaRated !== null ? String(d.battery.ccaRated) : "");
      setBattResult(d.battery.result);
    }
    setCodes(d.codes.map((c) => c.code));
    setNoCodes(Boolean(d.codesSavedAt) && d.codes.length === 0);
    setParts(d.parts.map((p) => ({ key: newKey(), code: p.code, name: p.name, store: p.store, productUrl: p.productUrl, cost: (p.costCents / 100).toFixed(2), markupPercent: p.markupPercent })));
    setPartsDirty(false);
    setMv({ year: d.vehicle.year || String(d.job.vehicle_year || ""), make: d.vehicle.make || d.job.vehicle_make || "", model: d.vehicle.model || d.job.vehicle_model || "", engine: d.vehicle.engine || "", trim: d.vehicle.trim || "" });
  }, []);

  const load = useCallback(async (resetForms = true) => {
    const d = await api<Data>(`/api/jobs/${id}/service`);
    const j = await api<{ job: VinJob }>(`/api/jobs/${id}`);
    setJobFull(j.job);
    apply(d, resetForms);
    return d;
  }, [id, apply]);

  useEffect(() => {
    void load().catch((err) => {
      if (err instanceof Error && /accept/.test(err.message)) setError(err.message);
      else router.replace("/login");
    });
  }, [load, router]);

  async function send(body: Record<string, unknown>, ok: string) {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const d = await api<Data>(`/api/jobs/${id}/service`, { method: "POST", body: JSON.stringify(body) });
      apply(d, true);
      setNotice(ok);
      setOpen(null);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  const codeInfos = useMemo(() => data?.codes ?? [], [data]);

  function onObdResult(r: ObdScanResult) {
    setObd(r);
    const filled: string[] = [];
    if (r.vin) {
      if (!data?.job.scanned_vin) {
        setObdVin((prev) => ({ vin: r.vin, seq: (prev?.seq ?? 0) + 1 }));
        filled.push("VIN " + r.vin + " (check it and tap Confirm this vehicle in step 1)");
      } else if (data.job.scanned_vin !== r.vin) {
        filled.push("VIN " + r.vin + " does not match the VIN already confirmed (" + data.job.scanned_vin + ")");
      } else {
        filled.push("VIN matches the confirmed VIN");
      }
    }
    setConnected(true);
    setDiagnosed(true);
    setScanner((prev) => prev || "Zippy AI Scanner");
    filled.push("scanner diagnosis (step 2)");
    if (r.voltage !== null) {
      setVoltage(r.voltage.toFixed(1));
      filled.push("battery voltage " + r.voltage.toFixed(1) + " V (step 3; still enter the CCA readings)");
    }
    const all = [...r.stored, ...r.pending, ...r.permanent].filter((c, i, arr) => arr.indexOf(c) === i);
    if (all.length) {
      setCodes((prev) => [...prev, ...all.filter((c) => !prev.includes(c))]);
      setNoCodes(false);
      filled.push(all.length + " code" + (all.length === 1 ? "" : "s") + " (step 4)");
    } else {
      filled.push("no codes reported");
    }
    setObdFilled(filled);
  }

  const obdCodes = obd ? [
    ...obd.stored.map((code) => ({ code, kinds: ["stored"] })),
    ...obd.pending.filter((c) => !obd.stored.includes(c)).map((code) => ({ code, kinds: ["pending"] })),
    ...obd.permanent.filter((c) => !obd.stored.includes(c) && !obd.pending.includes(c)).map((code) => ({ code, kinds: ["permanent"] })),
  ] : [];

  if (!data) return <main className="shell service-mode"><p>{error || "Loading Service mode…"}</p>{error ? <Link className="btn secondary" href={`/mechanic/jobs/${id}`}>Back to job</Link> : null}</main>;

  const { steps, unlockedStep, job } = data;
  const editable = job.editable;
  const quote = data?.partsQuote ?? null;
  const quoteStatus = quote?.status ?? "none";
  const quoteLocked = ["sent", "approved", "paid"].includes(quoteStatus);
  const partsEditable = editable && !quoteLocked;
  const payoutPercent = data?.job.mechanic_is_owner ? 0 : data?.payoutPercent && data.payoutPercent > 0 ? data.payoutPercent : 75;
  const done = [steps.vin, steps.scanner, steps.battery, steps.codes, Boolean(data.partsFinalizedAt)];
  const current = open ?? Math.min(unlockedStep, 5);
  const vehicleLabel = [data.vehicle.year, data.vehicle.make, data.vehicle.model].filter(Boolean).join(" ");
  const query = (part: string) => partsSearchQuery(data.vehicle, part);

  function addCode() {
    const pieces = codeInput.split(/[\s,;]+/).map((s) => s.trim()).filter(Boolean);
    if (!pieces.length) return;
    setCodes((prev) => {
      const next = [...prev];
      for (const p of pieces) {
        const c = p.toUpperCase();
        if (!next.includes(c)) next.push(c);
      }
      return next;
    });
    setNoCodes(false);
    setCodeInput("");
  }

  function addPart(code: string, name: string) {
    setParts((prev) => [...prev, { key: newKey(), code, name, store: "", productUrl: "", cost: "", markupPercent: data?.defaultMarkupPercent ?? 30 }]);
    setPartsDirty(true);
  }
  function updatePart(key: string, patch: Partial<Part>) {
    setParts((prev) => prev.map((p) => (p.key === key ? { ...p, ...patch } : p)));
    setPartsDirty(true);
  }
  function removePart(key: string) {
    setParts((prev) => prev.filter((p) => p.key !== key));
    setPartsDirty(true);
  }

  const partsPayload = () => parts.map((p) => ({ code: p.code, name: p.name, store: p.store, productUrl: p.productUrl, cost: p.cost, markupPercent: p.markupPercent }));
  const costTotal = parts.reduce((s, p) => s + cents(p.cost), 0);
  const priceTotal = parts.reduce((s, p) => s + price(p.cost, p.markupPercent), 0);
  const baseTotal = job.service_base_total_cents ?? job.quote_total_cents;

  function stepHeader(n: number) {
    const unlocked = n <= unlockedStep || (n === 5 && unlockedStep >= 5);
    const isDone = done[n - 1];
    return (
      <button
        type="button"
        className={`service-step-head ${isDone ? "done" : ""} ${current === n ? "current" : ""}`}
        disabled={!unlocked}
        onClick={() => setOpen(current === n ? -1 : n)}
        data-step={n}
        data-step-state={isDone ? "done" : unlocked ? "open" : "locked"}
      >
        <span className="service-step-num">{isDone ? "✓" : unlocked ? n : "🔒"}</span>
        <span className="service-step-title">{STEP_TITLES[n - 1]}</span>
        <span className="muted service-step-state">{isDone ? "Done" : unlocked ? "To do" : "Locked"}</span>
      </button>
    );
  }

  return (
    <main className="shell service-mode">
      <header className="topbar">
        <Brand href={job.mechanic_is_owner ? "/admin" : "/mechanic"} />
        <Link className="btn secondary" href={`/mechanic/jobs/${id}`}>Back to job</Link>
      </header>
      <h1 style={{ marginTop: 16 }}>Service mode</h1>
      <p className="muted">{job.customer_name} · {job.vehicle_year} {job.vehicle_make} {job.vehicle_model} · {job.location_label}</p>
      <p className="muted">{job.problem}</p>
      {!editable ? <div className="notice">This job is finished, so Service mode is read-only.</div> : null}
      {error ? <div className="error" role="alert">{error}</div> : null}
      {notice ? <div className="notice" data-service-notice>{notice}</div> : null}

      <ol className="service-progress" aria-label="Service mode progress">
        {STEP_TITLES.map((t, i) => (
          <li key={t} className={done[i] ? "done" : i + 1 <= unlockedStep ? "open" : "locked"} title={t}>{done[i] ? "✓" : i + 1}</li>
        ))}
      </ol>

      {editable ? (
        <div className="stack" style={{ marginTop: 10 }} data-obd-service>
          <ObdScannerPanel onResult={onObdResult} compact />
          <p className="muted" style={{ margin: 0, fontSize: "0.88rem" }}>
            Optional: connect the Zippy AI Scanner to fill the VIN, scanner diagnosis, battery voltage and codes. You can still do every step by hand.
          </p>
          {obd ? (
            <div className="card stack" data-obd-filled>
              <strong>Scanner read complete</strong>
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {obdFilled.map((f) => <li key={f}>Filled: {f}</li>)}
              </ul>
              {obd.stored.length || obd.pending.length || obd.permanent.length ? (
                <div className="muted">
                  Stored: {obd.stored.join(", ") || "none"} · Pending: {obd.pending.join(", ") || "none"} · Permanent: {obd.permanent.join(", ") || "none"}
                </div>
              ) : null}
              <DtcExplanations codes={obdCodes} showBook={false} />
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Step 1 */}
      <section className="card service-step" data-service-step="1">
        {stepHeader(1)}
        {current === 1 ? (
          <div className="stack" style={{ marginTop: 10 }}>
            {jobFull && !job.scanned_vin ? (
              editable ? (
                <VinScanPanel jobId={id} job={jobFull} obdVin={obdVin} onSaved={async () => { await load(); }} />
              ) : <div className="muted">No VIN was scanned for this job.</div>
            ) : null}
            {job.scanned_vin ? (
              <div className={`notice ${job.vin_mismatch ? "vin-mismatch" : "vin-ok"}`}>
                <strong>VIN: {job.scanned_vin}</strong>
                <div>
                  {vehicleLabel || "Vehicle details not available"}
                  {data.vehicle.trim ? " " + data.vehicle.trim : ""}
                  {data.vehicle.engine ? " · " + data.vehicle.engine : ""}
                  {data.vehicle.source === "manual" ? " · entered manually" : data.vehicle.source === "nhtsa" ? " · decoded by NHTSA" : ""}
                </div>
                {job.vin_mismatch ? <div className="vin-mismatch-text"><strong>⚠ Vehicle mismatch:</strong> {job.vin_mismatch_note}</div> : null}
              </div>
            ) : null}
            {job.scanned_vin && data.vehicle.needsManual ? (
              <div className="stack" data-manual-vehicle>
                <div className="notice">The VIN lookup didn&apos;t return the full vehicle. Enter the year, make and model to continue.</div>
                <div className="service-grid">
                  <label>Year<input inputMode="numeric" value={mv.year} onChange={(e) => setMv({ ...mv, year: e.target.value })} /></label>
                  <label>Make<input value={mv.make} onChange={(e) => setMv({ ...mv, make: e.target.value })} /></label>
                  <label>Model<input value={mv.model} onChange={(e) => setMv({ ...mv, model: e.target.value })} /></label>
                  <label>Engine (optional)<input value={mv.engine} onChange={(e) => setMv({ ...mv, engine: e.target.value })} placeholder="2.4L 4-cyl" /></label>
                  <label>Trim (optional)<input value={mv.trim} onChange={(e) => setMv({ ...mv, trim: e.target.value })} /></label>
                </div>
                {editable ? <button className="btn primary block" disabled={busy} onClick={() => void send({ action: "vehicle", ...mv }, "Vehicle saved.")}>Save vehicle</button> : null}
              </div>
            ) : null}
            {steps.vin ? <button className="btn secondary block" onClick={() => setOpen(null)}>Continue</button> : null}
          </div>
        ) : null}
      </section>

      {/* Step 2 */}
      <section className="card service-step" data-service-step="2">
        {stepHeader(2)}
        {current === 2 && unlockedStep >= 2 ? (
          <div className="stack" style={{ marginTop: 10 }}>
            <label className="service-check"><input type="checkbox" checked={connected} disabled={!editable} onChange={(e) => setConnected(e.target.checked)} /> OBD-II scanner is connected to the vehicle</label>
            <div>
              <div className="muted">Scanner used</div>
              <div className="chips">
                {SCANNERS.map((s) => <button type="button" key={s} className={`chip ${scanner === s ? "on" : ""}`} disabled={!editable} onClick={() => setScanner(s)}>{s}</button>)}
              </div>
              <input value={scanner} disabled={!editable} onChange={(e) => setScanner(e.target.value)} placeholder="Or type the scanner name" aria-label="Scanner used" style={{ marginTop: 8 }} />
            </div>
            <label className="service-check"><input type="checkbox" checked={diagnosed} disabled={!editable} onChange={(e) => setDiagnosed(e.target.checked)} /> Diagnosis run (codes read and checked)</label>
            {data.scanner.diagnosisAt ? <div className="muted">Diagnosis recorded {when(data.scanner.diagnosisAt)} · {data.scanner.name}</div> : null}
            {editable ? (
              <button className="btn primary block" disabled={busy || !connected || !diagnosed || scanner.trim().length < 2} onClick={() => void send({ action: "scanner", connected, diagnosed, scanner }, "Scanner diagnosis saved.")}>
                {data.scanner.diagnosisAt ? "Update scanner diagnosis" : "Save scanner diagnosis"}
              </button>
            ) : null}
          </div>
        ) : null}
      </section>

      {/* Step 3 */}
      <section className="card service-step" data-service-step="3">
        {stepHeader(3)}
        {current === 3 && unlockedStep >= 3 ? (
          <div className="stack" style={{ marginTop: 10 }}>
            <div className="muted">Required. Test the battery and record the results.</div>
            <div className="service-grid">
              <label>Resting voltage (V)<input inputMode="decimal" value={voltage} disabled={!editable} onChange={(e) => setVoltage(e.target.value)} placeholder="12.6" /></label>
              <label>CCA measured<input inputMode="numeric" value={ccaM} disabled={!editable} onChange={(e) => setCcaM(e.target.value)} placeholder="520" /></label>
              <label>CCA rated<input inputMode="numeric" value={ccaR} disabled={!editable} onChange={(e) => setCcaR(e.target.value)} placeholder="650" /></label>
            </div>
            <div>
              <div className="muted">Battery result</div>
              <div className="chips">
                {[["good", "Good"], ["charge", "Charge"], ["replace", "Replace"]].map(([v, l]) => (
                  <button type="button" key={v} className={`chip ${battResult === v ? "on" : ""}`} disabled={!editable} onClick={() => setBattResult(v)}>{l}</button>
                ))}
              </div>
            </div>
            {data.battery.testedAt ? <div className="muted">Battery test recorded {when(data.battery.testedAt)}</div> : null}
            {editable ? (
              <button className="btn primary block" disabled={busy} onClick={() => void send({ action: "battery", voltage: Number(voltage), ccaMeasured: Number(ccaM), ccaRated: Number(ccaR), result: battResult }, "Battery test saved.")}>
                {data.battery.testedAt ? "Update battery test" : "Save battery test"}
              </button>
            ) : null}
          </div>
        ) : null}
      </section>

      {/* Step 4 */}
      <section className="card service-step" data-service-step="4">
        {stepHeader(4)}
        {current === 4 && unlockedStep >= 4 ? (
          <div className="stack" style={{ marginTop: 10 }}>
            {editable ? (
              <div className="row" style={{ alignItems: "flex-end" }}>
                <label style={{ flex: 1 }}>Diagnostic code (DTC)
                  <input value={codeInput} onChange={(e) => setCodeInput(e.target.value)} placeholder="P0420" autoCapitalize="characters"
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addCode(); } }} />
                </label>
                <button type="button" className="btn secondary" onClick={addCode}>Add code</button>
              </div>
            ) : null}
            {codes.length ? (
              <div className="chips" data-code-chips>
                {codes.map((c) => (
                  <span className="chip on" key={c}>{c}{editable ? <button type="button" className="linklike" aria-label={"Remove " + c} onClick={() => setCodes(codes.filter((x) => x !== c))} style={{ marginLeft: 6 }}>✕</button> : null}</span>
                ))}
              </div>
            ) : <div className="muted">No codes added yet.</div>}
            {codeInfos.length && data.codesSavedAt ? (
              <ul className="service-codes">
                {codeInfos.map((c) => <li key={c.code}><strong>{c.code}</strong> · {c.description}<div className="muted">Likely parts: {c.parts.join(", ")}</div></li>)}
              </ul>
            ) : null}
            {codes.length ? (
              <details className="dtc-details">
                <summary>Plain-English explanations of these codes</summary>
                <DtcExplanations codes={codes.map((code) => ({ code }))} showBook={false} />
              </details>
            ) : null}
            {editable ? (
              <>
                <label className="service-check"><input type="checkbox" checked={noCodes} onChange={(e) => { setNoCodes(e.target.checked); if (e.target.checked) setCodes([]); }} /> No codes stored in the vehicle</label>
                <button className="btn primary block" disabled={busy || (codes.length === 0 && !noCodes)} onClick={() => void send({ action: "codes", codes: noCodes ? [] : codes }, "Diagnostic codes saved.")}>Save codes</button>
              </>
            ) : null}
          </div>
        ) : null}
      </section>

      {/* Step 5 */}
      <section className="card service-step" data-service-step="5">
        {stepHeader(5)}
        {unlockedStep < 5 ? <div className="muted" style={{ marginTop: 8 }}>Parts lookup unlocks after the VIN scan, scanner diagnosis, battery test and diagnostic codes.</div> : null}
        {current === 5 && unlockedStep >= 5 ? (
          <div className="stack" style={{ marginTop: 10 }} data-parts-section>
            <div className="spread">
              <div><strong>{vehicleLabel}</strong>{data.vehicle.engine ? <span className="muted"> · {data.vehicle.engine}</span> : null}</div>
              <a className="btn secondary" target="_blank" rel="noopener noreferrer" href={nearbyPartsStoresUrl({ lat: job.lat, lng: job.lng, label: job.location_label })}>Nearby parts stores</a>
            </div>
            <div className="muted">Store buttons open each store&apos;s search for this vehicle and part. Prices and stock are not pulled in; type the cost you find.</div>

            {codeInfos.length === 0 ? <div className="notice">No codes stored. You can still add a part by name below.</div> : null}
            {codeInfos.map((c) => (
              <div className="service-code card" key={c.code} data-code-card={c.code}>
                <div><strong>{c.code}</strong> · {c.description}</div>
                <div className="muted">Likely parts{c.known ? "" : " (not in the common code list)"}:</div>
                {c.parts.map((part) => (
                  <div className="service-suggest" key={part}>
                    <div className="spread">
                      <span>{part}</span>
                      {partsEditable && !/^diagnose further/i.test(part) ? <button type="button" className="btn secondary" onClick={() => addPart(c.code, part)}>Add part</button> : null}
                    </div>
                    <div className="service-stores">
                      {storeLinks(query(part)).map((l) => (
                        <a key={l.store} className="chip" target="_blank" rel="noopener noreferrer" href={l.url}>{l.store}</a>
                      ))}
                    </div>
                  </div>
                ))}
                {partsEditable ? <button type="button" className="linklike" onClick={() => addPart(c.code, "")}>Add a different part for {c.code}</button> : null}
              </div>
            ))}
            {partsEditable && codeInfos.length === 0 ? <button type="button" className="btn secondary" onClick={() => addPart("", "")}>Add a part</button> : null}

            {parts.length ? (
              <div className="stack" data-parts-list>
                <h2 style={{ margin: "6px 0 0" }}>Parts and markup</h2>
                {parts.map((p) => {
                  const c = cents(p.cost);
                  const cp = price(p.cost, p.markupPercent);
                  return (
                    <div className="service-part" key={p.key} data-part-row>
                      <div className="service-grid">
                        <label>Part<input value={p.name} disabled={!partsEditable} onChange={(e) => updatePart(p.key, { name: e.target.value })} /></label>
                        <label>Code
                          <select value={p.code} disabled={!partsEditable} onChange={(e) => updatePart(p.key, { code: e.target.value })}>
                            <option value="">No code</option>
                            {codeInfos.map((ci) => <option key={ci.code} value={ci.code}>{ci.code}</option>)}
                          </select>
                        </label>
                        <label>Store
                          <select value={STORES.includes(p.store) || p.store === "" ? p.store : "Other"} disabled={!partsEditable} onChange={(e) => updatePart(p.key, { store: e.target.value })}>
                            <option value="">Pick a store</option>
                            {STORES.map((s) => <option key={s} value={s}>{s}</option>)}
                          </select>
                        </label>
                        <label>Part cost ($)<input inputMode="decimal" value={p.cost} disabled={!partsEditable} onChange={(e) => updatePart(p.key, { cost: e.target.value })} placeholder="0.00" /></label>
                        <label>Product link (optional)<input value={p.productUrl} disabled={!partsEditable} onChange={(e) => updatePart(p.key, { productUrl: e.target.value })} placeholder="https://" /></label>
                      </div>
                      {p.name.trim().length >= 2 ? (
                        <div className="service-stores">
                          {storeLinks(query(p.name)).map((l) => <a key={l.store} className="chip" target="_blank" rel="noopener noreferrer" href={l.url}>{l.store}</a>)}
                        </div>
                      ) : null}
                      <div>
                        <div className="muted">Markup %</div>
                        <div className="chips">
                          {QUICK_MARKUPS.map((m) => <button type="button" key={m} className={`chip ${Number(p.markupPercent) === m ? "on" : ""}`} disabled={!partsEditable} onClick={() => updatePart(p.key, { markupPercent: m })}>{m}%</button>)}
                          <input className="service-markup-input" inputMode="decimal" aria-label="Markup percent" value={String(p.markupPercent)} disabled={!partsEditable}
                            onChange={(e) => updatePart(p.key, { markupPercent: e.target.value === "" ? 0 : Number(e.target.value) })} />
                        </div>
                      </div>
                      <div className="split">
                        <div className="spread"><span>Part cost</span><span>{money(c)}</span></div>
                        <div className="spread"><span>Markup {p.markupPercent}%</span><span>{money(cp - c)}</span></div>
                        <div className="spread"><span>Customer price</span><strong>{money(cp)}</strong></div>
                      </div>
                      {partsEditable ? <button type="button" className="btn ghost" onClick={() => removePart(p.key)}>Remove part</button> : null}
                    </div>
                  );
                })}
                <div className="split" data-parts-totals>
                  <div className="spread"><span>Total part cost</span><span>{money(costTotal)}</span></div>
                  <div className="spread"><span>Total markup</span><span>{money(priceTotal - costTotal)}</span></div>
                  <div className="spread"><span>Customer parts total</span><strong>{money(priceTotal)}</strong></div>
                </div>
              </div>
            ) : null}

            <div className="split" data-job-totals>
              <div className="spread"><span>Job total before Service mode parts</span><span>{job.is_in_person_quote && !["sent", "approved"].includes(job.in_person_quote_status ?? "") ? "Quote in person" : money(baseTotal)}</span></div>
              <div className="spread"><span>Service mode parts (customer price)</span><span>{money(priceTotal)}</span></div>
              <div className="spread"><span>New job total</span><strong>{job.is_in_person_quote && !["sent", "approved"].includes(job.in_person_quote_status ?? "") ? "Quote in person" : money(baseTotal + priceTotal)}</strong></div>
              {job.mechanic_is_owner ? (
                <div className="muted">Zippy is working this job directly. The customer pays Zippy directly, and no mechanic payout is owed.</div>
              ) : <>
              <div className="split" data-parts-split-preview>
                <div className="spread"><span>Your part cost, reimbursed in full</span><span>{money(costTotal)}</span></div>
                <div className="spread"><span>Your share of the markup ({payoutPercent}%)</span><span>{money(Math.round(((priceTotal - costTotal) * payoutPercent) / 100))}</span></div>
                <div className="spread"><span>Zippy share of the markup</span><span>{money(priceTotal - costTotal - Math.round(((priceTotal - costTotal) * payoutPercent) / 100))}</span></div>
                <div className="spread"><span>Your parts earnings</span><strong>{money(costTotal + Math.round(((priceTotal - costTotal) * payoutPercent) / 100))}</strong></div>
              </div>
              <div className="muted">You are reimbursed the full part cost. The parts markup is split by your tier, the same as labor. Parts count toward your earnings once the customer approves the quote and pays Zippy.</div>
              </>}
              {data.partsFinalizedAt ? <div className="muted">Estimate saved {when(data.partsFinalizedAt)}{partsDirty ? " · unsaved changes" : ""}</div> : null}
            </div>
            <div className={"card stack parts-quote-status" + (quoteStatus === "paid" ? " paid" : "")} data-parts-quote-status={quoteStatus}>
              <div className="spread">
                <strong>Parts quote</strong>
                <span className={"pill " + (quoteStatus === "paid" ? "mint" : "gold-badge")} data-mechanic-quote-label>{quote?.mechanicLabel ?? "No parts quote yet"}</span>
              </div>
              {quote?.declineNote ? <div className="muted">Customer note: {quote.declineNote}</div> : null}
              {quoteStatus === "paid" ? (
                <div className="notice">Zippy received the customer&apos;s parts payment. You can buy the parts.</div>
              ) : (
                <div className="notice" data-parts-warning><strong>Do not buy parts yet.</strong> Wait until this says &quot;Paid – OK to buy parts&quot;. The customer must approve the quote and pay Zippy first.</div>
              )}
              <div className="notice" data-no-collect>Do not collect payment. Customers pay Zippy directly.</div>
              {editable && ["draft", "declined"].includes(quoteStatus) && data.partsFinalizedAt ? (
                <button className="btn primary block" disabled={busy || partsDirty || parts.length === 0}
                  onClick={() => void send({ action: "send_quote" }, "Parts quote sent to the customer.")}>
                  {quoteStatus === "declined" || (quote?.revision ?? 0) > 0 ? "Resend parts quote to customer" : "Send parts quote to customer"}
                </button>
              ) : null}
              {partsDirty && ["draft", "declined"].includes(quoteStatus) ? <div className="muted">Save your changes before sending the quote.</div> : null}
              {quoteLocked ? <div className="muted">{quoteStatus === "paid" ? "The customer paid, so these parts are locked." : "Parts are locked while the quote is with the customer. If they decline, you can revise and resend."}</div> : null}
            </div>
            {partsEditable ? (
              <div className="stack">
                <button className="btn primary block" disabled={busy || parts.some((p) => p.name.trim().length < 2 || p.cost.trim() === "")}
                  onClick={() => void send({ action: "parts", parts: partsPayload(), finalize: true }, "Parts estimate saved. Send it to the customer for approval.")}>
                  Save parts estimate
                </button>
                {!data.partsFinalizedAt ? (
                  <button className="btn secondary block" disabled={busy} onClick={() => void send({ action: "parts", parts: partsPayload(), finalize: false }, "Parts draft saved.")}>Save draft</button>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}
      </section>
    </main>
  );
}
