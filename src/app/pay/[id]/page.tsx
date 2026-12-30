"use client";

import { canPayInPersonQuote, inPersonAmountDue, type InPersonFields } from "@/lib/in-person-quotes";

import { WarrantyNote } from "@/components/Warranty";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { Brand } from "@/components/Brand";
import { ScanToPayQr } from "@/components/ScanToPayQr";
import { api, money } from "@/lib/client";
import { requesterHome, requesterJobPath } from "@/lib/routes";

type Job = InPersonFields & {
  id: string;
  status: string;
  payment_status: string;
  quote_total_cents: number;
  quote_parts_cents?: number;
  service_parts_cents?: number;
  mechanic_name: string | null;
  requester_kind: string;
  is_emergency?: boolean;
  roadside_type?: string;
  is_inspection?: boolean;
  is_key_programming?: boolean;
  is_towing?: boolean;
  claim_number?: string;
  vehicle_year: number;
  vehicle_make: string;
  vehicle_model: string;
};

type Method = "card" | "zelle" | "cashapp";

const CARD_COMING_SOON = "Card payments coming soon — scan to pay or use Cash App";

export default function PayPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [job, setJob] = useState<Job | null>(null);
  const [method, setMethod] = useState<Method>("zelle");
  const [cardEnabled, setCardEnabled] = useState(false);
  const [cashAppCashtag, setCashAppCashtag] = useState("$ZippyMechanics");
  const [payerHandle, setPayerHandle] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [cancelled, setCancelled] = useState(false);

  const jobPath = requesterJobPath(job?.requester_kind ?? "customer", id);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setCancelled(params.get("card") === "cancelled");
    void (async () => {
      const data = await api<{ job: Job }>(`/api/jobs/${id}`);
      if (data.job.is_in_person_quote) {
        if (!canPayInPersonQuote(data.job)) {
          router.replace(requesterJobPath(data.job.requester_kind, id));
          return;
        }
        data.job.quote_total_cents = inPersonAmountDue(data.job);
      }
      setJob(data.job);
      if (data.job.payment_status !== "unpaid" && data.job.payment_status !== "stripe_requires_payment") {
        router.replace(requesterJobPath(data.job.requester_kind, id));
        return;
      }
      const config = await api<{ cashAppCashtag: string; cardEnabled?: boolean }>("/api/payments/config");
      setCashAppCashtag(config.cashAppCashtag);
      setCardEnabled(Boolean(config.cardEnabled));
    })().catch((err) => {
      setError(err instanceof Error ? err.message : "Could not load payment.");
    });
  }, [id, router]);

  async function payCard() {
    setBusy(true);
    setError("");
    try {
      const checkout = await api<{ mode: string; url?: string; message?: string }>(`/api/jobs/${id}/checkout`, { method: "POST" });
      if (checkout.mode === "stripe" && checkout.url) {
        window.location.href = checkout.url;
        return;
      }
      setCardEnabled(false);
      setError(checkout.message || CARD_COMING_SOON);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start card checkout.");
    } finally {
      setBusy(false);
    }
  }

  async function pay(event: FormEvent) {
    event.preventDefault();
    if (method === "card") {
      await payCard();
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api(`/api/jobs/${id}/pay`, { method: "POST", body: JSON.stringify({ method, payerHandle }) });
      router.push(jobPath);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not report payment.");
    } finally {
      setBusy(false);
    }
  }

  if (!job) {
    return (
      <main className="shell">
        <p>{error || "Loading payment…"}</p>
        {error ? <div className="error">{error}</div> : null}
      </main>
    );
  }

  const title = job.is_inspection
    ? "Pay for the claim photo inspection"
    : job.is_emergency
      ? "Pay for emergency roadside help"
      : job.is_towing
        ? "Pay for towing"
        : job.is_key_programming
          ? "Pay for key programming"
          : "Pay for this visit";

  return (
    <main className="shell">
      <Brand href={requesterHome(job.requester_kind)} />
      <h1 style={{ marginTop: 16 }}>{title}</h1>
      <p className="muted">{job.vehicle_year} {job.vehicle_make} {job.vehicle_model}{job.mechanic_name ? " with " + job.mechanic_name : job.is_inspection ? " · claim " + (job.claim_number ?? "") + " · A mechanic is being assigned shortly" : " · A mechanic is being assigned shortly"}</p>
      <div className="card split">
        {job.is_emergency && job.roadside_type === "gas" ? (
          <div className="spread"><span>5 gallons of gas</span><span><span className="pill gold-badge">FREE GAS</span> {money(0)} / Free</span></div>
        ) : null}
        {job.is_emergency || job.is_inspection || job.is_towing || job.is_key_programming ? null : (
          <div className="spread"><span>Parts</span><span>{(job.service_parts_cents ?? 0) + (job.quote_parts_cents ?? 0) > 0 ? money((job.service_parts_cents ?? 0) + (job.quote_parts_cents ?? 0)) : "Quoted after diagnosis"}</span></div>
        )}
        <div className="spread"><strong>Total due to Zippy</strong><strong>{money(job.quote_total_cents)}</strong></div>
      </div>
      <div className="notice" style={{ marginTop: 12 }} data-pay-zippy>
        Pay Zippy directly. Your mechanic or technician never collects payment.
      </div>
      {!job.is_inspection && !job.is_towing && !(job.is_emergency && job.roadside_type === "gas") ? <WarrantyNote /> : null}
      {cancelled ? <div className="notice" style={{ marginTop: 12 }}>Card checkout was cancelled. You can scan to pay or use Cash App.</div> : null}

      <div className="chips" style={{ marginTop: 14 }}>
        <button type="button" className={`chip ${method === "zelle" ? "on" : ""}`} onClick={() => { setMethod("zelle"); setError(""); setPayerHandle(""); }}>Scan to pay</button>
        <button type="button" className={`chip ${method === "cashapp" ? "on" : ""}`} onClick={() => { setMethod("cashapp"); setError(""); setPayerHandle(""); }}>Cash App</button>
        <button type="button" className={`chip ${method === "card" ? "on" : ""}`} onClick={() => { setMethod("card"); setError(""); }}>Debit / credit card</button>
      </div>

      <form className="card stack" style={{ marginTop: 12 }} onSubmit={pay}>
        {method === "card" ? (
          cardEnabled ? (
            <div className="notice">Pay {money(job.quote_total_cents)} by debit or credit card on Stripe&apos;s secure checkout. Card payments go to Zippy.</div>
          ) : (
            <div className="notice" data-card-coming-soon>{CARD_COMING_SOON}</div>
          )
        ) : null}
        {method === "zelle" ? (
          <>
              <ScanToPayQr />
            <div className="notice">
              Scan the code with your banking app and pay the exact total. Put job number <strong>{job.id.slice(0, 8).toUpperCase()}</strong> in the memo.
              Then enter the name, email or phone you paid from. {job.is_in_person_quote ? "Zippy confirms receipt before your mechanic starts work." : "Zippy confirms receipt before your mechanic is notified."}
            </div>
            <label>Name, email or phone you paid from
              <input value={payerHandle} onChange={(e) => setPayerHandle(e.target.value)} placeholder="you@email.com" required />
            </label>
          </>
        ) : null}
        {method === "cashapp" ? (
          <>
            <div className="notice">
              Send {money(job.quote_total_cents)} with Cash App to <strong>{cashAppCashtag}</strong>.
              Then enter your $cashtag. {job.is_in_person_quote ? "Zippy confirms receipt before your mechanic starts work." : "Zippy confirms receipt before your mechanic is notified."}
            </div>
            <label>Your Cash App $cashtag
              <input value={payerHandle} onChange={(e) => setPayerHandle(e.target.value)} placeholder="$YourName" required />
            </label>
          </>
        ) : null}
        {error ? <div className="error">{error}</div> : null}
        {method === "card" && !cardEnabled ? null : (
          <button className="btn primary block" disabled={busy}>
            {busy ? "Working…" : method === "card" ? "Pay by card" : method === "zelle" ? "I sent the payment" : "I sent the Cash App payment"}
          </button>
        )}
      </form>
      <p className="footer-note"><Link href={jobPath}>Back to this visit</Link></p>
    </main>
  );
}
