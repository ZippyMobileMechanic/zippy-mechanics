"use client";

import { InPersonQuote } from "@/components/InPersonQuote";
import { awaitingInPersonQuote } from "@/lib/in-person-quotes";

import { WarrantyNote } from "@/components/Warranty";
import { StartsAtPrice } from "@/components/StartsAtPrice";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AppNav } from "@/components/AppNav";
import { Brand } from "@/components/Brand";
import { MapView } from "@/components/MapView";
import { STATUS_LABEL, TRACK_STEPS } from "@/lib/catalog";
import { api, money, paymentText, when } from "@/lib/client";
import { VinSummary, type VinJob } from "@/components/VinScanner";
import { PartsQuote } from "@/components/PartsQuote";
import { DiagnosisSummary, type DiagnosisSummaryView } from "@/components/DiagnosisSummary";

type Job = VinJob & {
  is_in_person_quote?: boolean;
  in_person_quote_status?: string;
  in_person_quote_note?: string;
  in_person_quote_revision?: number;
  id: string;
  status: string;
  problem: string;
  vehicle_year: number;
  vehicle_make: string;
  vehicle_model: string;
  location_label: string;
  lat: number;
  lng: number;
  scheduled_at: string;
  quote_labor_cents: number;
  labor_covered_cents: number;
  quote_travel_cents: number;
  quote_parts_cents: number;
  service_parts_cents?: number;
  quote_total_cents: number;
  platform_fee_cents: number;
  mechanic_payout_cents: number;
  payment_status: string;
  payment_provider: string;
  payment_reference: string;
  mechanic_name: string | null;
  is_emergency?: boolean;
  is_inspection?: boolean;
  is_key_programming?: boolean;
  is_towing?: boolean;
  service_type?: string;
  roadside_type?: string;
  contact_phone?: string;
  mechanic_lat: number | null;
  mechanic_lng: number | null;
  review_rating: number | null;
  reward_kind?: string;
  reward_points?: number;
  reward_value_cents?: number;
};

type Loyalty = { earned: number; reversed: boolean; redeemed: number; refunded: boolean };

