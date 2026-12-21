"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Brand } from "@/components/Brand";
import { MapView } from "@/components/MapView";
import { STATUS_LABEL } from "@/lib/catalog";
import { api, money, paymentText, when } from "@/lib/client";

type Job = {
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
        <Brand href="/mechanic" />
        <a className="btn secondary" href="/mechanic">Back</a>
      </header>
      <h1 style={{ marginTop: 16 }}>{STATUS_LABEL[job.status]}</h1>
      <p className="muted">
        {job.requester_kind === "dealership"
          ? `${job.dealership_name || job.customer_name} · Stock ${job.stock_number}`
          : job.customer_name}
        {" · "}{when(job.scheduled_at)}
      </p>
      {job.requester_kind === "dealership" ? <div className="notice">Dealership lot request</div> : null}
      {error ? <div className="error">{error}</div> : null}
      <MapView pins={[{ lat: Number(job.lat), lng: Number(job.lng), label: job.location_label, kind: "you" }]} />
      <div className="card stack" style={{ marginTop: 12 }}>
        <strong>{job.vehicle_year} {job.vehicle_make} {job.vehicle_model}</strong>
        <div>{job.location_label}</div>
        <p>{job.problem}</p>
        <div className="split">
          <div className="spread"><span>Customer total</span><span>{money(job.quote_total_cents)}</span></div>
          <div className="spread"><span>Your payout</span><strong>{money(job.mechanic_payout_cents)}</strong></div>
          <div className="spread"><span>Platform fee</span><span>{money(job.platform_fee_cents)}</span></div>
          <div className="muted">Payment: {paymentText(job.payment_status, job.payment_provider, job.payment_reference)}</div>
          {job.labor_covered_cents ? (
            <div className="notice">Customer membership covers {money(job.labor_covered_cents)} of labor. Your payout still includes that labor.</div>
          ) : null}
        </div>
      </div>
      <div className="stack" style={{ marginTop: 12 }}>
        {(NEXT[job.status] ?? []).map((item) => (
          <button
            key={item.action}
            className={`btn block ${item.action === "declined" ? "danger" : "primary"}`}
            onClick={() => void act(item.action)}
          >
            {item.label}
          </button>
        ))}
      </div>
    </main>
  );
}
