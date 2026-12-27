"use client";

import { useCallback, useEffect, useState } from "react";
import { EmptyState } from "@/components/EmptyState";
import { api, money, when } from "@/lib/client";

type PendingPayment = {
  id: string;
  payment_status: string;
  payment_provider: string;
  payment_reference: string;
  payment_reported_at: string | null;
  quote_total_cents: number;
  requester_kind: string;
  status: string;
  vehicle_year: number;
  vehicle_make: string;
  vehicle_model: string;
  is_emergency: boolean;
  is_inspection: boolean;
  is_key_programming: boolean;
  is_towing: boolean;
  customer_name: string;
  customer_email: string;
  mechanic_name: string | null;
  business_name: string;
  kind?: string;
};

type RecentPayment = {
  id: string;
  payment_status: string;
  payment_provider: string;
  payment_reference: string;
  payment_confirmed_at: string;
  quote_total_cents: number;
  customer_name: string;
  requester_kind: string;
};

type Data = { pending: PendingPayment[]; recent: RecentPayment[]; zelleRecipient: string; cashAppCashtag: string };

function kindLabel(p: PendingPayment): string {
  if (p.is_towing) return "Towing";
  if (p.is_key_programming) return "Key Programming";
  if (p.is_inspection) return "Insurance inspection";
  if (p.is_emergency) return "Emergency roadside";
  if (p.requester_kind === "dealership") return "Dealership";
  if (p.requester_kind === "fleet") return "Fleet";
  return "Customer visit";
}

/** Owner desk: confirm Zelle / Cash App payments that payers reported as sent to Zippy. */
export function OwnerPayments({ onChange }: { onChange?: () => void }) {
  const [data, setData] = useState<Data | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setData(await api<Data>("/api/admin/payments"));
  }, []);

  useEffect(() => {
    void load().catch(() => undefined);
    const timer = setInterval(() => void load().catch(() => undefined), 15000);
    return () => clearInterval(timer);
  }, [load]);

  async function act(jobId: string, action: "confirm" | "not_received", kind = "job") {
    if (action === "not_received" && !window.confirm("Mark this payment as not received? The visit goes back to waiting for payment.")) return;
    setBusy(jobId);
    setError("");
    try {
      await api("/api/admin/payments", { method: "POST", body: JSON.stringify({ jobId, action, kind }) });
      await load();
      onChange?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the payment.");
    } finally {
      setBusy("");
    }
  }

  return (
    <section className="stack" style={{ marginTop: 18 }} id="payment-confirmations">
      <h2>Payments pending owner confirmation{data ? ` (${data.pending.length})` : ""}</h2>
      <p className="muted">
        Customers, dealerships, fleets and insurance companies pay Zippy by Zelle to <strong>{data?.zelleRecipient ?? "zippymobilemechanicowner@gmail.com"}</strong> or
        Cash App <strong>{data?.cashAppCashtag ?? "$ZippyMechanics"}</strong>, or by card once card payments are on. When a payer says they sent a Zelle or Cash App payment,
        it waits here. Check that it arrived, then confirm it. The mechanic is notified after you confirm.
      </p>
      {error ? <div className="error">{error}</div> : null}
      {data && data.pending.length === 0 ? <EmptyState>No payments waiting for confirmation.</EmptyState> : null}
      {data?.pending.map((p) => (
        <div className="card stack" key={p.id + (p.kind ?? "")} data-pending-payment={p.id}>
          <div className="spread">
            <strong>{p.business_name || p.customer_name}</strong>
            <span className="pill">Payment pending owner confirmation</span>
          </div>
          <div className="muted">
            {p.kind === "parts" ? "Parts quote · " : ""}{kindLabel(p)} · {p.vehicle_year} {p.vehicle_make} {p.vehicle_model} · {p.mechanic_name ?? "Unassigned"}
            {p.status !== "requested" ? ` · ${p.status}` : ""}
          </div>
          <div className="spread">
            <span>{p.payment_provider === "cashapp" ? "Cash App" : "Zelle"} from {p.payment_reference || "(not given)"}</span>
            <strong>{money(p.quote_total_cents)}</strong>
          </div>
          {p.payment_reported_at ? <div className="muted">Reported {when(p.payment_reported_at)}</div> : null}
          <div className="row" style={{ flexWrap: "wrap" }}>
            <button className="btn mint" disabled={busy === p.id} onClick={() => void act(p.id, "confirm", p.kind ?? "job")}>
              {busy === p.id ? "Saving…" : "Confirm payment received"}
            </button>
            <button className="btn ghost" disabled={busy === p.id} onClick={() => void act(p.id, "not_received", p.kind ?? "job")}>Not received</button>
          </div>
        </div>
      ))}
      {data && data.recent.length > 0 ? (
        <details className="card">
          <summary>Recently confirmed payments ({data.recent.length})</summary>
          <div className="stack" style={{ marginTop: 8 }}>
            {data.recent.map((r) => (
              <div className="spread" key={r.id}>
                <span>{r.customer_name} · {r.payment_provider === "stripe" ? "Card" : r.payment_provider === "cashapp" ? "Cash App" : "Zelle"}{r.payment_reference ? " " + r.payment_reference : ""}</span>
                <span className="muted">{money(r.quote_total_cents)} · {when(r.payment_confirmed_at)}</span>
              </div>
            ))}
          </div>
        </details>
      ) : null}
    </section>
  );
}

export type PayoutDraft = { method: string; paidDate: string; note: string };

/** Method, date and note the owner records when paying a mechanic. */
export function PayoutFields({ id, value, onChange }: { id: string; value: PayoutDraft; onChange: (next: PayoutDraft) => void }) {
  return (
    <div className="row" style={{ flexWrap: "wrap", alignItems: "flex-end", gap: 8 }} data-payout-fields={id}>
      <label style={{ flex: "1 1 120px" }}>Paid by
        <select value={value.method} onChange={(e) => onChange({ ...value, method: e.target.value })}>
          <option value="zelle">Zelle</option>
          <option value="cashapp">Cash App</option>
          <option value="other">Other</option>
        </select>
      </label>
      <label style={{ flex: "1 1 140px" }}>Date paid
        <input type="date" value={value.paidDate} onChange={(e) => onChange({ ...value, paidDate: e.target.value })} />
      </label>
      <label style={{ flex: "2 1 180px" }}>Note (optional)
        <input value={value.note} onChange={(e) => onChange({ ...value, note: e.target.value })} maxLength={300} placeholder="e.g. confirmation number" />
      </label>
    </div>
  );
}
