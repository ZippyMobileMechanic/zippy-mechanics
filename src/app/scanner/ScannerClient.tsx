"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Brand } from "@/components/Brand";
import { ContactFooter } from "@/components/ContactFooter";
import { DtcExplanations, type ExplainedCode } from "@/components/DtcExplanations";
import { ObdScannerPanel } from "@/components/ObdScannerPanel";
import type { ObdScanResult } from "@/lib/obd-ble";
import { normalizeDtc } from "@/lib/dtc-codes";
import { api } from "@/lib/client";

type View = {
  source: "scanner" | "manual";
  vin: string;
  voltage: number | null;
  milOn: boolean | null;
  codes: ExplainedCode[];
  invalid: string[];
};

function mergeCodes(r: ObdScanResult): ExplainedCode[] {
  const map = new Map<string, string[]>();
  const add = (list: string[], kind: string) => {
    for (const c of list) map.set(c, [...(map.get(c) ?? []), kind]);
  };
  add(r.stored, "stored");
  add(r.pending, "pending");
  add(r.permanent, "permanent");
  return [...map.entries()].map(([code, kinds]) => ({ code, kinds }));
}

function voltageNote(v: number): string {
  if (v < 11.8) return "Low. The battery may be weak or discharged.";
  if (v < 12.4) return "A bit low. The battery may need charging.";
  if (v <= 12.9) return "Normal for a resting battery.";
  if (v <= 15.0) return "Normal while the engine is running (charging).";
  return "High. The charging system may be overcharging.";
}

const NEXT = encodeURIComponent("/scanner");

