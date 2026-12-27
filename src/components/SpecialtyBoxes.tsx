"use client";

import { FormEvent, useState } from "react";
import { api } from "@/lib/client";

type Field = { name: string; label: string; type?: "text" | "email" | "tel" | "number" | "textarea" | "select" | "checkbox" | "yesno"; options?: [string, string][]; required?: boolean; placeholder?: string };

function RequestForm({ endpoint, fields, submitLabel, doneText }: { endpoint: string; fields: Field[]; submitLabel: string; doneText: string }) {
  const [values, setValues] = useState<Record<string, string | boolean>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const set = (name: string, v: string | boolean) => setValues((s) => ({ ...s, [name]: v }));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const body: Record<string, unknown> = { ...values };
    for (const f of fields) if (f.type === "yesno") body[f.name] = values[f.name] === "yes" ? true : values[f.name] === "no" ? false : null;
    try {
      await api(endpoint, { method: "POST", body: JSON.stringify(body) });
      setDone(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (done) return <div className="notice" role="status">{doneText}</div>;
  return (
    <form className="stack kp-form" onSubmit={onSubmit}>
      {fields.map((f) => {
        const v = values[f.name];
        if (f.type === "checkbox") {
          return (
            <label className="kp-check" key={f.name}>
              <input type="checkbox" checked={v === true} onChange={(e) => set(f.name, e.target.checked)} required={f.required} /> {f.label}
            </label>
          );
        }
        if (f.type === "select" || f.type === "yesno") {
          return (
            <label key={f.name}>{f.label}
              <select value={typeof v === "string" ? v : ""} onChange={(e) => set(f.name, e.target.value)} required={f.required}>
                <option value="">Choose…</option>
                {(f.options ?? []).map(([val, text]) => <option key={val} value={val}>{text}</option>)}
              </select>
            </label>
          );
        }
        if (f.type === "textarea") {
          return <label key={f.name}>{f.label}<textarea value={typeof v === "string" ? v : ""} onChange={(e) => set(f.name, e.target.value)} required={f.required} /></label>;
        }
        return (
          <label key={f.name}>{f.label}
            <input type={f.type ?? "text"} inputMode={f.type === "number" ? "numeric" : undefined} value={typeof v === "string" ? v : ""} placeholder={f.placeholder} onChange={(e) => set(f.name, e.target.value)} required={f.required} />
          </label>
        );
      })}
      {/* Honeypot for bots */}
      <input className="kp-trap" tabIndex={-1} autoComplete="off" aria-hidden="true" value={typeof values.website === "string" ? values.website : ""} onChange={(e) => set("website", e.target.value)} />
      {error ? <div className="error">{error}</div> : null}
      <button className="btn primary block" disabled={busy}>{busy ? "Sending…" : submitLabel}</button>
    </form>
  );
}

const contact: Field[] = [
  { name: "name", label: "Name", required: true },
  { name: "phone", label: "Phone", type: "tel", required: true },
  { name: "email", label: "Email", type: "email", required: true },
];
const vehicle: Field[] = [
  { name: "vehicleYear", label: "Vehicle year", type: "number", required: true },
  { name: "vehicleMake", label: "Make", required: true },
  { name: "vehicleModel", label: "Model", required: true },
];

export function KeyProgrammingBoxes() {
  return (
    <div className="kp-boxes" id="key-programming">
      <div className="card stack kp-box">
        <span className="pill">For customers</span>
        <h3>Need a key programmed?</h3>
        <p className="muted">Car key and key fob programming, lost keys, spare keys, and transponder or push-to-start keys. Quote on request.</p>
        <p className="muted" data-pay-zippy>Pay Zippy directly by Zelle to zippymobilemechanicowner@gmail.com or Cash App at $ZippyMechanics. Never pay the technician.</p>
        <RequestForm
          endpoint="/api/key-programming/request"
          submitLabel="Send key programming request"
          doneText="Thanks! Your key programming request was sent. A key programming technician will follow up with a quote."
          fields={[...contact, ...vehicle,
            { name: "vin", label: "VIN (optional)", placeholder: "17 characters" },
            { name: "location", label: "Location or ZIP", required: true, placeholder: "e.g. Bartlett or 60103" },
            { name: "need", label: "What do you need?", type: "select", required: true, options: [["lost_all", "Lost all keys"], ["spare", "Spare key"], ["fob_not_working", "Fob not working"]] },
            { name: "notes", label: "Notes", type: "textarea" }]}
        />
      </div>
      <div className="card stack kp-box">
        <span className="pill mint">For technicians</span>
        <h3>Key programming technicians wanted</h3>
        <p className="muted">Apply for the key-programming-only role. No ASE test is required. Work as a 1099 independent contractor. Do not collect payment from customers; customers pay Zippy, and Zippy pays you.</p>
        <RequestForm
          endpoint="/api/key-programming/apply"
          submitLabel="Apply as a key programming tech"
          doneText="Thanks! Your key programming technician application was sent to Zippy for review."
          fields={[...contact,
            { name: "serviceArea", label: "ZIP / service area", required: true },
            { name: "yearsExperience", label: "Years of experience", type: "number", required: true },
            { name: "tools", label: "Tools / equipment owned", required: true, placeholder: "e.g. Autel, Xtool, Smart Pro" },
            { name: "makes", label: "Makes you can program", required: true },
            { name: "notes", label: "Notes (optional)", type: "textarea" },
            { name: "agree1099", label: "I'm OK working as a 1099 independent contractor.", type: "checkbox", required: true }]}
        />
      </div>
    </div>
  );
}

export function TowingBoxes() {
  return (
    <div className="kp-boxes" id="towing">
      <div className="card stack kp-box">
        <span className="pill">For customers</span>
        <h3>Need a tow?</h3>
        <p className="muted">Towing and vehicle transport by tow truck or trailer. Quote on request.</p>
        <p className="muted" data-pay-zippy>Pay Zippy directly by Zelle to zippymobilemechanicowner@gmail.com or Cash App at $ZippyMechanics. Never pay the tow partner.</p>
        <RequestForm
          endpoint="/api/towing/request"
          submitLabel="Send towing request"
          doneText="Thanks! Your towing request was sent. A tow / transport partner will follow up with a quote."
          fields={[...contact, ...vehicle,
            { name: "pickup", label: "Pickup location", required: true, placeholder: "Town or ZIP" },
            { name: "dropoff", label: "Drop-off location", required: true },
            { name: "runs", label: "Does the vehicle run or roll?", type: "select", required: true, options: [["runs", "Runs and drives"], ["rolls", "Rolls, but does not run"], ["neither", "Does not run or roll"]] },
            { name: "notes", label: "Notes", type: "textarea" }]}
        />
      </div>
      <div className="card stack kp-box">
        <span className="pill mint">For tow partners</span>
        <h3>Own a tow truck or a trailer? Sign up to help</h3>
        <p className="muted">Apply as a Tow / transport partner. No ASE test is required. Work as a 1099 independent contractor. Do not collect payment from customers; customers pay Zippy, and Zippy pays you.</p>
        <RequestForm
          endpoint="/api/towing/apply"
          submitLabel="Sign up as a tow partner"
          doneText="Thanks! Your Tow / transport partner application was sent to Zippy for review."
          fields={[...contact,
            { name: "serviceArea", label: "ZIP / service area", required: true },
            { name: "equipment", label: "Equipment type", type: "select", required: true, options: [["flatbed", "Flatbed tow truck"], ["wheel_lift", "Wheel-lift / wrecker"], ["car_hauler", "Car hauler trailer"], ["other", "Other"]] },
            { name: "maxWeight", label: "Max vehicle weight / class", required: true, placeholder: "e.g. up to 10,000 lbs" },
            { name: "insured", label: "Do you have insurance?", type: "yesno", required: true, options: [["yes", "Yes"], ["no", "No"]] },
            { name: "notes", label: "Notes (optional)", type: "textarea" },
            { name: "agree1099", label: "I'm OK working as a 1099 independent contractor.", type: "checkbox", required: true }]}
        />
      </div>
    </div>
  );
}
