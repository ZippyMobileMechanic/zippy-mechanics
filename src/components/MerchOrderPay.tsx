"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Brand } from "@/components/Brand";
import { ContactFooter } from "@/components/ContactFooter";
import { ScanToPayQr } from "@/components/ScanToPayQr";
import { api, money } from "@/lib/client";

type Order = {
  id: string;
  orderNumber: string;
  status: string;
  amountCents: number;
  shippingCents: number;
  items: { name: string; size: string; quantity: number; unitPriceCents: number }[];
};

const CASH_APP = "$ZippyMechanics";

export function MerchOrderPay({ orderId }: { orderId: string }) {
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ order: Order }>("/api/store/order/" + encodeURIComponent(orderId))
      .then((d) => setOrder(d.order))
      .catch((e: Error) => setError(e.message));
  }, [orderId]);

  const awaiting = order?.status === "awaiting_payment";
  const cancelled = order?.status === "cancelled" || order?.status === "expired";

  return (
    <main className="shell merch-shell">
      <header className="topbar">
        <Brand />
        <Link className="btn ghost" href="/store">Back to store</Link>
      </header>
      {error ? <div className="error" style={{ marginTop: 14 }}>{error}</div> : null}
      {!order && !error ? <p className="muted">Loading…</p> : null}
      {order ? (
        <section className="card stack merch-pay" style={{ marginTop: 14 }}>
          <h1 style={{ margin: 0 }}>{awaiting ? "Order placed – awaiting payment" : cancelled ? "Order cancelled" : "Payment confirmed"}</h1>
          <p className="merch-order-number">Order number: <strong>{order.orderNumber}</strong></p>
          <ul className="merch-pay-items">
            {order.items.map((i) => (
              <li key={i.name + i.size}>
                <span>{i.name}{i.size ? " · " + i.size : ""} × {i.quantity}</span>
                <span>{money(i.unitPriceCents * i.quantity)}</span>
              </li>
            ))}
          </ul>
          <p className="muted">{order.shippingCents > 0 ? "Shipping " + money(order.shippingCents) : "Free shipping"}</p>
          <p className="merch-price">Total to pay: {money(order.amountCents)}</p>

          {awaiting ? (
            <>
              <div className="merch-pay-methods">
                <div className="merch-pay-method">
                  <ScanToPayQr />
                </div>
                <div className="merch-pay-method">
                  <p className="merch-pay-label">Cash App</p>
                  <p className="merch-cashapp">{CASH_APP}</p>
                  <a className="btn secondary" href="https://cash.app/$ZippyMechanics" target="_blank" rel="noopener noreferrer">Open Cash App</a>
                </div>
              </div>
              <div className="notice">
                Pay exactly <strong>{money(order.amountCents)}</strong> and put your order number <strong>{order.orderNumber}</strong> in the payment note.
              </div>
              <p className="muted">Orders ship after payment is confirmed.</p>
            </>
          ) : cancelled ? (
            <p className="muted">This order was cancelled. <Link href="/store">Place a new order</Link>.</p>
          ) : (
            <p className="muted">Thank you! We received your payment and your order is being prepared.</p>
          )}
        </section>
      ) : null}
      <p className="footer-note" style={{ marginTop: 22 }}>Merch orders are sold and shipped by Zippy Mechanics. Questions? <Link href="/support">Contact Zippy support</Link>.</p>
      <ContactFooter />
    </main>
  );
}
