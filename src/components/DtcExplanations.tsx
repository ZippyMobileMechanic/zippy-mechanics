"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { explainDtc, type DtcExplanation } from "@/lib/dtc-explain";
import { apiBaseUrl } from "@/lib/client";

export type ExplainedCode = { code: string; kinds?: string[] };

type Card = { code: string; title: string; meaning: string; causes: string[]; severity: string; note: string; known: boolean };

const KIND_LABEL: Record<string, string> = { stored: "Stored", pending: "Pending", permanent: "Permanent" };

export const AI_LABEL = "Explanations are AI-assisted and are a guide, not a diagnosis. Verify with a mechanic.";
const LIBRARY_LABEL = "Explanations come from Zippy's built-in diagnostic code library. They are a guide, not a diagnosis. Verify with a mechanic.";

function libraryCard(code: string): Card | null {
  const e: DtcExplanation | null = explainDtc(code);
  if (!e) return null;
  return { code: e.code, title: e.title, meaning: e.meaning, causes: e.causes, severity: e.severity, note: e.severityNote, known: e.known };
}

/**
 * Plain-English cards for each code, each with a "Book a Zippy mechanic" button.
 * Shows the built-in library right away, then upgrades to the AI-assisted explanation from the server when available.
 */
export function DtcExplanations({ codes, vehicle = "", showBook = true, showSource = true }: { codes: ExplainedCode[]; vehicle?: string; showBook?: boolean; showSource?: boolean }) {
  const key = codes.map((c) => c.code).join(",");
  const [ai, setAi] = useState<Record<string, Card>>({});
  const [source, setSource] = useState<"ai" | "library" | "loading">("loading");

  useEffect(() => {
    const list = key ? key.split(",") : [];
    if (!list.length) return;
    let cancelled = false;
    setSource("loading");
    fetch(apiBaseUrl() + "/api/scanner/explain", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ codes: list, vehicle }),
    })
      .then(async (res) => {
        if (!res.ok) throw new Error("explain " + res.status);
        return (await res.json()) as { source: "ai" | "library"; explanations: Card[] };
      })
      .then((d) => {
        if (cancelled) return;
        const map: Record<string, Card> = {};
        for (const e of d.explanations ?? []) map[e.code] = e;
        setAi(map);
        setSource(d.source === "ai" ? "ai" : "library");
      })
      .catch(() => {
        if (!cancelled) setSource("library");
      });
    return () => {
      cancelled = true;
    };
  }, [key, vehicle]);

  const items = codes
    .map((c) => ({ kinds: c.kinds ?? [], info: ai[libraryCard(c.code)?.code ?? c.code] ?? libraryCard(c.code) }))
    .filter((x): x is { kinds: string[]; info: Card } => x.info !== null);
  if (items.length === 0) return null;
  return (
    <div className="stack dtc-explanations" data-dtc-explanations data-explanation-source={source}>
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
          <p className="muted" style={{ margin: "4px 0 8px" }}>{info.note}</p>
          {showBook ? <Link className="btn primary block" href="/customer/book">Book a Zippy mechanic</Link> : null}
        </article>
      ))}
      {showSource ? (
        <p className="muted dtc-source" style={{ fontSize: "0.85rem" }} data-explanation-label>
          {source === "loading" ? "Getting explanations… " : ""}
          {source === "library" ? LIBRARY_LABEL : AI_LABEL}
        </p>
      ) : null}
    </div>
  );
}
