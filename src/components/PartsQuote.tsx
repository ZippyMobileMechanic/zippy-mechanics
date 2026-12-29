"use client";

import { WarrantyNote } from "@/components/Warranty";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { api, money } from "@/lib/client";
import { ScanToPayQr } from "@/components/ScanToPayQr";

type Quote = {
  status: "none" | "draft" | "sent" | "approved" | "declined" | "paid";
  customerLabel: string;
  declineNote: string;
  paymentStatus: string;
  paymentPendingConfirmation: boolean;
  paid: boolean;
  totalCents: number;
  parts: { id: string; code: string; name: string; customerPriceCents: number }[];
};
type Data = { quote: Quote | null; cardEnabled: boolean; zelleRecipient: string; cashAppCashtag: string; cardComingSoon: string };
type Method = "zelle" | "cashapp" | "card";

/** Customer / dealership / fleet / insurer: review the mechanic's parts quote, approve or decline, then pay Zippy. */
export function PartsQuote({ jobId }: { jobId: string }) {
  const [data, setData] = useState<Data | null>(null);
  const [method, setMethod] = useState<Method>("zelle");
  const [handle, setHandle] = useState("");
  const [note, setNote] = useState("");
  const [declining, setDeclining] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setData(await api<Data>(`/api/jobs/${jobId}/parts-quote`));
  }, [jobId]);

  useEffect(() => {
    void load().catch(() => undefined);
    const timer = setInterval(() => void load().catch(() => undefined), 4000);
    return () => clearInterval(timer);
  }, [load]);

  async function act(body: Record<string, unknown>) {
    setBusy(true);
    setError("");
    try {
      await api(`/api/jobs/${jobId}/parts-quote`, { method: "POST", body: JSON.stringify(body) });
      setDeclining(false);
      setNote("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the parts quote.");
    } finally {
      setBusy(false);
    }
  }

  async function pay(event: FormEvent) {
    event.preventDefault();
    if (method === "card") {
      setBusy(true);
      setError("");
      try {
        const res = await api<{ mode: string; url?: string; message?: string }>(`/api/jobs/${jobId}/parts-quote`, { method: "POST", body: JSON.stringify({ action: "card" }) });
        if (res.mode === "stripe" && res.url) {
          window.location.href = res.url;
          return;
        }
        setError(res.message || data?.cardComingSoon || "Card payments coming soon");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not start card checkout.");
      } finally {
        setBusy(false);
      }
      return;
    }
    await act({ action: "pay", method, payerHandle: handle });
  }

  const quote = data?.quote;
  if (!data || !quote) return null;
  const total = money(quote.totalCents);

  return (
    <div className="card stack parts-quote" data-parts-quote={quote.status} style={{ marginTop: 12 }}>
      <div className="spread">
        <strong style={{ color: "var(--zip-dark)" }}>Parts quote from your mechanic</strong>
        <span className={"pill " + (quote.paid ? "mint" : "gold-badge")} data-parts-quote-status>
          {quote.paid ? "Paid" : quote.status === "sent" ? "Needs your approval" : quote.status === "approved" ? (quote.paymentPendingConfirmation ? "Payment pending confirmation" : "Approved") : "Declined"}
        </span>
      </div>
      <div className="muted">{quote.customerLabel}</div>
      {quote.status !== "declined" ? <WarrantyNote /> : null}
      <div className="split">
        {quote.parts.map((p) => (
          <div className="spread" key={p.id}>
            <span>{p.name}{p.code ? <span className="muted"> · {p.code}</span> : null}</span>
            <span>{money(p.customerPriceCents)}</span>
          </div>
        ))}
        <div className="spread"><span>Parts total</span><strong>{total}</strong></div>
      </div>
      {quote.declineNote ? <div className="muted">Your note: {quote.declineNote}</div> : null}
      {error ? <div className="error" role="alert">{error}</div> : null}

      {quote.status === "sent" ? (
        <div className="stack">
          <div className="muted">Approve the parts to continue. After you approve, pay Zippy for the parts. Your mechanic buys the parts only after Zippy confirms the payment.</div>
          <button className="btn primary block" disabled={busy} onClick={() => void act({ action: "approve" })}>Approve parts quote</button>
          {!declining ? (
            <button className="btn secondary block" disabled={busy} onClick={() => setDeclining(true)}>Decline</button>
          ) : (
            <div className="stack">
              <label>Reason (optional)<input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Tell your mechanic what to change" /></label>
              <button className="btn danger block" disabled={busy} onClick={() => void act({ action: "decline", note })}>Confirm decline</button>
              <button className="btn ghost block" onClick={() => setDeclining(false)}>Cancel</button>
            </div>
          )}
        </div>
      ) : null}

      {quote.status === "approved" && quote.paymentPendingConfirmation ? (
        <div className="notice" data-payment-pending>Payment pending owner confirmation. Zippy will confirm receipt of your parts payment, then your mechanic can buy the parts.</div>
      ) : null}

      {quote.status === "approved" && !quote.paymentPendingConfirmation ? (
        <form className="stack" onSubmit={pay} data-parts-pay>
          <div className="notice" data-pay-zippy>Pay Zippy directly. Your mechanic or technician never collects payment.</div>
          <div className="chips">
            <button type="button" className={`chip ${method === "zelle" ? "on" : ""}`} onClick={() => { setMethod("zelle"); setError(""); setHandle(""); }}>Scan to pay</button>
            <button type="button" className={`chip ${method === "cashapp" ? "on" : ""}`} onClick={() => { setMethod("cashapp"); setError(""); setHandle(""); }}>Cash App</button>
            <button type="button" className={`chip ${method === "card" ? "on" : ""}`} onClick={() => { setMethod("card"); setError(""); }}>Debit / credit card</button>
          </div>
          {method === "card" ? (
            data.cardEnabled ? (
              <div className="notice">Pay {total} by debit or credit card on Stripe&apos;s secure checkout. Card payments go to Zippy.</div>
            ) : (
              <div className="notice" data-card-coming-soon>{data.cardComingSoon}</div>
            )
          ) : null}
          {method === "zelle" ? (
            <>
              <ScanToPayQr />
              <div className="notice">Scan the code with your banking app and pay the exact total. Put job number <strong>{jobId.slice(0, 8).toUpperCase()}</strong> in the memo. Then enter the name, email or phone you paid from.</div>
              <label>Name, email or phone you paid from<input value={handle} onChange={(e) => setHandle(e.target.value)} placeholder="you@email.com" required /></label>
            </>
          ) : null}
          {method === "cashapp" ? (
            <>
              <div className="notice">Send {total} with Cash App to <strong>{data.cashAppCashtag}</strong>. Then enter your $cashtag.</div>
              <label>Your Cash App $cashtag<input value={handle} onChange={(e) => setHandle(e.target.value)} placeholder="$YourName" required /></label>
            </>
          ) : null}
          {method === "card" && !data.cardEnabled ? null : (
            <button className="btn primary block" disabled={busy}>
              {busy ? "Working…" : method === "card" ? "Pay by card" : method === "zelle" ? "I sent the payment" : "I sent the Cash App payment"}
            </button>
          )}
          {!declining ? <button type="button" className="btn ghost block" disabled={busy} onClick={() => setDeclining(true)}>Decline instead</button> : (
            <div className="stack">
              <label>Reason (optional)<input value={note} onChange={(e) => setNote(e.target.value)} /></label>
              <button type="button" className="btn danger block" disabled={busy} onClick={() => void act({ action: "decline", note })}>Confirm decline</button>
            </div>
          )}
        </form>
      ) : null}

      {quote.paid ? <div className="notice">Thank you. Zippy received your parts payment.</div> : null}
    </div>
  );
}
