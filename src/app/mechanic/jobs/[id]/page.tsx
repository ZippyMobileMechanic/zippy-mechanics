"use client";

import { InPersonQuote } from "@/components/InPersonQuote";
import { awaitingInPersonQuote } from "@/lib/in-person-quotes";
import Link from "next/link";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Brand } from "@/components/Brand";
import { PhotoChecklist } from "@/components/PhotoChecklist";
import { MapView } from "@/components/MapView";
import { VinScanPanel } from "@/components/VinScanner";


import { STATUS_LABEL } from "@/lib/catalog";
import { api, money, paymentText, when } from "@/lib/client";

type Job = {
  is_in_person_quote?: boolean;
  in_person_quote_status?: string;
  in_person_quote_note?: string;
  in_person_quote_revision?: number;
  service_type?: string;
  quote_travel_cents?: number;
  status: string;
  problem: string;
  vehicle_year: number;
  vehicle_make: string;
  vehicle_model: string;
  location_label: string;
  lat: number;
  lng: number;
  scheduled_at: string;
  quote_total_cents: number;
  mechanic_payout_cents: number;
  platform_fee_cents: number;
  customer_name: string;
  requester_kind: string;
  stock_number: string;
  dealership_name: string;
  payment_status: string;
  payment_provider: string;
  payment_reference: string;
  labor_covered_cents: number;
  quote_labor_cents: number;
  is_inspection: boolean;
  claim_number: string;
  vin: string;
  owner_contact: string;
  damage_notes: string;
  due_date: string | null;
  insurer_company_name: string;
  is_emergency: boolean;
  is_key_programming?: boolean;
  is_towing?: boolean;
  key_contact_email?: string;
  roadside_type: string;
  contact_phone: string;
  roadside_parts_cents: number;
  mechanic_name: string | null;
  mechanic_is_owner?: boolean;
  fleet_company_name: string;
  scanned_vin: string;
  scanned_vin_year: string;
  scanned_vin_make: string;
  scanned_vin_model: string;
  scanned_vin_trim: string;
  scanned_vin_engine: string;
  vin_scanned_at: string | null;
  vin_entry_method: string;
  vin_check_digit_ok: boolean | null;
  vin_decoded: boolean;
  vin_mismatch: boolean;
  vin_mismatch_note: string;
};

const NEXT: Record<string, { action: string; label: string }[]> = {
  requested: [
    { action: "accepted", label: "Accept job" },
    { action: "declined", label: "Decline" },
  ],
  accepted: [{ action: "en_route", label: "I'm on the way" }],
  en_route: [{ action: "in_progress", label: "Start work" }],
  in_progress: [{ action: "completed", label: "Mark completed" }],
};

