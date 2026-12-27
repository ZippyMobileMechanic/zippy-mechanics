"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Brand } from "@/components/Brand";
import { ScanToPayQr } from "@/components/ScanToPayQr";

type Order = {
  id: string;
  orderNumber: string;
  planLabel: string;
  billing: "monthly" | "yearly";
  amountCents: number;
  company: string;
  status: "awaiting_payment" | "paid" | "taken_down";
  websiteUrl: string;
  hasLogo: boolean;
  logoVersion: string;
  expiresAt: string | null;
  expired: boolean;
};

function dollars(cents: number): string {
  return "$" + (cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2 });
}

export function AdOrderClient({ orderId }: { orderId: string }) {
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState("");
  const [website, setWebsite] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [saved, setSaved] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/advertise/order/" + encodeURIComponent(orderId), { cache: "no-store" });
      const data = (await res.json().catch(() => ({}))) as { order?: Order; error?: string };
      if (!res.ok || !data.order) throw new Error(data.error || "Order not found.");
      setOrder(data.order);
      setWebsite((w) => w || data.order!.websiteUrl);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Order not found.");
    }
  }, [orderId]);

  useEffect(() => {
    void load();
  }, [load]);

  function pickFile(f: File | null) {
    setFile(f);
    setSaved(false);
    if (preview) URL.revokeObjectURL(preview);
    setPreview(f ? URL.createObjectURL(f) : "");
  }

  async function upload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setUploadError("");
    setSaved(false);
    if (file && file.size > 2 * 1024 * 1024) {
      setUploadError("That logo is too large. Use a file of 2 MB or less.");
      return;
    }
    if (file && !/\.(png|jpe?g|webp|svg)$/i.test(file.name) && !/^image\/(png|jpeg|webp|svg\+xml)$/.test(file.type)) {
      setUploadError("Use a PNG, JPG, WEBP, or SVG logo.");
      return;
    }
    setBusy(true);
    try {
      const fd = new FormData();
      fd.set("website", website);
      if (file) fd.set("logo", file);
      const res = await fetch("/api/advertise/order/" + encodeURIComponent(orderId) + "/logo", { method: "POST", body: fd });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; order?: Order };
      if (!res.ok || !data.ok) throw new Error(data.error || "Could not save your logo. Please try again.");
      if (data.order) setOrder(data.order);
      setSaved(true);
      setFile(null);
    } catch (e) {
      setUploadError(e instanceof Error ? e.message : "Could not save your logo. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const period = order?.billing === "yearly" ? "per year" : "per month";
  const awaiting = order?.status === "awaiting_payment";
  const live = order?.status === "paid" && !order.expired && order.hasLogo && !!order.websiteUrl;

  return (
    <main className="shell">
      <header className="topbar">
        <Brand />
        <Link className="btn ghost" href="/advertise">Advertise</Link>
      </header>
      {error ? <div className="error" style={{ marginTop: 14 }}>{error}</div> : null}
      {!order && !error ? <p className="muted">Loading…</p> : null}
      {order ? (
        <>
          <section className="card stack ad-order" style={{ marginTop: 14 }} id="ad-order-payment">
            <h1 style={{ margin: 0 }}>
              {order.status === "taken_down" ? "Ad taken down" : awaiting ? "Order placed – awaiting payment" : order.expired ? "Ad expired" : "Payment confirmed"}
            </h1>
            <p className="merch-order-number">Order number: <strong id="ad-order-number">{order.orderNumber}</strong></p>
            <div className="muted">{order.company} · {order.planLabel} plan · {order.billing === "yearly" ? "Yearly" : "Monthly"}</div>
            <p className="merch-price">Amount due: {dollars(order.amountCents)} {period}</p>

            {awaiting ? (
              <>
                <div className="ad-pay-qr"><ScanToPayQr /></div>
                <div className="notice" id="ad-pay-note">
                  Pay exactly <strong>{dollars(order.amountCents)}</strong> and put your order number <strong>{order.orderNumber}</strong> in the payment note.
                </div>
              </>
            ) : order.status === "paid" && !order.expired ? (
              <p className="muted">Thank you! Your payment is confirmed.{order.expiresAt ? " Your ad runs until " + new Date(order.expiresAt).toLocaleDateString("en-US") + "." : ""}</p>
            ) : null}
            <div className="notice" id="ad-live-note">
              {live ? "Your ad is live on the Zippy home page." : "Your ad goes live once payment is confirmed."}
            </div>
          </section>

          {order.status !== "taken_down" ? (
            <section className="stack" style={{ marginTop: 18 }} id="ad-logo-upload">
              <h2>Your company logo and website</h2>
              <form className="card stack support-form" onSubmit={(e) => void upload(e)}>
                {order.hasLogo ? (
                  <div className="ad-logo-current">
                    <span className="muted">Saved logo:</span>
                    <img src={"/api/advertise/order/" + order.id + "/logo-preview?v=" + order.logoVersion} alt={order.company + " logo"} />
                  </div>
                ) : null}
                <label>{order.hasLogo ? "Replace logo (optional)" : "Company logo"} (PNG, JPG, WEBP, or SVG, 2 MB or less)
                  <input name="logo" type="file" accept=".png,.jpg,.jpeg,.webp,.svg,image/png,image/jpeg,image/webp,image/svg+xml" onChange={(e) => pickFile(e.target.files?.[0] ?? null)} />
                </label>
                {preview ? <div className="ad-logo-current"><img src={preview} alt="Logo preview" /></div> : null}
                <label>Website
                  <input name="website" type="text" inputMode="url" placeholder="https://yourcompany.com" value={website} onChange={(e) => { setWebsite(e.target.value); setSaved(false); }} maxLength={500} required />
                </label>
                {uploadError ? <div className="error">{uploadError}</div> : null}
                {saved ? <div className="notice" role="status" id="ad-logo-saved">Saved. Your ad goes live once payment is confirmed.</div> : null}
                <button className="btn primary block" type="submit" disabled={busy}>{busy ? "Saving…" : "Save logo and website"}</button>
              </form>
            </section>
          ) : null}
        </>
      ) : null}
    </main>
  );
}
