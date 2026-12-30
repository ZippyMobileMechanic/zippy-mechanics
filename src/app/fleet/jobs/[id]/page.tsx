"use client";

import { InPersonQuote } from "@/components/InPersonQuote";
import { awaitingInPersonQuote } from "@/lib/in-person-quotes";

import { WarrantyNote } from "@/components/Warranty";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AppNav } from "@/components/AppNav";
import { Brand } from "@/components/Brand";
import { MapView } from "@/components/MapView";
import { STATUS_LABEL, TRACK_STEPS } from "@/lib/catalog";
import { api, money, paymentText, when } from "@/lib/client";
import { PartsQuote } from "@/components/PartsQuote";
import { DiagnosisSummary, type DiagnosisSummaryView } from "@/components/DiagnosisSummary";

type Job = {
  is_in_person_quote?: boolean;
  in_person_quote_status?: string;
  in_person_quote_note?: string;
  in_person_quote_revision?: number;
  service_type?: string;
  quote_labor_cents?: number;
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
  quote_parts_cents?: number;
  service_parts_cents?: number;
  is_emergency?: boolean;
  is_inspection?: boolean;
  mechanic_payout_cents: number;
  platform_fee_cents: number;
  payment_status: string;
  payment_provider: string;
  payment_reference: string;
  mechanic_name: string | null;
  mechanic_lat: number | null;
  mechanic_lng: number | null;
  review_rating: number | null;
  stock_number: string;
  dealership_name: string;
  fleet_company_name: string;
  fleet_batch_id: string | null;
};

