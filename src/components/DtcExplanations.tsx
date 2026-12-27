"use client";

import Link from "next/link";
import { explainDtc, EXPLANATION_SOURCE_LABEL, type DtcExplanation } from "@/lib/dtc-explain";

export type ExplainedCode = { code: string; kinds?: string[] };

const KIND_LABEL: Record<string, string> = { stored: "Stored", pending: "Pending", permanent: "Permanent" };

/** Plain-English cards for each code, each with a "Book a Zippy mechanic" button. */
export function DtcExplanations({ codes, showBook = true, showSource = true }: { codes: ExplainedCode[]; showBook?: boolean; showSource?: boolean }) {
  const items = codes
    .map((c) => ({ kinds: c.kinds ?? [], info: explainDtc(c.code) }))
    .filter((x): x is { kinds: string[]; info: DtcExplanation } => x.info !== null);
  if (items.length === 0) return null;
  return (
    <div className="stack dtc-explanations" data-dtc-explanations>
      {items.map(({ kinds, info }) => (
        <article className="card dtc-card" key={info.code} data-dtc-card={info.code}>
          <div className="spread">
            <strong className="dtc-code">{info.code}</strong>
            <span className={"pill dtc-sev dtc-sev-" + info.severity.toLowerCase()}>{info.severity} severity</span>
          </div>
          {kinds.length ? <div className="muted" style={{ fontSize: "0.85rem" }}>{kinds.map((k) => KIND_LABEL[k] ?? k).join(" · ")} code</div> : null}
          <div style={{ marginTop: 4 }}>{info.title}{info.known ? "" : " (general explanation)"}</div>
          <p style={{ margin: "8px 0 4px" }}><strong>What it means:</strong> {info.meaning}</p>
          <div><strong>Likely causes:</strong></div>
          <ul className="dtc-causes">
            {info.causes.map((c) => <li key={c}>{c}</li>)}
          </ul>
          <p className="muted" style={{ margin: "4px 0 8px" }}>{info.severityNote}</p>
          {showBook ? <Link className="btn primary block" href="/customer/book">Book a Zippy mechanic</Link> : null}
        </article>
      ))}
      {showSource ? <p className="muted dtc-source" style={{ fontSize: "0.85rem" }}>{EXPLANATION_SOURCE_LABEL}</p> : null}
    </div>
  );
}
