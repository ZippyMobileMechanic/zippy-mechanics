import { WarrantyNote } from "@/components/Warranty";
import type { Metadata } from "next";
import Link from "next/link";
import { BUSINESS_EMAIL, COUNTIES, SITE_URL, TOWNS } from "@/data/serviceAreas";
import { AreaFooter, AreaTopbar, AreasWeServe, JsonLd } from "@/components/ServiceAreaParts";
import { breadcrumbJsonLd, businessJsonLd } from "@/lib/service-area-seo";

const TITLE = "Areas We Serve – Mobile Mechanics in the Chicago Suburbs & Lake County | Zippy Mechanics™";
const DESCRIPTION =
  "Zippy Mobile Mechanic comes to you across Bartlett, the Chicago suburbs, and Lake County, IL, and is expanding to nearby Illinois, Wisconsin, and Indiana counties. See every town and county we serve.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: SITE_URL + "/service-area" },
  openGraph: { title: TITLE, description: DESCRIPTION, url: SITE_URL + "/service-area", siteName: "Zippy Mechanics™", type: "website" },
};

export default function ServiceAreaIndexPage() {
  const pageUrl = SITE_URL + "/service-area";
  return (
    <main className="shell wide">
      <AreaTopbar />
      <JsonLd
        data={businessJsonLd({
          pageUrl,
          areaServed: [
            ...TOWNS.map((town) => ({ "@type": "City", name: town.name + ", " + town.stateName })),
            ...COUNTIES.map((county) => ({ "@type": "AdministrativeArea", name: county.name + ", " + county.stateName })),
          ],
        })}
      />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", url: SITE_URL + "/" },
          { name: "Areas we serve", url: pageUrl },
        ])}
      />

      <nav className="area-breadcrumb" aria-label="Breadcrumb">
        <Link href="/">Home</Link> › Areas we serve
      </nav>

      <section className="area-hero stack">
        <span className="pill">For customers</span>
        <h1>Areas we serve</h1>
        <p className="lead">
          Zippy Mobile Mechanic sends independent mobile mechanics to your driveway, workplace, or roadside. Pick your town for local details, or see the county pages for areas where Zippy is expanding.
        </p>
        <div className="area-cta-row">
          <Link className="btn primary" href="/signup?role=customer">Book a mechanic</Link>
          <Link className="btn ghost" href="/signup?role=customer&intent=future">Join for free</Link>
          <Link className="btn ghost" href="/signup?role=mechanic">Become a Zippy mechanic</Link>
        </div>
      </section>

      <WarrantyNote />

      <AreasWeServe compact />

      <section className="area-section card stack area-contact-card">
        <h2>Questions about your area?</h2>
        <p className="muted">
          Email <a href={"mailto:" + BUSINESS_EMAIL}>{BUSINESS_EMAIL}</a> or <Link href="/support">open a support ticket</Link>. Zippy Mobile Mechanic is based in Bartlett, Illinois 60103.
        </p>
      </section>

      <AreaFooter />
    </main>
  );
}
