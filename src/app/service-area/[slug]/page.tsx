import { WarrantyNote } from "@/components/Warranty";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  BUSINESS_EMAIL,
  COUNTIES,
  SITE_URL,
  TOWN_BY_NAME,
  getCountyBySlug,
  getTownsForCounty,
} from "@/data/serviceAreas";
import { AreaFooter, AreaTopbar, JsonLd } from "@/components/ServiceAreaParts";
import { AREA_SERVICES, breadcrumbJsonLd, businessJsonLd, faqJsonLd } from "@/lib/service-area-seo";

export const dynamicParams = false;

export function generateStaticParams() {
  return COUNTIES.map((county) => ({ slug: county.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const county = getCountyBySlug(slug);
  if (!county) return {};
  const title = "Mobile Mechanic in " + county.name + ", " + county.state + " – We Come to You | Zippy Mechanics™";
  const url = SITE_URL + "/service-area/" + county.slug;
  return {
    title: { absolute: title },
    description: county.metaDescription,
    alternates: { canonical: url },
    openGraph: { title, description: county.metaDescription, url, siteName: "Zippy Mechanics™", type: "website" },
  };
}

export default async function CountyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const county = getCountyBySlug(slug);
  if (!county) notFound();

  const pageUrl = SITE_URL + "/service-area/" + county.slug;
  const place = county.name + ", " + county.state;
  const linkedTowns = getTownsForCounty(county.slug);
  const linkedNames = new Set(linkedTowns.map((town) => town.name.toLowerCase()));
  const listedTowns = county.townNames.filter((name, index, all) => all.indexOf(name) === index);
  const otherCounties = COUNTIES.filter((other) => other.slug !== county.slug);

  return (
    <main className="shell wide">
      <AreaTopbar />
      <JsonLd
        data={businessJsonLd({
          pageUrl,
          areaServed: {
            "@type": "AdministrativeArea",
            name: county.name + ", " + county.stateName,
          },
        })}
      />
      <JsonLd data={faqJsonLd(county.faqs)} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", url: SITE_URL + "/" },
          { name: "Areas we serve", url: SITE_URL + "/service-area" },
          { name: place, url: pageUrl },
        ])}
      />

      <nav className="area-breadcrumb" aria-label="Breadcrumb">
        <Link href="/">Home</Link> › <Link href="/service-area">Areas we serve</Link> › {place}
      </nav>

      <section className="area-hero stack">
        <span className="pill">{county.regionLabel}</span>
        <h1>Mobile Mechanic in {place} – We Come to You</h1>
        <p className="lead">{county.intro}</p>
        <p>{county.expansionNote}</p>
        <div className="area-cta-row">
          <Link className="btn primary" href="/signup?role=customer&intent=future">Join for free</Link>
          <Link className="btn ghost" href="/signup?role=customer">Book a mechanic</Link>
          <Link className="btn ghost" href="/signup?role=mechanic">Mechanics: join Zippy in {county.name}</Link>
        </div>
      </section>

      <section className="area-section">
        <h2>Towns in {county.name}</h2>
        <p className="muted">Town names link to a Zippy town page where one is available.</p>
        <ul className="area-chips">
          {listedTowns.map((name) => {
            const town = TOWN_BY_NAME.get(name.toLowerCase());
            const linked = town && (linkedNames.has(name.toLowerCase()) || town.countySlugs.includes(county.slug) || county.state === "IL");
            return (
              <li key={name}>
                {linked && town ? (
                  <Link href={"/mobile-mechanic/" + town.slug}>{name}, IL</Link>
                ) : (
                  <span>{name}</span>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="area-section">
        <h2>Major roads in {county.name}</h2>
        <ul className="area-chips">
          {county.corridors.map((road) => (
            <li key={road}><span>{road}</span></li>
          ))}
        </ul>
      </section>

      <section className="area-section">
        <h2>Zippy services</h2>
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

      <section className="area-section card stack">
        <span className="pill mint">For mechanics</span>
        <h2>Mechanics: join Zippy in {county.name}</h2>
        <p className="muted">
          Sign up as an independent 1099 contractor. Set your radius, rate, and hours. Customers pay Zippy, and Zippy pays you.
        </p>
        <div className="area-cta-row">
          <Link className="btn primary" href="/signup?role=mechanic">Mechanics: join Zippy in {county.name}</Link>
          <Link className="btn ghost" href="/dealership-tech">Already a mechanic at a dealership?</Link>
        </div>
      </section>

      <section className="area-section">
        <h2>{county.name} FAQs</h2>
        {county.faqs.map((faq) => (
          <details className="area-faq" key={faq.question}>
            <summary>{faq.question}</summary>
            <p>{faq.answer}</p>
          </details>
        ))}
      </section>

      <section className="area-section">
        <h2>Other counties</h2>
        <ul className="area-chips">
          {otherCounties.map((other) => (
            <li key={other.slug}>
              <Link href={"/service-area/" + other.slug}>{other.name}, {other.state}</Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="area-section card stack area-contact-card">
        <h2>Customers in {county.name}</h2>
        <p className="muted">
          Email <a href={"mailto:" + BUSINESS_EMAIL}>{BUSINESS_EMAIL}</a>, book online, or join for free so your account is ready when you need a mechanic.
        </p>
        <div className="area-cta-row">
          <Link className="btn primary" href="/signup?role=customer&intent=future">Join for free</Link>
          <Link className="btn ghost" href="/roadside">Emergency roadside · $149</Link>
        </div>
      </section>

      <AreaFooter />
    </main>
  );
}
