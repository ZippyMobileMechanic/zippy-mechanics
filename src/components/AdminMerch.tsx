"use client";

import { useCallback, useEffect, useState } from "react";
import { api, money, when } from "@/lib/client";

type Product = { id: string; name: string; price_cents: number; sizes: string[]; coming_soon: boolean; fulfillment: string };
type Variant = { product_id: string; size: string; printful_sync_variant_id: string };
type Order = {
  id: string;
  status: string;
  amount_cents: number;
  customer_email: string;
  customer_name: string;
  ship_line1: string;
  ship_line2: string;
  ship_city: string;
  ship_state: string;
  ship_postal: string;
  printful_order_id: string;
  printful_status: string;
  error: string;
  created_at: string;
  self_fulfillment: string;
  self_shipped_at: string | null;
  order_number: string;
  payment_method: string;
  items: { product_name: string; size: string; quantity: number; fulfillment: string }[];
};
type Data = {
  products: Product[];
  variants: Variant[];
  readiness: { open: boolean; stripe: boolean; printful: boolean; missingVariants: string[] };
  orders: Order[];
  notify: { email: string; created_at: string }[];
};

const STATUS: Record<string, string> = {
  pending_payment: "Checkout started (not paid)",
  awaiting_payment: "Awaiting payment",
  cancelled: "Cancelled",
  paid: "Paid – not yet sent to Printful",

  sent_to_printful: "Paid – sent to Printful",
  failed: "Printful failed – add billing card / retry",
  expired: "Checkout expired",
};

