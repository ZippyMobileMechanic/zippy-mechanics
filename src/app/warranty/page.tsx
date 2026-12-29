import type { Metadata } from "next";
import Link from "next/link";
import { Brand } from "@/components/Brand";
import { SUPPORT_EMAIL } from "@/lib/support-copy";
import { SITE_URL } from "@/data/serviceAreas";
import styles from "@/components/Warranty.module.css";

export const metadata: Metadata = {
  title: "36-Month / 36,000-Mile Parts Warranty",
  description: "Parts replaced during a Zippy repair are guaranteed to work for 36 months or 36,000 miles, whichever comes first.",
  alternates: { canonical: SITE_URL + "/warranty" },
};

const claimLink = "mailto:" + SUPPORT_EMAIL + "?subject=" + encodeURIComponent("Zippy parts warranty claim");

export default function WarrantyPage() {
  return (
    <main className={"shell " + styles.page}>
      <header className="topbar">
        <Brand />
        <Link className="btn ghost" href="/">Home</Link>
      </header>
      <span className={styles.label}>Zippy Mobile Mechanic™</span>
      <h1>36-Month / 36,000-Mile Parts Warranty</h1>
      <div className={styles.intro}>
        <p>Every part we replace is guaranteed to work, or we replace the part free.</p>
      </div>

      <div className={styles.sections}>
        <section className={styles.section}>
          <h2>What is covered</h2>
          <p>This warranty covers only the parts Zippy replaced during your repair. Coverage lasts 36 months or 36,000 miles, whichever comes first, starting on the date of that repair.</p>
          <p>We guarantee that the replaced part will work. If it fails because of a defect during the warranty period, Zippy will provide a replacement part at no cost.</p>
        </section>

        <section className={styles.section}>
          <h2>Parts only</h2>
          <p>This is a parts-only warranty. Labor to remove or reinstall a part is not included, and neither are parts that were not replaced during the original repair.</p>
        </section>

        <section className={styles.section}>
          <h2>How to make a claim</h2>
          <p>Email <a href={claimLink}>{SUPPORT_EMAIL}</a> or <Link href="/support">open a support ticket</Link>. Include:</p>
          <ul>
            <li>Your order number (the job number from your visit or payment)</li>
            <li>Your vehicle identification number (VIN)</li>
            <li>A description of the problem with the replaced part</li>
          </ul>
          <div className={styles.actions}>
            <a className="btn primary" href={claimLink} style={{ color: "#0a0a0a", textDecoration: "none" }}>Email support</a>
            <Link className="btn ghost" href="/support" style={{ textDecoration: "none" }}>Open a support ticket</Link>
          </div>
        </section>

        <section className={styles.section}>
          <h2>What is not covered</h2>
          <ul>
            <li>Damage caused by accidents, misuse, abuse, racing or off-road use, neglect, or modifications to the vehicle or part.</li>
            <li>Parts that the customer supplied themselves.</li>
            <li>Normal wear and tear, such as brake pads and wiper blades wearing down during normal use. If a wear item fails because of a defect, that defect is still covered.</li>
          </ul>
        </section>

        <section className={styles.section}>
          <h2>Who holds this warranty</h2>
          <p>This warranty belongs to the vehicle owner on record for the repair.</p>
        </section>

        <section className={styles.section}>
          <h2>Who provides this warranty</h2>
          <p>Zippy (Zippy Mobile Mechanic™) provides this warranty. The individual independent mechanic who performed the repair does not provide it. Zippy customers should contact Zippy directly about any warranty claim.</p>
          <p>This warranty gives you specific legal rights, and you may also have other rights under Illinois law.</p>
        </section>
      </div>

      <div className={styles.actions} style={{ marginTop: 22 }}>
        <Link className="btn primary" href="/customer/book">Book a mechanic</Link>
        <Link className="btn ghost" href="/">Back to home</Link>
      </div>
      <p className="footer-note"><Link href="/privacy">Privacy</Link> · <Link href="/terms">Terms</Link> · <Link href="/support">Support</Link></p>
    </main>
  );
}
