import Link from "next/link";
import { ReactNode } from "react";
import { Brand } from "@/components/Brand";
import { WavingZippy } from "@/components/DownloadApp";
import { SUPPORT_EMAIL } from "@/lib/support-copy";

export function DownloadPage({ title, intro, children, back = true }: { title: string; intro: string; children: ReactNode; back?: boolean }) {
  return (
    <main className="shell zdl-page">
      <header className="topbar">
        <Brand />
        <Link className="btn ghost" href="/">Home</Link>
      </header>
      <Link className="zdl-back" href={back ? "/download" : "/"}>
        ← {back ? "Back to app choices" : "Back to home"}
      </Link>
      <div className="zdl-hero">
        <WavingZippy size={120} animated />
        <h1>{title}</h1>
        <p>{intro}</p>
      </div>
      {children}
      <p className="footer-note zdl-contact">
        Zippy Support: <a href={"mailto:" + SUPPORT_EMAIL}>{SUPPORT_EMAIL}</a>
      </p>
    </main>
  );
}