export default function FleetJobPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [job, setJob] = useState<Job | null>(null);
  const [service, setService] = useState<DiagnosisSummaryView | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");

  async function load() {
    const data = await api<{ job: Job; service?: DiagnosisSummaryView | null }>(`/api/jobs/${id}`);
    setService(data.service ?? null);
    setJob(data.job);
  }

  useEffect(() => {
    // Back from Stripe Checkout: ask the server to check the card payment with Stripe.
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get("session_id");
    const confirm = params.get("card") === "success" && sessionId
      ? api("/api/payments/confirm-card", { method: "POST", body: JSON.stringify({ sessionId }) }).catch(() => undefined)
      : Promise.resolve();
    void confirm.then(() => load()).catch(() => router.replace("/login"));
    const timer = setInterval(() => void load().catch(() => undefined), 3000);
    return () => clearInterval(timer);
  }, [id]);

  async function act(action: string) {
    setError("");
    try {
      await api(`/api/jobs/${id}/action`, { method: "POST", body: JSON.stringify({ action }) });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update.");
    }
  }

  async function review() {
    setError("");
    try {
      await api(`/api/jobs/${id}/review`, { method: "POST", body: JSON.stringify({ rating, comment }) });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the rating.");
    }
  }

  if (!job) return <main className="shell"><p>Loading request…</p></main>;
  const stepIndex = TRACK_STEPS.indexOf(job.status as (typeof TRACK_STEPS)[number]);

  return (
    <main className="shell">
      <Brand href="/fleet" />
      <h1 style={{ marginTop: 16 }}>{STATUS_LABEL[job.status]}</h1>
      <p className="muted">{job.fleet_company_name || "Fleet"}{job.stock_number ? " · Unit " + job.stock_number : ""}</p>
      <p className="muted">{job.vehicle_year} {job.vehicle_make} {job.vehicle_model} · {job.location_label}</p>
      <WarrantyNote />
      {error ? <div className="error">{error}</div> : null}
      {id ? <InPersonQuote jobId={id} job={job} audience="customer" onChanged={load} /> : null}
      {!job.is_in_person_quote && (job.payment_status === "unpaid" || job.payment_status === "stripe_requires_payment") ? (
        <Link className="btn primary block" href={job.fleet_batch_id ? `/fleet/pay/${job.fleet_batch_id}` : `/pay/${id}`}>Pay for this visit</Link>
      ) : null}
      <div className="card steps" style={{ marginTop: 12 }}>
        {TRACK_STEPS.map((step, index) => (
          <div className="step" key={step}>
            <span className={`dot ${index < stepIndex ? "done" : index === stepIndex ? "on" : ""}`} />
            <div>
              <strong>{STATUS_LABEL[step]}</strong>
              {index === stepIndex ? <div className="muted">Current status</div> : null}
            </div>
          </div>
        ))}
      </div>
      <div style={{ height: 12 }} />
      <MapView
        pins={[
          { lat: Number(job.lat), lng: Number(job.lng), label: "Fleet", kind: "you" },
          ...(job.mechanic_lat && job.mechanic_lng
            ? [{ lat: Number(job.mechanic_lat), lng: Number(job.mechanic_lng), label: job.mechanic_name ?? "Mechanic", kind: "mechanic" as const }]
            : []),
        ]}
      />
      <DiagnosisSummary summary={service} audience="customer" />
      {id ? <PartsQuote jobId={id} /> : null}
      <div className="card stack" style={{ marginTop: 12 }}>
        <div><strong>{job.mechanic_name ?? (["cancelled", "declined"].includes(job.status) ? "No mechanic assigned" : "A mechanic is being assigned shortly")}</strong> · {when(job.scheduled_at)}</div>
        <p>{job.problem}</p>
        <div className="split">
          {job.is_emergency || job.is_inspection ? null : (
            <div className="spread"><span>Parts</span><span>{(job.service_parts_cents ?? 0) + (job.quote_parts_cents ?? 0) > 0 ? money((job.service_parts_cents ?? 0) + (job.quote_parts_cents ?? 0)) : "Quoted after diagnosis"}</span></div>
          )}
          <div className="spread"><span>Total</span><strong>{(awaitingInPersonQuote(job) ? "Quote in person" : money(job.quote_total_cents))}</strong></div>
          <div className="spread"><span>Mechanic payout</span><span>{(awaitingInPersonQuote(job) ? "Quote in person" : money(job.mechanic_payout_cents))}</span></div>
          <div className="spread"><span>User fee (25% of labor + markup)</span><span>{(awaitingInPersonQuote(job) ? "Quote in person" : money(job.platform_fee_cents))}</span></div>
          <div className="muted" data-user-fee-note style={{ fontSize: "0.75rem", lineHeight: 1.3 }}>Keeps Zippy up and running.</div>
          {(job.payment_status === "zelle_pending" || job.payment_status === "cashapp_pending") ? <div className="notice" data-payment-pending>Payment pending owner confirmation. Zippy will confirm receipt of your payment.</div> : null}
          <div className="muted">Payment: {paymentText(job.payment_status, job.payment_provider, job.payment_reference, true)}</div>
        </div>
      </div>
      {job.status === "requested" ? (
        <button className="btn danger block" style={{ marginTop: 12 }} onClick={() => void act("cancel")}>Cancel request</button>
      ) : null}
      {job.status === "completed" && !job.review_rating ? (
        <div className="card stack" style={{ marginTop: 12 }}>
          <h2>Rate this visit</h2>
          <div className="chips">
            {[1, 2, 3, 4, 5].map((value) => (
              <button key={value} className={`chip ${rating === value ? "on" : ""}`} onClick={() => setRating(value)}>{value} ★</button>
            ))}
          </div>
          <textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder="How did the fleet visit go?" />
          <button className="btn primary block" onClick={() => void review()}>Submit rating</button>
        </div>
      ) : null}
      {job.review_rating ? <div className="notice" style={{ marginTop: 12 }}>You rated this visit {job.review_rating} stars.</div> : null}
      <AppNav items={[{ href: "/fleet", label: "Fleet" }, { href: "/fleet/request", label: "Request" }]} />
    </main>
  );
}
