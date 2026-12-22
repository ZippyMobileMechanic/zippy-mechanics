"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AppNav } from "@/components/AppNav";
import { Brand } from "@/components/Brand";
import { MapView } from "@/components/MapView";
import { STATUS_LABEL, TRACK_STEPS } from "@/lib/catalog";
import { api, money, paymentText, when } from "@/lib/client";

type Job = {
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
  quote_total_cents: number;
  platform_fee_cents: number;
  mechanic_payout_cents: number;
  payment_status: string;
  payment_provider: string;
  payment_reference: string;
  mechanic_name: string | null;
  is_emergency?: boolean;
  roadside_type?: string;
  contact_phone?: string;
  mechanic_lat: number | null;
  mechanic_lng: number | null;
  review_rating: number | null;
};

export default function CustomerJobPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [job, setJob] = useState<Job | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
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
                : "The nearest available mechanics have been alerted. The first to accept will take your request."}
          </div>
          {job.contact_phone ? <div>Contact phone: {job.contact_phone}</div> : null}
          {job.roadside_type === "gas" ? <div style={{ marginTop: 6 }}><span className="pill gold-badge">FREE GAS – 5 gallons included at no cost</span> · {money(0)} / Free</div> : null}
        </div>
      ) : null}
      {error ? <div className="error">{error}</div> : null}
      {job.payment_status === "unpaid" || job.payment_status === "stripe_requires_payment" ? (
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
      <div className="card stack" style={{ marginTop: 12 }}>
        <div><strong>{job.mechanic_name}</strong> · {when(job.scheduled_at)}</div>
        <p>{job.problem}</p>
        <div className="split">
          <div className="spread"><span>Labor</span><span>{money(job.quote_labor_cents)}</span></div>
          {job.labor_covered_cents ? (
            <div className="spread"><span>Monthly Plan covers labor (up to $500/month)</span><span>-{money(job.labor_covered_cents)}</span></div>
          ) : null}
          {job.labor_covered_cents > 0 && job.labor_covered_cents < job.quote_labor_cents ? (
            <div className="muted">Your Monthly Plan covered {money(job.labor_covered_cents)} of the {money(job.quote_labor_cents)} labor. The remaining {money(job.quote_labor_cents - job.labor_covered_cents)} of labor is above this month&apos;s $500 plan allowance and is included in the total due.</div>
          ) : null}
          <div className="spread"><span>Total due</span><strong>{money(job.quote_total_cents)}</strong></div>
          <div className="spread"><span>Mechanic payout</span><span>{money(job.mechanic_payout_cents)}</span></div>
          <div className="spread"><span>Platform fee</span><span>{money(job.platform_fee_cents)}</span></div>
          <div className="muted">Payment: {paymentText(job.payment_status, job.payment_provider, job.payment_reference)}</div>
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
          <textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder="How did it go?" />
          <button className="btn primary block" onClick={() => void review()}>Submit rating</button>
        </div>
      ) : null}
      {job.review_rating ? <div className="notice" style={{ marginTop: 12 }}>You rated this visit {job.review_rating} stars.</div> : null}
      <AppNav items={[{ href: "/customer", label: "Home" }, { href: "/customer/book", label: "Book" }, { href: "/customer/membership", label: "Plan" }]} />
    </main>
  );
}
