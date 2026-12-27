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

/** Service mode parts split: full part cost reimbursed, markup split by the mechanic's tier like labor. */
export function PartsBreakdown({ parts, who }: { parts: PartsBreakdownView | null | undefined; who: "mechanic" | "owner" }) {
  if (!parts) return null;
  const pct = parts.payoutPercent;
  return (
    <div className="split parts-breakdown" data-parts-breakdown={who}>
      <div className="muted">Service mode parts (approved and paid to Zippy)</div>
      <div className="spread"><span>Customer paid for parts</span><span>{money(parts.partsCustomerCents)}</span></div>
      <div className="spread"><span>{who === "mechanic" ? "Your part cost, reimbursed in full" : "Part cost, reimbursed to mechanic in full"}</span><span>{money(parts.partsCostCents)}</span></div>
      <div className="spread"><span>Parts markup</span><span>{money(parts.partsMarkupCents)}</span></div>
      <div className="spread"><span>{who === "mechanic" ? "Your" : "Mechanic"} share of markup ({pct}%)</span><span>{money(parts.markupMechanicCents)}</span></div>
      <div className="spread"><span>Zippy share of markup ({100 - pct}%)</span><span>{money(parts.markupZippyCents)}</span></div>
      <div className="spread"><span>{who === "mechanic" ? "Your parts earnings" : "Mechanic parts earnings"}</span><strong>{money(parts.partsCostCents + parts.markupMechanicCents)}</strong></div>
    </div>
  );
}
