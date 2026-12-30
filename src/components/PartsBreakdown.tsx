"use client";

import { money } from "@/lib/client";

export type PartsBreakdownView = {
  partsCustomerCents: number;
  partsCostCents: number;
  partsMarkupCents: number;
  markupMechanicCents: number;
  markupZippyCents: number;
  payoutPercent: number;
};

/** Service mode parts split: Zippy pays the part cost; the mechanic gets their tier share of the markup. */
export function PartsBreakdown({ parts, who }: { parts: PartsBreakdownView | null | undefined; who: "mechanic" | "owner" }) {
  if (!parts) return null;
  const pct = parts.payoutPercent;
  return (
    <div className="split parts-breakdown" data-parts-breakdown={who}>
      <div className="muted">Service mode parts (approved and paid to Zippy)</div>
      <div className="spread"><span>Customer paid for parts</span><span>{money(parts.partsCustomerCents)}</span></div>
      <div className="spread"><span>Part cost, paid by Zippy</span><span>{money(parts.partsCostCents)}</span></div>
      <div className="spread"><span>Parts markup</span><span>{money(parts.partsMarkupCents)}</span></div>
      <div className="spread"><span>{who === "mechanic" ? "Your" : "Mechanic"} share of markup ({pct}%)</span><span>{money(parts.markupMechanicCents)}</span></div>
      <div className="spread"><span>Zippy share of markup ({100 - pct}%)</span><span>{money(parts.markupZippyCents)}</span></div>
      <div className="spread"><span>{who === "mechanic" ? "Your parts earnings" : "Mechanic parts earnings"}</span><strong>{money(parts.markupMechanicCents)}</strong></div>
      <div className="muted" style={{ fontSize: "0.8rem" }}>Zippy buys the parts after the customer pays. You never pay for parts.</div>
    </div>
  );
}
