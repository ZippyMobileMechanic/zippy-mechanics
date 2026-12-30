"use client";

import { awaitingInPersonQuote, type InPersonFields } from "@/lib/in-person-quotes";

import { WarrantyNote } from "@/components/Warranty";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { Brand } from "@/components/Brand";
import { ScanToPayQr } from "@/components/ScanToPayQr";
import { api, money } from "@/lib/client";

type BatchJob = InPersonFields & {
  id: string;
  status: string;
  payment_status: string;
  vehicle_year: number;
  vehicle_make: string;
  vehicle_model: string;
  stock_number: string;
  vin: string;
  quote_total_cents: number;
  mechanic_name: string | null;
};

type Batch = {
  jobs: BatchJob[];
  unpaidCount: number;
  unpaidTotalCents: number;
  totalCents: number;
  platformFeeCents: number;
  mechanicPayoutCents: number;
  platformFeePercent: number;
  pendingCount?: number;
  zelleRecipient: string;
  cashAppCashtag: string;
};

type Method = "card" | "zelle" | "cashapp";

export default function DealershipPayPage() {
  const { batch } = useParams<{ batch: string }>();
  const router = useRouter();
  const [data, setData] = useState<Batch | null>(null);
  const [method, setMethod] = useState<Method>("zelle");
  const [cardEnabled, setCardEnabled] = useState(false);
  const [payerHandle, setPayerHandle] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get("session_id");
    const confirm = params.get("card") === "success" && sessionId
      ? api("/api/payments/confirm-card", { method: "POST", body: JSON.stringify({ sessionId }) }).catch(() => undefined)
      : Promise.resolve();
    void confirm.then(() => api<Batch>("/api/dealership/batches/" + batch)
      .then(setData)
      .then(() => api<{ cardEnabled?: boolean }>("/api/payments/config"))
      .then((config) => setCardEnabled(Boolean(config.cardEnabled)))
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load this request.")));
  }, [batch]);

  async function pay(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (method === "card") {
        const checkout = await api<{ mode: string; url?: string; message?: string }>("/api/dealership/batches/" + batch + "/checkout", { method: "POST" });
        if (checkout.mode === "stripe" && checkout.url) {
          window.location.href = checkout.url;
          return;
        }
        setCardEnabled(false);
        setError(checkout.message || "Card payments coming soon — scan to pay or use Cash App");
        return;
      }
      await api("/api/dealership/batches/" + batch + "/pay", {
        method: "POST",
        body: JSON.stringify({ method, payerHandle }),
      });
      router.push("/dealership");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not report payment.");
    } finally {
      setBusy(false);
    }
  }

  if (!data) return <main className="shell"><p>{error || "Loading payment…"}</p></main>;
  const amount = data.unpaidCount > 0 ? data.unpaidTotalCents : data.totalCents;

  return (
    <main className="shell">
      <Brand href="/dealership" />
      <h1 style={{ marginTop: 16 }}>Pay for the one-time service</h1>
      <p className="muted">{data.jobs.length} vehicle{data.jobs.length === 1 ? "" : "s"} {data.jobs[0]?.mechanic_name ? "with " + data.jobs[0].mechanic_name : "· A mechanic is being assigned shortly"}</p>
      <div className="card split">
        {data.jobs.map((job) => (
          <div className="spread" key={job.id}>
            <span>{job.stock_number ? "Stock " + job.stock_number + " · " : job.vin ? "VIN " + job.vin + " · " : ""}{job.vehicle_year} {job.vehicle_make} {job.vehicle_model}</span>
            <span>{awaitingInPersonQuote(job) ? <Link href={"/dealership/jobs/" + job.id}>Quote in person</Link> : job.is_in_person_quote && job.in_person_quote_status !== "approved" ? <Link href={"/dealership/jobs/" + job.id}>Review final quote</Link> : money(job.quote_total_cents)}</span>
          </div>
        ))}
        <div className="spread"><strong>Total due to Zippy</strong><strong>{data.jobs.length > 0 && data.jobs.every((job) => awaitingInPersonQuote(job)) ? "Quote in person" : money(amount)}</strong></div>
      </div>

      <div className="notice" style={{ marginTop: 12 }} data-pay-zippy>Pay Zippy directly. Your mechanic or technician never collects payment.</div>
      <WarrantyNote />
      {data.pendingCount ? (
        <div className="notice" style={{ marginTop: 12 }}>Payment pending owner confirmation. Zippy will confirm receipt of your payment.</div>
      ) : null}
      {data.unpaidCount === 0 ? (
        <div className="notice" style={{ marginTop: 12 }}>{data.pendingCount ? "Thanks! Your payment was reported to Zippy." : data.jobs.some((job) => job.is_in_person_quote && job.in_person_quote_status !== "approved" && !["cancelled", "declined"].includes(job.status)) ? "Nothing is due yet. Final quotes must be approved before payment." : "This request is already paid."} <Link href="/dealership">Back to the dealership desk</Link></div>
      ) : (
        <>
          <div className="chips" style={{ marginTop: 14 }}>
            <button type="button" className={"chip " + (method === "card" ? "on" : "")} onClick={() => setMethod("card")}>Debit / credit card</button>
            <button type="button" className={"chip " + (method === "zelle" ? "on" : "")} onClick={() => setMethod("zelle")}>Scan to pay</button>
            <button type="button" className={"chip " + (method === "cashapp" ? "on" : "")} onClick={() => setMethod("cashapp")}>Cash App</button>
          </div>
          <form className="card stack" style={{ marginTop: 12 }} onSubmit={pay}>
            {method === "card" ? (
              cardEnabled ? (
                <div className="notice">Pay {money(amount)} by debit or credit card on Stripe&apos;s secure checkout. Card payments go to Zippy.</div>
              ) : (
                <div className="notice" data-card-coming-soon>Card payments coming soon — scan to pay or use Cash App</div>
              )
            ) : null}
            {method === "zelle" ? (
              <>
                <ScanToPayQr />
                <div className="notice">
                  Scan the code with your banking app and pay the exact total. Put job number <strong>{batch.slice(0, 8).toUpperCase()}</strong> in the memo.
                  Then enter the name, email or phone you paid from. Zippy confirms receipt.
                </div>
                <label>Name, email or phone you paid from
                  <input value={payerHandle} onChange={(e) => setPayerHandle(e.target.value)} placeholder="you@email.com" required />
                </label>
              </>
            ) : null}
            {method === "cashapp" ? (
              <>
                <div className="notice">
                  Send {money(amount)} with Cash App to <strong>{data.cashAppCashtag}</strong>.
                  Then enter your $cashtag. Zippy confirms receipt.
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
        </>
      )}
      <p className="footer-note"><Link href="/dealership">Back to the dealership desk</Link></p>
    </main>
  );
}
