"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Brand } from "@/components/Brand";
import { api, when } from "@/lib/client";
import { AGREEMENT_FOOTER, AGREEMENT_INTRO, AGREEMENT_PATH, AGREEMENT_SECTIONS, AGREEMENT_VERSION } from "@/lib/agreement-copy";

type Status = {
  version: string;
  profileStatus: string;
  signed: boolean;
  signedName: string;
  signedAt: string | null;
  suggestedName: string;
};

export default function MechanicAgreementPage() {
  const [status, setStatus] = useState<Status | null>(null);
  const [name, setName] = useState("");
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api<Status>("/api/mechanic/agreement")
      .then((s) => {
        setStatus(s);
        setName(s.signedName || s.suggestedName || "");
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  async function sign(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const r = await api<{ signedName: string; signedAt: string | null }>("/api/mechanic/agreement", {
        method: "POST",
        body: JSON.stringify({ name, agree }),
      });
      setStatus((s) => (s ? { ...s, signed: true, signedName: r.signedName, signedAt: r.signedAt } : s));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not sign. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="shell agreement-page">
      <header className="topbar">
        <Brand href="/mechanic" />
        <Link className="btn ghost" href="/mechanic">Dashboard</Link>
      </header>
      <h1>Independent Contractor Agreement</h1>
      <p className="muted">Version {AGREEMENT_VERSION} · <Link href={AGREEMENT_PATH}>Open printable page</Link></p>
      {error ? <div className="error">{error}</div> : null}

      {status?.signed ? (
        <div className="notice" id="agreement-signed" role="status">
          <strong>Signed.</strong> Signed by {status.signedName}{status.signedAt ? " on " + when(status.signedAt) : ""}. You can accept jobs.
        </div>
      ) : null}

      <div className="card stack agreement-text" id="agreement-text">
        <p>{AGREEMENT_INTRO}</p>
        {AGREEMENT_SECTIONS.map((s) => (
          <section className="stack agreement-section" key={s.heading}>
            <h2>{s.heading}</h2>
            {s.paragraphs.map((p, i) => <p key={i}>{p}</p>)}
            {s.bullets ? <ul>{s.bullets.map((b, i) => <li key={i}>{b}</li>)}</ul> : null}
          </section>
        ))}
      </div>

      {status && !status.signed ? (
        status.profileStatus === "approved" ? (
          <form className="card stack support-form" id="agreement-sign-form" style={{ marginTop: 16 }} onSubmit={(e) => void sign(e)}>
            <h2>Sign the agreement</h2>
            <label>Full legal name
              <input name="name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={120} required />
            </label>
            <label className="agreement-agree">
              <input name="agree" type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} required />
              <span>I agree to the Independent Contractor Agreement.</span>
            </label>
            <button className="btn primary block" type="submit" disabled={busy || !agree}>{busy ? "Signing…" : "Sign"}</button>
          </form>
        ) : (
          <div className="notice" style={{ marginTop: 16 }}>You can sign the agreement after your application is approved.</div>
        )
      ) : null}

      <p className="footer-note agreement-template-note">{AGREEMENT_FOOTER}</p>
    </main>
  );
}