export function AdminMerch() {
  const [data, setData] = useState<Data | null>(null);
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [variants, setVariants] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const d = await api<Data>("/api/admin/merch");
      setData(d);
      setPrices(Object.fromEntries(d.products.map((p) => [p.id, (p.price_cents / 100).toFixed(2)])));
      setVariants(Object.fromEntries(d.variants.map((v) => [v.product_id + "|" + v.size, v.printful_sync_variant_id])));
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function save() {
    if (!data) return;
    setError("");
    setMsg("");
    try {
      await api("/api/admin/merch", {
        method: "POST",
        body: JSON.stringify({
          prices: data.products.filter((p) => !p.coming_soon).map((p) => ({ id: p.id, priceCents: Math.round(Number(prices[p.id]) * 100) })),
          variants: data.variants.map((v) => ({ productId: v.product_id, size: v.size, syncVariantId: variants[v.product_id + "|" + v.size] ?? "" })),
        }),
      });
      setMsg("Saved.");
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function markShipped(id: string) {
    setError("");
    setMsg("");
    try {
      await api("/api/admin/merch/orders/" + id, { method: "POST", body: JSON.stringify({ action: "mark_shipped" }) });
      setMsg("Marked as shipped by hand.");
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function orderAction(id: string, action: "mark_paid" | "cancel") {
    if (action === "cancel" && !window.confirm("Cancel this unpaid order?")) return;
    setError("");
    setMsg("");
    try {
      const r = await api<{ status: string; error: string }>("/api/admin/merch/orders/" + id, { method: "POST", body: JSON.stringify({ action }) });
      if (action === "cancel") setMsg("Order cancelled.");
      else if (r.status === "failed") setMsg("Marked paid. Printful failed – add billing card / retry. " + r.error);
      else setMsg("Marked paid.");
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function retry(id: string) {
    setError("");
    setMsg("");
    try {
      const r = await api<{ status: string; error: string }>("/api/admin/merch/orders/" + id, { method: "POST" });
      setMsg(r.status === "sent_to_printful" ? "Sent to Printful." : "Printful still failed: " + r.error);
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  const r = data?.readiness;
  return (
    <section className="stack" style={{ marginTop: 18 }} id="merch-store">
      <h2>Merch Store</h2>
      {error ? <div className="error">{error}</div> : null}
      {msg ? <div className="notice">{msg}</div> : null}
      {r ? (
        <div className="card stack">
          <p><strong>Store status:</strong> {r.open ? "Open for orders (Scan to pay QR or Cash App; you mark orders paid)" : "Opening soon (checkout disabled)"}</p>
          <p className="muted">Stripe card payments: {r.stripe ? "connected" : "not set up (STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET)"}</p>
          <p className="muted">Printful: {r.printful ? "connected" : "not set up (PRINTFUL_API_KEY)"}</p>
          {r.missingVariants.length > 0 ? <p className="muted">Missing Printful sync variant IDs: {r.missingVariants.join(", ")}</p> : null}
          <p className="muted">All merch sales go to Zippy. Mechanics get no share of merch.</p>
        </div>
      ) : null}

      {data ? (
        <div className="card stack">
          <h3>Products, prices and Printful IDs</h3>
          {data.products.filter((p) => !p.coming_soon).map((p) => (
            <div key={p.id} className="merch-admin-product">
              <label>{p.name} price ($)
                <input inputMode="decimal" value={prices[p.id] ?? ""} onChange={(e) => setPrices((m) => ({ ...m, [p.id]: e.target.value }))} />
              </label>
              {p.fulfillment === "self" ? (
                <p className="muted">Shipped by Zippy (not Printful){p.sizes.length > 0 ? " · sizes " + p.sizes.join(", ") : ""}</p>
              ) : (
              <div className="merch-admin-variants">
                {data.variants.filter((v) => v.product_id === p.id).map((v) => (
                  <label key={v.size || "one"}>{v.size ? "Size " + v.size : "One size"} · Printful sync variant ID
                    <input inputMode="numeric" placeholder="e.g. 4012345678" value={variants[v.product_id + "|" + v.size] ?? ""} onChange={(e) => setVariants((m) => ({ ...m, [v.product_id + "|" + v.size]: e.target.value }))} />
                  </label>
                ))}
              </div>
              )}
            </div>
          ))}
          <button type="button" className="btn primary" onClick={() => void save()}>Save merch settings</button>
        </div>
      ) : null}

      {data ? (
        <div className="card stack">
          <h3>Merch orders ({data.orders.length})</h3>
          {data.orders.length === 0 ? <p className="muted">No merch orders yet.</p> : null}
          {data.orders.map((o) => (
            <div key={o.id} className="merch-admin-order">
              <p><strong>{o.status === "paid" && o.items.length > 0 && o.items.every((i) => i.fulfillment === "self") ? "Paid – ship by hand (not Printful)" : STATUS[o.status] ?? o.status}</strong> · {money(o.amount_cents)} · {when(o.created_at)}</p>
              {o.order_number ? <p>Order number: <strong>{o.order_number}</strong>{o.status === "awaiting_payment" ? " · check the payment note for this number" : ""}</p> : null}
              <p className="muted">{o.items.map((i) => `${i.product_name}${i.size ? " " + i.size : ""} × ${i.quantity}${i.fulfillment === "self" ? " (ship by hand)" : ""}`).join(", ")}</p>
              {o.status === "awaiting_payment" ? (
                <div className="row">
                  <button type="button" className="btn primary" onClick={() => void orderAction(o.id, "mark_paid")}>Mark paid</button>
                  <button type="button" className="btn ghost" onClick={() => void orderAction(o.id, "cancel")}>Cancel order</button>
                </div>
              ) : null}
              {o.status !== "awaiting_payment" && o.self_fulfillment === "to_ship" ? (
                <p><strong>Ship by hand:</strong> {o.items.filter((i) => i.fulfillment === "self").map((i) => `${i.product_name}${i.size ? " " + i.size : ""} × ${i.quantity}`).join(", ")}</p>
              ) : null}
              {o.self_fulfillment === "shipped" ? <p className="muted">Shipped by hand{o.self_shipped_at ? " · " + when(o.self_shipped_at) : ""}</p> : null}
              <p className="muted">{o.customer_name} {o.customer_email}</p>
              {o.ship_line1 ? <p className="muted">{o.ship_line1}{o.ship_line2 ? ", " + o.ship_line2 : ""}, {o.ship_city}, {o.ship_state} {o.ship_postal}</p> : null}
              {o.printful_order_id ? <p className="muted">Printful order #{o.printful_order_id}{o.printful_status ? " (" + o.printful_status + ")" : ""}</p> : null}
              {o.error ? <p className="error">{o.error}</p> : null}
              {(o.status === "failed" || o.status === "paid") && o.items.some((i) => i.fulfillment !== "self") ? <button type="button" className="btn secondary" onClick={() => void retry(o.id)}>Send to Printful again</button> : null}
              {o.self_fulfillment === "to_ship" && !["pending_payment", "expired", "awaiting_payment", "cancelled"].includes(o.status) ? <button type="button" className="btn secondary" onClick={() => void markShipped(o.id)}>Mark shipped by hand</button> : null}
            </div>
          ))}
        </div>
      ) : null}

      {data ? (
        <div className="card stack">
          <h3>&quot;Notify me&quot; sign-ups ({data.notify.length})</h3>
          {data.notify.length === 0 ? <p className="muted">No one has asked to be notified yet.</p> : null}
          {data.notify.map((n) => <p key={n.email} className="muted">{n.email} · {when(n.created_at)}</p>)}
        </div>
      ) : null}
    </section>
  );
}
