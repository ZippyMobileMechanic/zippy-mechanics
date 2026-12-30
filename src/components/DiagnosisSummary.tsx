"use client";

import { money, when } from "@/lib/client";

export type DiagnosisSummaryView = {
  vehicle: { vin: string; label: string; engine: string; source: string };
  scanner: { name: string; diagnosisAt: string | null } | null;
  battery: { voltage: number | null; ccaMeasured: number | null; ccaRated: number | null; result: string; resultLabel: string; testedAt: string | null } | null;
  codes: { code: string; description: string; known: boolean }[];
  codesSaved: boolean;
  parts: { id: string; code: string; name: string; store: string; productUrl: string; customerPriceCents: number; costCents?: number; markupPercent?: number; markupCents?: number }[];
  partsTotalCents: number;
  partsCostTotalCents?: number;
  partsMarkupTotalCents?: number;
  partsFinalizedAt: string | null;
  addedToJobTotal: boolean;
};

/** Diagnosis summary card. Customers get it without costs; the mechanic and owner see cost and markup. */
export function DiagnosisSummary({ summary, audience }: { summary: DiagnosisSummaryView | null | undefined; audience: "customer" | "mechanic" | "owner" }) {
  if (!summary) return null;
  const showCosts = audience !== "customer" && summary.parts.some((p) => p.costCents !== undefined);
  return (
    <div className="card stack service-summary" data-diagnosis-summary={audience} style={{ marginTop: 12 }}>
      <div className="spread">
        <strong style={{ color: "var(--zip-dark)" }}>Diagnosis summary</strong>
        {summary.partsFinalizedAt ? <span className="pill gold-badge">Parts estimate saved</span> : <span className="pill">In progress</span>}
      </div>
      <div>
        <div className="muted">Vehicle</div>
        <div>
          {summary.vehicle.label || "Vehicle details pending"}
          {summary.vehicle.engine ? " · " + summary.vehicle.engine : ""}
          {summary.vehicle.source === "manual" ? " (entered by mechanic)" : ""}
        </div>
        {summary.vehicle.vin ? <div className="muted">VIN {summary.vehicle.vin}</div> : null}
      </div>
      {audience !== "customer" && summary.scanner ? (
        <div>
          <div className="muted">Scanner diagnosis</div>
          <div>{summary.scanner.name}{summary.scanner.diagnosisAt ? " · " + when(summary.scanner.diagnosisAt) : ""}</div>
        </div>
      ) : null}
      <div>
        <div className="muted">Battery test</div>
        {summary.battery ? (
          <div>
            <strong>{summary.battery.resultLabel}</strong>
            {summary.battery.voltage !== null ? " · " + summary.battery.voltage.toFixed(2) + " V resting" : ""}
            {summary.battery.ccaMeasured !== null && summary.battery.ccaRated !== null
              ? " · " + summary.battery.ccaMeasured + " of " + summary.battery.ccaRated + " CCA"
              : ""}
          </div>
        ) : (
          <div className="muted">Not recorded yet</div>
        )}
      </div>
      <div>
        <div className="muted">Diagnostic codes</div>
        {summary.codes.length ? (
          <ul className="service-codes">
            {summary.codes.map((c) => (
              <li key={c.code}><strong>{c.code}</strong> · {c.description}</li>
            ))}
          </ul>
        ) : (
          <div className="muted">{summary.codesSaved ? "No codes stored" : "Not entered yet"}</div>
        )}
      </div>
      {summary.parts.length ? (
        <div className="split">
          <div className="muted">Parts</div>
          {summary.parts.map((p) => (
            <div className="spread" key={p.id}>
              <span>
                {p.name}{p.code ? <span className="muted"> · {p.code}</span> : null}
                {showCosts ? (
                  <span className="muted"> · cost {money(p.costCents ?? 0)} + {p.markupPercent}% markup ({money(p.markupCents ?? 0)}){p.store ? " · " + p.store : ""}</span>
                ) : null}
              </span>
              <span>{money(p.customerPriceCents)}</span>
            </div>
          ))}
          <div className="spread"><span>Parts total</span><strong>{money(summary.partsTotalCents)}</strong></div>
          {showCosts && summary.partsCostTotalCents !== undefined ? (
            <div className="spread muted"><span>Part cost paid by Zippy {money(summary.partsCostTotalCents)}</span><span>Markup {money(summary.partsMarkupTotalCents ?? 0)}</span></div>
          ) : null}
          {!summary.addedToJobTotal ? <div className="muted">Not added to the job total yet.</div> : null}
        </div>
      ) : null}
    </div>
  );
}
