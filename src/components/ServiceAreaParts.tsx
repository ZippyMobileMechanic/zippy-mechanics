import Link from "next/link";
import { GetAppLink } from "@/components/ZippyInstall";
import {
  BUSINESS_EMAIL,
  COUNTIES,
  TOWNS,
} from "@/data/serviceAreas";

/** Header used on the service-area pages: brand plus quick links, matching the rest of the site. */
export function AreaTopbar() {
  return (
    <header className="topbar">
      <Link className="brand" href="/">
        <span className="brand-mark" aria-hidden="true">
          <img src="/mascot/zippy-128.webp" width={38} height={38} alt="" />
        </span>
        <span>
          Zippy Mechanics<sup className="tm">™</sup>
          <small>Mobile mechanics who come to you</small>
        </span>
      </Link>
      <div className="row">
        <Link className="btn ghost" href="/login">Log in</Link>
        <Link className="btn primary" href="/signup">Sign up</Link>
      </div>
    </header>
  );
}

/** Footer for service-area pages: support contact and links. No street address is ever shown. */
export function AreaFooter() {
  return (
    <footer className="area-footer">
      <p className="footer-note">
        Zippy Mobile Mechanic · Based in Bartlett, Illinois 60103
      </p>
      <p className="footer-note">
        Zippy Support for mechanics &amp; customers: <a href={"mailto:" + BUSINESS_EMAIL}>{BUSINESS_EMAIL}</a>
      </p>
      <p className="footer-note">Mechanics on Zippy are independent contractors, not employees. Customers pay Zippy directly; mechanics never collect payment.</p>
      <p className="footer-note">
        <Link href="/service-area">Areas we serve</Link> · <Link href="/warranty">Parts Warranty</Link> · <Link href="/privacy">Privacy</Link> · <Link href="/terms">Terms</Link> · <Link href="/support">Support</Link> · <GetAppLink />
      </p>
    </footer>
  );
}

/** "Areas we serve" link list: every town page and every county hub, plus the index page. */
export function AreasWeServe({ compact = false }: { compact?: boolean }) {
  return (
    <section className="areas-section" id="areas-we-serve" aria-labelledby="areas-we-serve-title">
      <h2 className="areas-title" id="areas-we-serve-title">Areas we serve</h2>
      <p className="areas-lead">
        Mobile mechanics who come to you across the Chicago suburbs and Lake County, with more counties on the way.
      </p>
      <h3 className="areas-subtitle">Towns</h3>
      <ul className="areas-links">
        {TOWNS.map((town) => (
          <li key={town.slug}>
            <Link href={"/mobile-mechanic/" + town.slug}>{town.name}, IL</Link>
          </li>
        ))}
      </ul>
      <h3 className="areas-subtitle">Counties</h3>
      <ul className="areas-links">
        {COUNTIES.map((county) => (
          <li key={county.slug}>
            <Link href={"/service-area/" + county.slug}>{county.name}, {county.state}</Link>
          </li>
        ))}
      </ul>
      {!compact && (
        <p className="areas-more">
          <Link href="/service-area">See all areas we serve →</Link>
        </p>
      )}
    </section>
  );
}

/** Renders JSON-LD safely (escapes "<" so content can never close the script tag). */
export function JsonLd({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
