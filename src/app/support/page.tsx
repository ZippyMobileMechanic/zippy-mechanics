import type { Metadata } from "next";
import Link from "next/link";
import { Brand } from "@/components/Brand";
import { SUPPORT_EMAIL } from "@/lib/support-copy";
import { SupportForm } from "./SupportForm";
import { GetAppLink } from "@/components/ZippyInstall";

export const metadata: Metadata = { title: "Support" };
export const dynamic = "force-dynamic";

export default async function SupportPage({ searchParams }: { searchParams: Promise<{ sent?: string }> }) {
  const { sent } = await searchParams;
  return (
    <main className="shell">
      <header className="topbar">
        <Brand />
        <Link className="btn ghost" href="/">Home</Link>
      </header>
      <h1>Support</h1>
      <p className="muted">Tell us what happened and we&apos;ll get back to you by email.</p>
      <SupportForm initialSent={sent === "1"} />
      <div className="contact-footer">
        <p className="footer-note">
          Zippy Support for mechanics &amp; customers: <a href={"mailto:" + SUPPORT_EMAIL}>{SUPPORT_EMAIL}</a>
        </p>
        <p className="footer-note"><Link href="/warranty">Parts Warranty</Link></p>
        <p className="footer-note"><GetAppLink /></p>
      </div>
    </main>
  );
}