export default function CustomerJobPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [job, setJob] = useState<Job | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [loyalty, setLoyalty] = useState<Loyalty | null>(null);
  const [service, setService] = useState<DiagnosisSummaryView | null>(null);

  async function load() {
    const data = await api<{ job: Job; loyalty?: Loyalty | null; service?: DiagnosisSummaryView | null }>(`/api/jobs/${id}`);
    setJob(data.job);
    setService(data.service ?? null);
    setLoyalty(data.loyalty ?? null);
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

  if (!job) return <main className="shell"><p>Loading visit…</p></main>;
  const stepIndex = TRACK_STEPS.indexOf(job.status as (typeof TRACK_STEPS)[number]);

  return (
    <main className="shell">
      <Brand href="/customer" />
      <h1 style={{ marginTop: 16 }}>{STATUS_LABEL[job.status]}</h1>
      <p className="muted">{job.vehicle_year} {job.vehicle_make} {job.vehicle_model} · {job.location_label}</p>
      {job.is_emergency ? (
        <div className="notice emergency">
          <strong>Emergency roadside · {(job.roadside_type ?? "").replaceAll("_", " ")}</strong>
          <div>
            {job.payment_status === "unpaid"
              ? "Pay to alert the nearest available mechanics."
              : job.mechanic_name
                ? "Your mechanic is " + job.mechanic_name + "."
                : "A mechanic is being assigned shortly."}
          </div>
          {job.contact_phone ? <div>Contact phone: {job.contact_phone}</div> : null}
          {job.roadside_type === "gas" ? <div style={{ marginTop: 6 }}><span className="pill gold-badge">FREE GAS – 5 gallons included at no cost</span> · {money(0)} / Free</div> : null}
        </div>
      ) : null}
      {error ? <div className="error">{error}</div> : null}
      {id ? <InPersonQuote jobId={id} job={job} audience="customer" onChanged={load} /> : null}
      {!job.is_in_person_quote && (job.payment_status === "unpaid" || job.payment_status === "stripe_requires_payment") ? (
        <Link className="btn primary block" href={`/pay/${job.id}`} style={{ marginBottom: 12 }}>Pay for this visit</Link>
      ) : null}
      <div className="card steps">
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
          { lat: Number(job.lat), lng: Number(job.lng), label: "Your car", kind: "you" },
          ...(job.mechanic_lat && job.mechanic_lng
            ? [{ lat: Number(job.mechanic_lat), lng: Number(job.mechanic_lng), label: job.mechanic_name ?? "Mechanic", kind: "mechanic" as const }]
            : []),
        ]}
      />
      {job.reward_kind ? (
        <div className="notice" id="reward-job" style={{ marginBottom: 12 }}>
          <strong>Zippy Rewards visit: {job.reward_kind === "oil_change" ? "Free Oil Change" : "Free Routine Service Multi-Point Inspection"}</strong>
          <div>{(job.reward_points ?? 0).toLocaleString("en-US")} points{loyalty?.refunded ? " (returned because this visit was cancelled)" : " used"}. You pay $0. Your mechanic is still paid; Zippy covers the cost.</div>
        </div>
      ) : loyalty && loyalty.earned > 0 ? (
        <div className="notice" id="job-points" style={{ marginBottom: 12 }}>
          {loyalty.reversed
            ? `${loyalty.earned.toLocaleString("en-US")} Zippy Rewards points from this visit were removed because it was cancelled or refunded.`
            : <><strong>+{loyalty.earned.toLocaleString("en-US")} points</strong> added to your Zippy Rewards.</>}
        </div>
      ) : !job.reward_kind && job.status !== "completed" && !["cancelled", "declined"].includes(job.status) && job.quote_total_cents > 0
        && !["unpaid", "stripe_requires_payment"].includes(job.payment_status) && !job.payment_status.includes("refund") ? (
        <div className="notice" id="job-points-pending" style={{ marginBottom: 12 }}>
          You&apos;ll earn <strong>+{(Math.floor(job.quote_total_cents / 10)).toLocaleString("en-US")} points</strong> in Zippy Rewards when this visit is completed.
        </div>
      ) : null}
      {job.scanned_vin ? <div style={{ marginBottom: 12 }}><VinSummary job={job} audience="customer" /></div> : null}
      <div className="card stack" style={{ marginTop: 12 }}>
        <div><strong>{job.mechanic_name ?? (["cancelled", "declined"].includes(job.status) ? "No mechanic assigned" : "A mechanic is being assigned shortly")}</strong> · {when(job.scheduled_at)}</div>
        <p>{job.problem}</p>
        <div className="split">
          <div className="spread"><span>Labor</span><span>{(awaitingInPersonQuote(job) ? "Quote in person" : money(job.quote_labor_cents))}</span></div>
          {job.reward_kind ? (
            <div className="spread"><span>Zippy Rewards covers this visit (normal price {money(job.reward_value_cents ?? 0)})</span><span>-{money(job.reward_value_cents ?? 0)}</span></div>
          ) : null}
          {job.service_parts_cents ? (
            <div className="spread"><span>Approved parts (paid to Zippy)</span><span>{(awaitingInPersonQuote(job) ? "Quote in person" : money(job.service_parts_cents))}</span></div>
          ) : job.is_emergency || job.is_inspection ? null : (
            <div className="spread"><span>Parts</span><span>{(job.quote_parts_cents ?? 0) > 0 ? money(job.quote_parts_cents) : "Quoted after diagnosis"}</span></div>
          )}
          <div className="spread"><span>Total due</span><strong>{job.is_emergency || job.is_inspection || job.is_key_programming || job.is_towing || job.service_type === "key_programming" || job.service_type === "towing" ? (awaitingInPersonQuote(job) ? "Quote in person" : money(job.quote_total_cents)) : (job.is_in_person_quote ? (awaitingInPersonQuote(job) ? "Quote in person" : money(job.quote_total_cents)) : <StartsAtPrice cents={job.quote_total_cents} />)}</strong></div>
          <div className="spread"><span>Mechanic payout</span><span>{(awaitingInPersonQuote(job) ? "Quote in person" : money(job.mechanic_payout_cents))}</span></div>
          <div className="spread"><span>User fee (25% of labor + markup)</span><span>{(awaitingInPersonQuote(job) ? "Quote in person" : money(job.platform_fee_cents))}</span></div>
          <div className="muted" data-user-fee-note style={{ fontSize: "0.75rem", lineHeight: 1.3 }}>Keeps Zippy up and running.</div>
          {(job.payment_status === "zelle_pending" || job.payment_status === "cashapp_pending") ? <div className="notice" data-payment-pending>Payment pending owner confirmation. Zippy will confirm receipt of your payment.</div> : null}
          <div className="muted">Payment: {paymentText(job.payment_status, job.payment_provider, job.payment_reference, true)}</div>
        </div>
      </div>
      {!["cancelled", "declined"].includes(job.status) ? <WarrantyNote /> : null}
      <DiagnosisSummary summary={service} audience="customer" />
      {id ? <PartsQuote jobId={id} /> : null}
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
          <textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder="How did it go?" />
          <button className="btn primary block" onClick={() => void review()}>Submit rating</button>
        </div>
      ) : null}
      {job.review_rating ? <div className="notice" style={{ marginTop: 12 }}>You rated this visit {job.review_rating} stars.</div> : null}
      <AppNav items={[{ href: "/customer", label: "Home" }, { href: "/customer/book", label: "Book" }]} />
    </main>
  );
}
