import type { Metadata } from "next";
import Link from "next/link";
import { Brand } from "@/components/Brand";
import { SUPPORT_EMAIL } from "@/lib/support-copy";
import { AdvertiseForm } from "./AdvertiseForm";
import { AdPlans } from "./AdPlans";

export const metadata: Metadata = {
  title: "Advertise with Zippy",
  description: "Advertise your business on Zippy Mechanics and reach drivers, fleets, dealerships and mechanics in the Chicago area and across Illinois.",
};
export const dynamic = "force-dynamic";

export default async function AdvertisePage({ searchParams }: { searchParams: Promise<{ sent?: string }> }) {
  const { sent } = await searchParams;
  return (
    <main className="shell">
      <header className="topbar">
        <Brand />
        <Link className="btn ghost" href="/">Home</Link>
      </header>
      <h1>Advertise with Zippy<sup className="tm">™</sup></h1>
      <p className="lead">
        Zippy<sup className="tm">™</sup> Mechanics is a mobile mechanic app that comes to customers at home, at work, and on the road.
        We reach drivers, fleet owners, dealerships and mechanics in the Chicago area and across Illinois.
      </p>
      <p className="advertise-invite" id="advertise-invite">
        Dealerships, fleet companies, insurance companies, and tow companies
      </p>

      <AdPlans />

      <section className="stack" style={{ marginTop: 18 }} id="ad-options">
        <h2>Advertising options</h2>
        <div className="card stack">
          <strong>Home page ad slot</strong>
          <p className="muted" style={{ margin: 0 }}>Your business in one of the &quot;Your brand here&quot; ad spots at the bottom of the Zippy home page.</p>
        </div>
        <div className="card stack">
          <strong>Featured parts store in the parts lookup</strong>
          <p className="muted" style={{ margin: 0 }}>Be highlighted when Zippy mechanics look up parts for a repair.</p>
        </div>
        <div className="card stack">
          <strong>Store and merch placement</strong>
          <p className="muted" style={{ margin: 0 }}>Placement in the Zippy Merch Store, where customers and mechanics shop for Zippy gear and tools.</p>
        </div>
        <p className="footer-note" style={{ textAlign: "left" }}><strong>Contact us for rates.</strong> Send the form below or email <a href={"mailto:" + SUPPORT_EMAIL}>{SUPPORT_EMAIL}</a>.</p>
      </section>

      <section className="stack" style={{ marginTop: 18 }} id="advertise-inquiry">
        <h2>Advertising inquiry</h2>
        <AdvertiseForm initialSent={sent === "1"} />
      </section>

      <div className="contact-footer">
        <p className="footer-note">
          Zippy Support for mechanics &amp; customers: <a href={"mailto:" + SUPPORT_EMAIL}>{SUPPORT_EMAIL}</a>
        </p>
      </div>
    </main>
  );
}
