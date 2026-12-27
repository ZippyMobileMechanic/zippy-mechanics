"use client";

import { useCallback, useEffect, useState } from "react";
import { EmptyState } from "@/components/EmptyState";
import { api, money, when } from "@/lib/client";

type AdOrder = {
  id: string;
  order_number: string;
  plan: string;
  plan_label: string;
  billing: "monthly" | "yearly";
  amount_cents: number;
  company: string;
  contact_name: string;
  email: string;
  phone: string;
  status: "awaiting_payment" | "paid" | "taken_down";
  website_url: string;
  logo_bytes: number;
  logo_version: string;
  paid_at: string | null;
  expires_at: string | null;
  created_at: string;
  expired: boolean;
  live: boolean;
};

function stateLabel(o: AdOrder): string {
  if (o.status === "taken_down") return "Taken down";
  if (o.status === "awaiting_payment") return "Awaiting payment";
  if (o.expired) return "Expired";
  if (!o.live) return "Paid – waiting for logo";
  return "Live";
}

function day(iso: string | null): string {
  return iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—";
}

/** Owner desk "Ad orders" list: paid advertising orders, with Mark paid and Take down. */
export function AdminAdOrders() {
  const [orders, setOrders] = useState<AdOrder[] | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await api<{ orders: AdOrder[] }>("/api/admin/ad-orders");
      setOrders(data.orders);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load ad orders.");
      setOrders([]);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function act(o: AdOrder, action: "mark_paid" | "take_down") {
    if (action === "mark_paid" && o.status === "paid" && !o.expired && !window.confirm("Restart this ad's paid period from today?")) return;
    if (action === "take_down" && !window.confirm("Take down the ad for " + o.company + "?")) return;
    setBusy(o.id);
    setError("");
    try {
      await api("/api/admin/ad-orders/" + o.id, { method: "POST", body: JSON.stringify({ action }) });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the ad order.");
    } finally {
      setBusy("");
    }
  }

  const all = orders ?? [];
  const waiting = all.filter((o) => o.status === "awaiting_payment").length;

  return (
    <section className="stack" style={{ marginTop: 18 }} id="ad-orders">
      <div className="spread">
        <h2>Ad orders</h2>
        <span className="pill">{waiting} awaiting payment</span>
      </div>
      <p className="muted">
        Companies that checked out an advertising plan. When the payment arrives with the order number in the note, tap Mark paid to put the ad on the home page.
        Monthly ads run for 1 month and yearly ads for 1 year from the day you mark them paid, then come down automatically.
      </p>
      {error ? <div className="error">{error}</div> : null}
      {orders !== null && all.length === 0 ? <EmptyState>No ad orders yet.</EmptyState> : null}
      {all.map((o) => (
        <div className="card stack ad-order-admin" key={o.id}>
          <div className="spread">
            <strong>{o.company}</strong>
            <span className={"pill " + (o.live ? "mint" : "")}>{stateLabel(o)}</span>
          </div>
          <div className="muted">Order {o.order_number} · {o.plan_label} · {o.billing === "yearly" ? "Yearly" : "Monthly"} · {money(o.amount_cents)}</div>
          <div className="muted">{o.contact_name} · {o.email}{o.phone ? " · " + o.phone : ""} · {when(o.created_at)}</div>
          {o.paid_at ? <div className="muted">Paid {day(o.paid_at)} · Expires {day(o.expires_at)}</div> : null}
          <div className="ad-logo-current">
            {o.logo_bytes > 0 ? (
              <img src={"/api/ads/" + o.id + "/logo?admin=1&v=" + o.logo_version} alt={o.company + " logo"} />
            ) : (
              <span className="muted">No logo uploaded yet</span>
            )}
          </div>
          <div className="muted">
            Website: {o.website_url ? <a href={o.website_url} target="_blank" rel="noopener noreferrer">{o.website_url}</a> : "not entered yet"}
          </div>
          <div className="row" style={{ flexWrap: "wrap" }}>
            {o.status !== "paid" || o.expired ? (
              <button type="button" className="btn mint" disabled={busy === o.id} onClick={() => void act(o, "mark_paid")}>Mark paid</button>
            ) : null}
            {o.status !== "taken_down" ? (
              <button type="button" className="btn danger" disabled={busy === o.id} onClick={() => void act(o, "take_down")}>Take down</button>
            ) : (
              <button type="button" className="btn secondary" disabled={busy === o.id} onClick={() => void act(o, "mark_paid")}>Put back up (mark paid)</button>
            )}
          </div>
        </div>
      ))}
    </section>
  );
}