export default function MechanicJobPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [job, setJob] = useState<Job | null>(null);
  const [error, setError] = useState("");

  async function load() {
    const data = await api<{ job: Job }>(`/api/jobs/${id}`);
    setJob(data.job);
  }

  useEffect(() => {
    void load().catch(() => router.replace("/login"));
    const timer = setInterval(() => void load().catch(() => undefined), 3000);
    return () => clearInterval(timer);
  }, [id]);

  async function act(action: string) {
    setError("");
    try {
      await api(`/api/jobs/${id}/action`, { method: "POST", body: JSON.stringify({ action }) });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the job.");
    }
  }

  if (!job) return <main className="shell"><p>Loading job…</p></main>;

  return (
    <main className="shell">
      <header className="topbar">
        <Brand href={job.mechanic_is_owner ? "/admin" : "/mechanic"} />
        <a className="btn secondary" href={job.mechanic_is_owner ? "/admin#owner-jobs" : "/mechanic"}>{job.mechanic_is_owner ? "Back to admin" : "Back"}</a>
      </header>
      <h1 style={{ marginTop: 16 }}>{STATUS_LABEL[job.status]}</h1>
      <p className="muted">
        {job.requester_kind === "dealership"
          ? `${job.dealership_name || job.customer_name} · Stock ${job.stock_number}`
          : job.customer_name}
        {" · "}{when(job.scheduled_at)}
      </p>
      {job.requester_kind === "dealership" ? <div className="notice">Dealership lot request</div> : null}
      {job.requester_kind === "fleet" ? <div className="notice">Fleet request from {job.fleet_company_name || job.customer_name}{job.stock_number ? " · Unit " + job.stock_number : ""}</div> : null}
      {job.is_emergency ? (
        <div className="notice emergency">
          <strong>Emergency roadside · {job.roadside_type.replaceAll("_", " ")}</strong>
          <div>{job.mechanic_name ? "" : "Priority request sent to the nearest available mechanics. The first to accept gets it. "}</div>
          {job.contact_phone ? <div>Customer phone: <a href={"tel:" + job.contact_phone}>{job.contact_phone}</a></div> : null}
          {job.roadside_parts_cents ? <div>{job.mechanic_is_owner ? <>Battery parts {money(job.roadside_parts_cents)} are paid to Zippy.</> : <>Battery {money(job.roadside_parts_cents)}. Zippy buys the parts after the customer pays. You never pay for parts.</>}</div> : null}
          {job.roadside_type === "gas" ? <div style={{ marginTop: 6 }}><span className="pill gold-badge">FREE GAS – 5 gallons included at no cost</span> · gas {money(0)} / Free</div> : null}
        </div>
      ) : null}
      {job.is_inspection ? (
        <div className="notice">
          <strong>Insurance claim photo inspection · Claim {job.claim_number}</strong>
          <div>{job.insurer_company_name}{job.mechanic_name ? "" : " · Open to nearby mechanics. The first to accept gets it."}</div>
          <div>Owner contact: {job.owner_contact}</div>
          <div>VIN: {job.vin || "not provided"} · Due {job.due_date ? String(job.due_date).slice(0, 10) : ""}</div>
          <div>Damage: {job.damage_notes}</div>
        </div>
      ) : null}
      {job.is_key_programming || job.is_towing ? (
        <div className="notice">
          <strong>{job.is_towing ? "Towing request" : "Key Programming request"} · Quote on request</strong>
          <div>{job.mechanic_name ? "" : "Open to nearby technicians who offer this service. The first to accept gets it."}</div>
          {job.contact_phone ? <div>Customer phone: <a href={"tel:" + job.contact_phone}>{job.contact_phone}</a></div> : null}
          {job.key_contact_email ? <div>Customer email: {job.key_contact_email}</div> : null}
        </div>
      ) : null}
      <div className="notice" data-no-collect style={{ borderColor: "rgba(212, 175, 55, 0.8)" }}>
        <strong>Do not collect payment. Customers pay Zippy directly.</strong>
        <div className="muted">{job.mechanic_is_owner ? "You are working this job for Zippy. No mechanic payout is owed." : "Zippy pays you your share after the job is completed and paid."}</div>
      </div>
      {error ? <div className="error">{error}</div> : null}
      {id ? <InPersonQuote jobId={id} job={job} audience="mechanic" onChanged={load} /> : null}
      <MapView pins={[{ lat: Number(job.lat), lng: Number(job.lng), label: job.location_label, kind: "you" }]} />
      <div className="card stack" style={{ marginTop: 12 }}>
        <strong>{job.vehicle_year} {job.vehicle_make} {job.vehicle_model}</strong>
        <div>{job.location_label}</div>
        <p>{job.problem}</p>
        <div className="split">
          <div className="spread"><span>Customer total</span><span>{(awaitingInPersonQuote(job) ? "Quote in person" : money(job.quote_total_cents))}</span></div>
          <div className="spread" hidden={job.platform_fee_cents == null}><span>{job.mechanic_is_owner ? "Mechanic payout" : "Your payout"}</span><strong>{(awaitingInPersonQuote(job) ? "Quote in person" : money(job.mechanic_payout_cents))}</strong></div>
          <div className="spread" hidden={job.platform_fee_cents == null}><span>User fee (25% of labor + markup)</span><span>{(awaitingInPersonQuote(job) ? "Quote in person" : money(job.platform_fee_cents))}</span></div>
          <div className="muted" data-user-fee-note style={{ fontSize: "0.75rem", lineHeight: 1.3 }}>Keeps Zippy up and running.</div>
          <div className="muted">Payment: {paymentText(job.payment_status, job.payment_provider, job.payment_reference, true)}</div>
        </div>
      </div>
      {job.is_inspection && job.mechanic_name ? (
        <div style={{ marginTop: 12 }}>
          <PhotoChecklist jobId={id} editable={["accepted", "en_route", "in_progress"].includes(job.status)} vinScanned={Boolean(job.scanned_vin)} onSubmitted={() => void load()} />
        </div>
      ) : null}
      {["accepted", "en_route", "in_progress", "completed"].includes(job.status) ? (
        <VinScanPanel jobId={id} job={job} onSaved={() => load()} />
      ) : null}
      {job.mechanic_name && ["accepted", "en_route", "in_progress", "completed"].includes(job.status) ? (
        <div className="card stack service-entry" data-service-mode-entry>
          <strong style={{ color: "var(--zip-dark)" }}>Service mode</strong>
          {job.service_type === "diagnostics" && job.problem?.startsWith("Diagnostic first.") ? (
            <div className="notice">Diagnose first before replacing anything. Then send the repair and parts quote in Service mode for the customer to approve and pay.</div>
          ) : null}
          <div className="muted">Step by step on site: scan the VIN, connect the scanner and diagnose, test the battery, enter diagnostic codes, then look up parts and set your markup.</div>
          <Link className="btn primary block" href={"/mechanic/jobs/" + id + "/service"}>
            {job.status === "completed" ? "View Service mode" : "Open Service mode"}
          </Link>
        </div>
      ) : null}
      <div className="stack" style={{ marginTop: 12 }}>
        {(NEXT[job.status] ?? []).filter((item) => !(job.is_inspection && item.action === "completed") && !(job.mechanic_is_owner && item.action === "declined")).map((item) => {
          const needsVin = item.action === "in_progress" && !job.scanned_vin;
          const needsApproval = Boolean(job.is_in_person_quote) && item.action === "in_progress" && job.in_person_quote_status !== "approved";
          return (
            <div className="stack" key={item.action}>
              <button
                className={`btn block ${item.action === "declined" ? "danger" : "primary"}`}
                disabled={needsVin || needsApproval}
                onClick={() => void act(item.action)}
              >
                {item.label}
              </button>
              {needsVin ? <div className="muted" style={{ textAlign: "center" }}>Scan and confirm the VIN above to start work.</div> : null}
              {needsApproval ? <div className="muted" style={{ textAlign: "center" }}>The customer must approve your final quote before you start work.</div> : null}
            </div>
          );
        })}
      </div>
    </main>
  );
}
