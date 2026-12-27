import type { Metadata } from "next";
import Link from "next/link";
import { Brand } from "@/components/Brand";
import { AGREEMENT_EFFECTIVE, AGREEMENT_FOOTER, AGREEMENT_INTRO, AGREEMENT_SECTIONS, AGREEMENT_VERSION } from "@/lib/agreement-copy";

export const metadata: Metadata = { title: "Independent Contractor Agreement" };

export default function ContractorAgreementPage() {
  return (
    <main className="shell agreement-page">
      <header className="topbar">
        <Brand />
        <Link className="btn ghost" href="/">Home</Link>
      </header>
      <h1>Independent Contractor Agreement</h1>
      <p className="muted">Version {AGREEMENT_VERSION} · {AGREEMENT_EFFECTIVE}</p>
      <p>{AGREEMENT_INTRO}</p>
      {AGREEMENT_SECTIONS.map((s) => (
        <section className="stack agreement-section" key={s.heading}>
          <h2>{s.heading}</h2>
          {s.paragraphs.map((p, i) => <p key={i}>{p}</p>)}
          {s.bullets ? <ul>{s.bullets.map((b, i) => <li key={i}>{b}</li>)}</ul> : null}
        </section>
      ))}
      <p className="footer-note agreement-template-note">{AGREEMENT_FOOTER}</p>
    </main>
  );
}
