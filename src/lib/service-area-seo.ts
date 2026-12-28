import { BUSINESS_EMAIL, BUSINESS_PHONE_E164, SITE_URL } from "@/data/serviceAreas";

export const BUSINESS_ID = SITE_URL + "/#business";

/** Services Zippy already offers on the site, shown on every service-area page. */
export const AREA_SERVICES = [
  {
    title: "Emergency roadside · flat $149",
    text: "Spare tire change, jump start, battery replacement (plus the battery cost), or 5-gallon gas delivery with free gas included. No account needed.",
    href: "/roadside",
    link: "Get roadside help",
  },
  {
    title: "Mobile repairs & diagnostics",
    text: "Brakes, batteries, tires/alignments, engine cooling, oil leaks, check-engine diagnostics, suspension, alternators/starters, transmissions, exhaust, and more, at home, work, or the curb.",
    href: "/signup?role=customer",
    link: "Book a mechanic",
  },
  {
    title: "Key programming · quote on request",
    text: "Send your vehicle and key details to request a key programming quote.",
    href: "/#common-services",
    link: "Request key programming",
  },
  {
    title: "Towing · quote on request",
    text: "Share pickup and drop-off locations for a towing quote from independent tow partners.",
    href: "/#common-services",
    link: "Request towing",
  },
  {
    title: "Scan my car · free with sign up",
    text: "Create a free Zippy account to read and understand check-engine codes with Scan my car.",
    href: "/scanner",
    link: "Scan my car",
  },
  {
    title: "Fleets, dealerships & insurance",
    text: "Fleet owners can request service for one or several vehicles. Dealerships can book lot service or full-time techs. Insurance claim photo inspections are a flat $149.",
    href: "/#for-dealerships",
    link: "Business options",
  },
] as const;

export function businessJsonLd(input: { pageUrl: string; areaServed: unknown }) {
  return {
    "@context": "https://schema.org",
    "@type": ["AutoRepair", "LocalBusiness"],
    "@id": BUSINESS_ID,
    name: "Zippy Mobile Mechanic",
    alternateName: "Zippy Mechanics™",
    url: SITE_URL,
    telephone: BUSINESS_PHONE_E164,
    email: BUSINESS_EMAIL,
    image: SITE_URL + "/icon-512.png",
    address: {
      "@type": "PostalAddress",
      addressLocality: "Bartlett",
      addressRegion: "IL",
      postalCode: "60103",
      addressCountry: "US",
    },
    areaServed: input.areaServed,
    mainEntityOfPage: input.pageUrl,
  };
}

export function faqJsonLd(faqs: { question: string; answer: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: { "@type": "Answer", text: faq.answer },
    })),
  };
}

export function breadcrumbJsonLd(items: { name: string; url: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}
