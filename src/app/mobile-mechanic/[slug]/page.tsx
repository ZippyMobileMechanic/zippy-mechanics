import { WarrantyNote } from "@/components/Warranty";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  BUSINESS_EMAIL,
  SITE_URL,
  TOWNS,
  getCountiesForTown,
  getNearbyTowns,
  getTownBySlug,
} from "@/data/serviceAreas";
import { AreaFooter, AreaTopbar, JsonLd } from "@/components/ServiceAreaParts";
import { AREA_SERVICES, breadcrumbJsonLd, businessJsonLd, faqJsonLd } from "@/lib/service-area-seo";

export const dynamicParams = false;

export function generateStaticParams() {
  return TOWNS.map((town) => ({ slug: town.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const town = getTownBySlug(slug);
  if (!town) return {};
  const title = "Mobile Mechanic in " + town.name + ", " + town.state + " – We Come to You | Zippy Mechanics™";
  const url = SITE_URL + "/mobile-mechanic/" + town.slug;
  return {
    title: { absolute: title },
    description: town.metaDescription,
    alternates: { canonical: url },
    openGraph: { title, description: town.metaDescription, url, siteName: "Zippy Mechanics™", type: "website" },
  };
}

export default async function TownPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const town = getTownBySlug(slug);
  if (!town) notFound();

  const pageUrl = SITE_URL + "/mobile-mechanic/" + town.slug;
  const nearby = getNearbyTowns(town);
  const counties = getCountiesForTown(town);
  const place = town.name + ", " + town.state;

  return (
    <main className="shell wide">
      <AreaTopbar />
      <JsonLd
        data={businessJsonLd({
          pageUrl,
          areaServed: { "@type": "City", name: town.name + ", " + town.stateName },
        })}
      />
      <JsonLd data={faqJsonLd(town.faqs)} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", url: SITE_URL + "/" },
          { name: "Areas we serve", url: SITE_URL + "/service-area" },
          { name: "Mobile mechanic in " + place, url: pageUrl },
        ])}
      />

      <nav className="area-breadcrumb" aria-label="Breadcrumb">
        <Link href="/">Home</Link> › <Link href="/service-area">Areas we serve</Link> › {place}
      </nav>

      <section className="area-hero stack">
        <span className="pill">For customers</span>
        <h1>Mobile Mechanic in {place} – We Come to You</h1>
        <p className="lead">{town.intro}</p>
        <div className="area-cta-row">
          <Link className="btn primary" href="/signup?role=customer">Book a mechanic</Link>
          <Link className="btn ghost" href="/signup?role=customer&intent=future">Join for free</Link>
          <Link className="btn ghost" href="/roadside">Emergency roadside · $149</Link>
        </div>
      </section>

      <section className="area-section stack">
        <h2>Mobile auto repair around {town.name}</h2>
        <p>{town.localContext}</p>
        <h3>Roads and places we serve in and around {town.name}</h3>
        <ul className="area-chips">
          {town.roadsAndLandmarks.map((item) => (
            <li key={item}><span>{item}</span></li>
          ))}
        </ul>
      </section>

      <section className="area-section">
        <h2>Popular services in {town.name}</h2>
        <ul className="area-list">
          {town.serviceFocus.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <div className="area-service-grid">
          {AREA_SERVICES.map((service) => (
            <div className="card" key={service.title}>
              <h3>{service.title}</h3>
              <p className="muted">{service.text}</p>
              <p style={{ marginTop: 8 }}><Link href={service.href}>{service.link} →</Link></p>
            </div>
          ))}
        </div>
        <WarrantyNote />
      </section>

      <section className="area-section">
        <h2>How a Zippy visit works in {town.name}</h2>
        <div className="card stack">
          <p><strong>1. Share the car.</strong> Year, make, model, and where it is parked in {town.name}.</p>
          <p><strong>2. See nearby pros.</strong> Rating, distance, services, and a clear price estimate.</p>
          <p><strong>3. Book and track.</strong> Requested, accepted, en route, in progress, completed.</p>
          <p><strong>4. Pay Zippy.</strong> Customers pay Zippy directly. Mechanics never collect payment.</p>
        </div>
      </section>

      {nearby.length > 0 && (
        <section className="area-section">
          <h2>Nearby towns</h2>
          <ul className="area-chips">
            {nearby.map((other) => (
              <li key={other.slug}>
                <Link href={"/mobile-mechanic/" + other.slug}>{other.name}, IL</Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {counties.length > 0 && (
        <section className="area-section">
          <h2>{town.name} is in {town.countyLabel}</h2>
          <ul className="area-chips">
            {counties.map((county) => (
              <li key={county.slug}>
                <Link href={"/service-area/" + county.slug}>{county.shortName}, {county.state}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="area-section">
        <h2>{town.name} mobile mechanic FAQs</h2>
        {town.faqs.map((faq) => (
          <details className="area-faq" key={faq.question}>
            <summary>{faq.question}</summary>
            <p>{faq.answer}</p>
          </details>
        ))}
      </section>

      <section className="area-section card stack area-contact-card">
        <h2>Need a mechanic in {town.name}?</h2>
        <p className="muted">
          Email <a href={"mailto:" + BUSINESS_EMAIL}>{BUSINESS_EMAIL}</a> or book online. Zippy Mobile Mechanic is based in Bartlett, Illinois 60103.
        </p>
        <div className="area-cta-row">
          <Link className="btn primary" href="/signup?role=customer">Book a mechanic</Link>
          <Link className="btn ghost" href="/signup?role=mechanic">Mechanics: join Zippy in {town.name}</Link>
        </div>
      </section>

      <AreaFooter />
    </main>
  );
}
