"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AppNav } from "@/components/AppNav";
import { Brand } from "@/components/Brand";
import { PartsQuote } from "@/components/PartsQuote";
import { PhotoGallery, slotLabel } from "@/components/PhotoChecklist";
import { STATUS_LABEL } from "@/lib/catalog";
import { api, apiBaseUrl, money, paymentText, when } from "@/lib/client";

type Job = {
  id: string;
  status: string;
  payment_status: string;
  payment_provider: string;
  payment_reference: string;
  claim_number: string;
  vin: string;
  owner_contact: string;
  damage_notes: string;
  due_date: string | null;
  insurer_company_name: string;
  inspection_submitted_at: string | null;
  vehicle_year: number;
  vehicle_make: string;
  vehicle_model: string;
  location_label: string;
  mechanic_name: string | null;
  quote_total_cents: number;
  platform_fee_cents: number;
  mechanic_payout_cents: number;
};

type Photo = { id: string; slot: string; note: string; byte_size: number; taken_at: string };
type Event = { id: string; status: string; note: string; created_at: string };

export default function InsurerJobPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [job, setJob] = useState<Job | null>(null);
  const [events, setEvents] = useState<Event[]>([]);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [missing, setMissing] = useState<string[]>([]);
  const [error, setError] = useState("");

  async function load() {
    const data = await api<{ job: Job; events: Event[] }>("/api/jobs/" + id);
    setJob(data.job);
    setEvents(data.events);
    const pics = await api<{ photos: Photo[]; missing: string[] }>("/api/jobs/" + id + "/photos");
    setPhotos(pics.photos);
    setMissing(pics.missing);
  }

  useEffect(() => {
    // Back from Stripe Checkout: ask the server to check the card payment with Stripe.
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get("session_id");
    const confirm = params.get("card") === "success" && sessionId
      ? api("/api/payments/confirm-card", { method: "POST", body: JSON.stringify({ sessionId }) }).catch(() => undefined)
      : Promise.resolve();
    void confirm.then(() => load()).catch(() => router.replace("/login"));
    const timer = setInterval(() => void load().catch(() => undefined), 5000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function cancel() {
    setError("");
    try {
      await api("/api/jobs/" + id + "/action", { method: "POST", body: JSON.stringify({ action: "cancel" }) });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not cancel.");
    }
  }

  if (!job) return <main className="shell"><p>Loading inspection…</p></main>;
  const unpaid = job.payment_status === "unpaid" || job.payment_status === "stripe_requires_payment";

  return (
    <main className="shell wide">
      <header className="topbar no-print">
        <Brand href="/insurer" />
        <Link className="btn secondary" href="/insurer">Back</Link>
      </header>
      <div className="spread" style={{ marginTop: 16 }}>
        <h1>Claim {job.claim_number}</h1>
        <span className="pill">{STATUS_LABEL[job.status] ?? job.status}</span>
      </div>
      <p className="muted">{job.insurer_company_name} · claim photo inspection report</p>
      {error ? <div className="error">{error}</div> : null}
      {unpaid && job.status === "requested" ? <Link className="btn primary block no-print" href={"/pay/" + id}>Pay for this inspection</Link> : null}

      {id ? <PartsQuote jobId={id} /> : null}
      <div className="card stack" style={{ marginTop: 12 }}>
        <div className="spread"><span>Vehicle</span><strong>{job.vehicle_year} {job.vehicle_make} {job.vehicle_model}</strong></div>
        <div className="spread"><span>VIN</span><span>{job.vin || "Not provided"}</span></div>
        <div className="spread"><span>Location</span><span>{job.location_label}</span></div>
        <div className="spread"><span>Owner contact</span><span>{job.owner_contact}</span></div>
        <div className="spread"><span>Due date</span><span>{job.due_date ? String(job.due_date).slice(0, 10) : ""}</span></div>
        <div><span className="muted">Damage notes</span><p>{job.damage_notes}</p></div>
        <div className="spread"><span>Mechanic</span><span>{job.mechanic_name ?? (["cancelled", "declined"].includes(job.status) ? "No mechanic assigned" : "A mechanic is being assigned shortly")}</span></div>
        <div className="spread"><span>Report submitted</span><span>{job.inspection_submitted_at ? when(job.inspection_submitted_at) : "Not yet"}</span></div>
        <div className="split">
          <div className="spread"><span>Inspection fee</span><strong>{money(job.quote_total_cents)}</strong></div>
          <div className="spread"><span>Mechanic payout</span><span>{money(job.mechanic_payout_cents)}</span></div>
          <div className="spread"><span>User fee (25%)</span><span>{money(job.platform_fee_cents)}</span></div>
          <div className="muted" data-user-fee-note style={{ fontSize: "0.75rem", lineHeight: 1.3 }}>Everyone pays it, even the owner. Keeps Zippy running and funds bonuses and holiday pay for our mechanics and tow operators.</div>
          {(job.payment_status === "zelle_pending" || job.payment_status === "cashapp_pending") ? <div className="notice" data-payment-pending>Payment pending owner confirmation. Zippy will confirm receipt of your payment.</div> : null}
          <div className="muted">Payment: {paymentText(job.payment_status, job.payment_provider, job.payment_reference, true)}</div>
        </div>
      </div>

      <section className="stack" style={{ marginTop: 16 }}>
        <div className="spread">
          <h2>Photo report ({photos.length})</h2>
        </div>
        {missing.length > 0 && job.status !== "completed" ? <div className="muted">Checklist photos still to come: {missing.join(", ")}</div> : null}
        <PhotoGallery jobId={id} photos={photos} />
        <div className="row no-print" style={{ flexWrap: "wrap" }}>
          {photos.length > 0 ? <a className="btn primary" href={apiBaseUrl() + "/api/jobs/" + id + "/report.zip"}>Download ZIP report</a> : null}
          <button className="btn secondary" onClick={() => window.print()}>Print / save as PDF</button>
        </div>
        <p className="muted no-print">Slots: {photos.map((photo) => slotLabel(photo.slot)).join(", ") || "none yet"}</p>
      </section>

      <section className="stack no-print" style={{ marginTop: 16 }}>
        <h2>Updates</h2>
        {events.map((event) => (
          <div className="card" key={event.id}>
            <div className="muted">{when(event.created_at)}</div>
            <div>{event.note}</div>
          </div>
        ))}
      </section>
      {job.status === "requested" ? <button className="btn danger block no-print" style={{ marginTop: 12 }} onClick={() => void cancel()}>Cancel request</button> : null}
      <AppNav items={[{ href: "/insurer", label: "Claims" }, { href: "/insurer/request", label: "New request" }]} />
    </main>
  );
}
