"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { Brand } from "@/components/Brand";
import { api, money } from "@/lib/client";

type BatchJob = {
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
  zelleRecipient: string;
  cashAppCashtag: string;
};

type Method = "card" | "zelle" | "cashapp";

export default function DealershipPayPage() {
  const { batch } = useParams<{ batch: string }>();
  const router = useRouter();
  const [data, setData] = useState<Batch | null>(null);
  const [method, setMethod] = useState<Method>("zelle");
  const [cardNumber, setCardNumber] = useState("4242424242424242");
  const [payerHandle, setPayerHandle] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<Batch>("/api/dealership/batches/" + batch)
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load this request."));
  }, [batch]);

  async function pay(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/api/dealership/batches/" + batch + "/pay", {
        method: "POST",
        body: JSON.stringify(method === "card" ? { method, cardNumber } : { method, payerHandle }),
      });
      router.push("/dealership");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not confirm payment.");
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
      <p className="muted">{data.jobs.length} vehicle{data.jobs.length === 1 ? "" : "s"} with {data.jobs[0]?.mechanic_name}</p>
      <div className="card split">
        {data.jobs.map((job) => (
          <div className="spread" key={job.id}>
            <span>{job.stock_number ? "Stock " + job.stock_number + " · " : job.vin ? "VIN " + job.vin + " · " : ""}{job.vehicle_year} {job.vehicle_make} {job.vehicle_model}</span>
            <span>{money(job.quote_total_cents)}</span>
          </div>
        ))}
        <div className="spread"><strong>Total</strong><strong>{money(amount)}</strong></div>
        <div className="spread"><span>Mechanic payout</span><span>{money(data.mechanicPayoutCents)}</span></div>
        <div className="spread"><span>Zippy platform fee ({data.platformFeePercent}%)</span><span>{money(data.platformFeeCents)}</span></div>
      </div>

      {data.unpaidCount === 0 ? (
        <div className="notice" style={{ marginTop: 12 }}>This request is already paid. <Link href="/dealership">Back to the dealership desk</Link></div>
      ) : (
        <>
          <div className="chips" style={{ marginTop: 14 }}>
            <button type="button" className={"chip " + (method === "card" ? "on" : "")} onClick={() => setMethod("card")}>Card</button>
            <button type="button" className={"chip " + (method === "zelle" ? "on" : "")} onClick={() => setMethod("zelle")}>Zelle</button>
            <button type="button" className={"chip " + (method === "cashapp" ? "on" : "")} onClick={() => setMethod("cashapp")}>Cash App</button>
          </div>
          <form className="card stack" style={{ marginTop: 12 }} onSubmit={pay}>
            {method === "card" ? (
              <>
                <div className="notice">Demo card checkout. No real card is charged in this preview.</div>
                <label>Card number
                  <input value={cardNumber} onChange={(e) => setCardNumber(e.target.value)} inputMode="numeric" autoComplete="cc-number" />
                </label>
              </>
            ) : null}
            {method === "zelle" ? (
              <>
                <div className="notice">
                  Send {money(amount)} with Zelle to <strong>{data.zelleRecipient}</strong>.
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
                  Send {money(amount)} with Cash App to <strong>{data.cashAppCashtag}</strong>.
                  This preview records the payment so the mechanic can be notified.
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
        </>
      )}
      <p className="footer-note"><Link href="/dealership">Back to the dealership desk</Link></p>
    </main>
  );
}