export function ScannerClient() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [view, setView] = useState<View | null>(null);
  const [manual, setManual] = useState("");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState("");

  useEffect(() => {
    api<{ user: unknown }>("/api/me")
      .then((d) => setSignedIn(Boolean(d.user)))
      .catch(() => setSignedIn(false));
  }, []);

  function onResult(r: ObdScanResult) {
    setView({ source: "scanner", vin: r.vin, voltage: r.voltage, milOn: r.milOn, codes: mergeCodes(r), invalid: [] });
  }

  function explainManual() {
    const pieces = manual.split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean);
    const codes: ExplainedCode[] = [];
    const invalid: string[] = [];
    for (const p of pieces) {
      const c = normalizeDtc(p);
      if (!c) invalid.push(p.slice(0, 12));
      else if (!codes.some((x) => x.code === c)) codes.push({ code: c });
    }
    setView({ source: "manual", vin: "", voltage: null, milOn: null, codes, invalid });
  }

  async function ask() {
    setAskError("");
    setAnswer("");
    setAsking(true);
    try {
      const d = await api<{ answer: string }>("/api/scanner/ask", {
        method: "POST",
        body: JSON.stringify({ question, codes: view?.codes.map((c) => c.code) ?? [], vehicle: view?.vin ?? "" }),
      });
      setAnswer(d.answer);
    } catch (err) {
      setAskError(err instanceof Error ? err.message : "Could not get an answer.");
    } finally {
      setAsking(false);
    }
  }

  const header = (
    <header className="topbar">
      <Brand />
      <div className="row">
        <Link className="btn ghost" href="/">Home</Link>
        <Link className="btn merch-link" href="/store#merch-ai-scanner">Zippy AI Scanner · Coming soon</Link>
      </div>
    </header>
  );

  if (signedIn !== true) {
    return (
      <main className="shell scanner-page">
        {header}
        {signedIn === null ? <p style={{ marginTop: 16 }}>Loading…</p> : (
          <section className="card stack" style={{ marginTop: 16 }} data-scanner-gate>
            <span className="pill gold-badge" style={{ alignSelf: "flex-start" }}>Zippy<sup className="tm">™</sup> AI Scanner</span>
            <h1 style={{ margin: 0 }}>Scan my car — free with a Zippy account</h1>
            <p className="muted" style={{ margin: 0 }}>
              Read your check engine codes, VIN and battery voltage, and get AI-assisted plain-English explanations with likely causes and severity. Create a free account or sign in to start.
            </p>
            <Link className="btn primary block" href={"/signup?role=customer&next=" + NEXT}>Join for free</Link>
            <Link className="btn secondary block" href={"/login?next=" + NEXT}>Sign in</Link>
          </section>
        )}
        <ContactFooter />
      </main>
    );
  }

  return (
    <main className="shell scanner-page">
      {header}

      <section className="stack" style={{ marginTop: 16 }}>
        <span className="pill gold-badge" style={{ alignSelf: "flex-start" }}>Zippy<sup className="tm">™</sup> AI Scanner</span>
        <h1 style={{ margin: 0 }}>Scan my car</h1>
        <p className="muted" style={{ margin: 0 }}>
          Connect the Zippy<sup className="tm">™</sup> AI Scanner (coming soon), a Bluetooth OBD2 plug, to read your check engine codes, VIN and battery voltage. You can also enter codes from any scanner by hand. Each code comes with a plain-English explanation.
        </p>
      </section>

      <section style={{ marginTop: 14 }}>
        <ObdScannerPanel onResult={onResult} />
      </section>

      <section className="card stack" style={{ marginTop: 12 }} data-manual-codes>
        <strong>Enter codes by hand</strong>
        <p className="muted" style={{ margin: 0 }}>Have codes from any scanner? Type them here, separated by spaces or commas, for example P0420 P0171.</p>
        <div className="row" style={{ alignItems: "flex-end" }}>
          <label style={{ flex: 1 }}>Diagnostic codes
            <input value={manual} onChange={(e) => setManual(e.target.value)} placeholder="P0420, P0171" autoCapitalize="characters"
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); explainManual(); } }} />
          </label>
          <button type="button" className="btn secondary" onClick={explainManual} disabled={!manual.trim()}>Explain codes</button>
        </div>
      </section>

      {view ? (
        <section className="stack" style={{ marginTop: 16 }} data-scan-results>
          <h2 style={{ margin: 0 }}>{view.source === "scanner" ? "Scan results" : "Code explanations"}</h2>
          {view.source === "scanner" ? (
            <div className="card stack" data-scan-summary>
              <div><strong>VIN:</strong> {view.vin || "Not reported by this car"}</div>
              <div>
                <strong>Battery voltage:</strong> {view.voltage !== null ? view.voltage.toFixed(1) + " V" : "Not reported"}
                {view.voltage !== null ? <span className="muted"> · {voltageNote(view.voltage)}</span> : null}
              </div>
              {view.milOn !== null ? <div><strong>Check engine light:</strong> {view.milOn ? "On" : "Off"}</div> : null}
            </div>
          ) : null}
          {view.invalid.length ? <div className="error">Not a valid code: {view.invalid.join(", ")}. Codes look like P0420, B0001, C0035 or U0100.</div> : null}
          {view.codes.length === 0 && view.invalid.length === 0 ? (
            <div className="notice">No trouble codes were found. If a warning light is on, a Zippy mechanic can check it on site.</div>
          ) : null}
          <DtcExplanations codes={view.codes} vehicle={view.vin} />
          {view.codes.length === 0 ? <Link className="btn primary block" href="/customer/book">Book a Zippy mechanic</Link> : null}
        </section>
      ) : null}

      <section className="card stack" style={{ marginTop: 16 }} data-ask-zippy>
        <strong>Ask Zippy</strong>
        <p className="muted" style={{ margin: 0 }}>Describe a symptom, like &quot;shaking at idle&quot; or &quot;squealing when I brake&quot;. Your codes above are included if you entered any.</p>
        <textarea value={question} onChange={(e) => setQuestion(e.target.value)} rows={3} maxLength={600} placeholder="What is your car doing?" aria-label="Ask Zippy" />
        <button type="button" className="btn primary block" disabled={asking || question.trim().length < 3} onClick={() => void ask()}>{asking ? "Asking…" : "Ask Zippy"}</button>
        {askError ? <div className="error" role="alert">{askError}</div> : null}
        {answer ? (
          <div className="stack" data-ask-answer>
            <div className="notice">{answer}</div>
            <p className="muted" style={{ margin: 0, fontSize: "0.85rem" }}>AI-assisted answer. It is a guide, not a diagnosis. Verify with a mechanic.</p>
            <Link className="btn primary block" href="/customer/book">Book a Zippy mechanic</Link>
          </div>
        ) : null}
      </section>

      <p className="footer-note" style={{ marginTop: 22 }}>
        Reading codes doesn't clear them. Questions? <Link href="/support">Contact Zippy support</Link>.
      </p>
      <ContactFooter />
    </main>
  );
}
