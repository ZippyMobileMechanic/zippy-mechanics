"use client";

import { useParams, useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { Brand } from "@/components/Brand";
import { api, money } from "@/lib/client";
import { PLAN_DISCLAIMER } from "@/lib/plan-copy";
import { requesterHome, requesterJobPath } from "@/lib/routes";

type Job = {
  id: string;
  status: string;
  payment_status: string;
  quote_total_cents: number;
  quote_labor_cents?: number;
  labor_covered_cents?: number;
  mechanic_payout_cents: number;
  platform_fee_cents: number;
  mechanic_name: string | null;
  requester_kind: string;
  is_emergency?: boolean;
  roadside_type?: string;
  is_inspection?: boolean;
  claim_number?: string;
  vehicle_year: number;
  vehicle_make: string;
  vehicle_model: string;
};

type Method = "card" | "zelle" | "cashapp";

export default function PayPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [job, setJob] = useState<Job | null>(null);
  const [method, setMethod] = useState<Method>("card");
  const [mode, setMode] = useState<"demo" | "stripe">("demo");
  const [reason, setReason] = useState("");
  const [zelleRecipient, setZelleRecipient] = useState("onemanmovertransport@gmail.com");
  const [cashAppCashtag, setCashAppCashtag] = useState("$ZippyMechanics");
  const [cardNumber, setCardNumber] = useState("4242424242424242");
  const [payerHandle, setPayerHandle] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const jobPath = requesterJobPath(job?.requester_kind ?? "customer", id);

  useEffect(() => {
    void (async () => {
      const data = await api<{ job: Job }>(`/api/jobs/${id}`);
      setJob(data.job);
      if (data.job.payment_status !== "unpaid" && data.job.payment_status !== "stripe_requires_payment") {
        router.replace(requesterJobPath(data.job.requester_kind, id));
        return;
      }
      const config = await api<{ zelleRecipient: string; cashAppCashtag: string }>("/api/payments/config");
      setZelleRecipient(config.zelleRecipient);
      setCashAppCashtag(config.cashAppCashtag);
      const checkout = await api<{ mode: "demo" | "stripe"; reason?: string }>(`/api/jobs/${id}/checkout`, { method: "POST" });
      setMode(checkout.mode);
      setReason(checkout.reason ?? "");
    })().catch((err) => {
      setError(err instanceof Error ? err.message : "Could not load payment.");
    });
  }, [id, router]);

  async function startCard() {
    setError("");
    const checkout = await api<{
      mode: "demo" | "stripe";
      reason?: string;
      zelleRecipient?: string;
      cashAppCashtag?: string;
    }>(`/api/jobs/${id}/checkout`, { method: "POST" });
    setMode(checkout.mode);
    setReason(checkout.reason ?? "");
    if (checkout.zelleRecipient) setZelleRecipient(checkout.zelleRecipient);
    if (checkout.cashAppCashtag) setCashAppCashtag(checkout.cashAppCashtag);
  }

  async function choose(next: Method) {
    setMethod(next);
    setError("");
    setPayerHandle("");
    if (next === "card") {
      try {
        await startCard();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not start card checkout.");
      }
    }
  }

  async function pay(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (method === "card" && mode === "demo" && !reason) await startCard();
      await api(`/api/jobs/${id}/pay`, {
        method: "POST",
        body: JSON.stringify(
          method === "card"
            ? { method: "card", cardNumber }
            : { method, payerHandle },
        ),
      });
      router.push(jobPath);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not confirm payment.");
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

  return (
    <main className="shell">
      <Brand href={requesterHome(job.requester_kind)} />
      <h1 style={{ marginTop: 16 }}>{job.is_inspection ? "Pay for the claim photo inspection" : job.is_emergency ? "Pay for emergency roadside help" : "Pay for this visit"}</h1>
      <p className="muted">{job.vehicle_year} {job.vehicle_make} {job.vehicle_model}{job.mechanic_name ? " with " + job.mechanic_name : job.is_inspection ? " · claim " + (job.claim_number ?? "") + " · nearest available mechanics" : " · nearest available mechanics"}</p>
      <div className="card split">
        {job.is_emergency && job.roadside_type === "gas" ? (
          <div className="spread"><span>5 gallons of gas</span><span><span className="pill gold-badge">FREE GAS</span> {money(0)} / Free</span></div>
        ) : null}
        {job.labor_covered_cents ? (
          <>
            <div className="spread"><span>Labor</span><span>{money(job.quote_labor_cents ?? 0)}</span></div>
            <div className="spread"><span>Monthly Plan covers labor (up to $500/month)</span><span>-{money(job.labor_covered_cents)}</span></div>
            <div className="muted">{PLAN_DISCLAIMER}</div>
          </>
        ) : null}
        <div className="spread"><strong>Total</strong><strong>{money(job.quote_total_cents)}</strong></div>
        <div className="spread"><span>Mechanic payout</span><span>{money(job.mechanic_payout_cents)}</span></div>
        <div className="spread"><span>Zippy platform fee</span><span>{money(job.platform_fee_cents)}</span></div>
      </div>

      <div className="chips" style={{ marginTop: 14 }}>
        <button type="button" className={`chip ${method === "card" ? "on" : ""}`} onClick={() => void choose("card")}>Card</button>
        <button type="button" className={`chip ${method === "zelle" ? "on" : ""}`} onClick={() => void choose("zelle")}>Zelle</button>
        <button type="button" className={`chip ${method === "cashapp" ? "on" : ""}`} onClick={() => void choose("cashapp")}>Cash App</button>
      </div>

      {method === "card" && mode === "stripe" ? (
        <div className="notice" style={{ marginTop: 12 }}>
          This mechanic is set up for a live Stripe hold. Finish the card authorization in Stripe, or pay with Zelle or Cash App.
        </div>
      ) : (
        <form className="card stack" style={{ marginTop: 12 }} onSubmit={pay}>
          {method === "card" ? (
            <>
              <div className="notice">{reason || "Card checkout. Use the demo card if Stripe is not connected. No real card is charged in demo mode."}</div>
              <label>Card number
                <input value={cardNumber} onChange={(e) => setCardNumber(e.target.value)} inputMode="numeric" autoComplete="cc-number" />
              </label>
            </>
          ) : null}
          {method === "zelle" ? (
            <>
              <div className="notice">
                Send {money(job.quote_total_cents)} with Zelle to <strong>{zelleRecipient}</strong>.
                This preview records the payment so the mechanic can be notified. No real Zelle transfer is pulled automatically.
              </div>
              <label>Zelle email or phone you paid from
                <input value={payerHandle} onChange={(e) => setPayerHandle(e.target.value)} placeholder="you@email.com" required />
              </label>
            </>
          ) : null}
          {method === "cashapp" ? (
            <>
              <div className="notice">
                Send {money(job.quote_total_cents)} with Cash App to <strong>{cashAppCashtag}</strong>.
                This preview records the payment so the mechanic can be notified. No real Cash App transfer is pulled automatically.
              </div>
              <label>Your Cash App $cashtag
                <input value={payerHandle} onChange={(e) => setPayerHandle(e.target.value)} placeholder="$YourName" required />
              </label>
            </>
          ) : null}
          {error ? <div className="error">{error}</div> : null}
          <button className="btn primary block" disabled={busy}>
            {busy ? "Confirming…" : method === "card" ? "Authorize card hold" : method === "zelle" ? "Confirm Zelle payment" : "Confirm Cash App payment"}
          </button>
        </form>
      )}
      {method === "card" && mode !== "stripe" && error && !reason ? <div className="error" style={{ marginTop: 12 }}>{error}</div> : null}
    </main>
  );
}
