/**
 * Independent Contractor Agreement text, shared by the agreement page and the approval email.
 * No database imports, so client components can use it too.
 */
export const AGREEMENT_VERSION = "1.0";
export const AGREEMENT_EFFECTIVE = "December 27, 2026";
export const AGREEMENT_PATH = "/contractor-agreement";
export const AGREEMENT_SIGN_PATH = "/mechanic/agreement";

export type AgreementSection = { heading: string; paragraphs: string[]; bullets?: string[] };

export const AGREEMENT_INTRO =
  "This Independent Contractor Agreement (the \"Agreement\") is between Zippy Mobile Mechanic (\"Zippy\"), owned by Michael Morzos, Bartlett, Illinois, " +
  "and the contractor who signs it (\"Contractor\"). It applies to mechanics, key programming technicians, and tow / transport partners who work through Zippy.";

export const AGREEMENT_SECTIONS: AgreementSection[] = [
  {
    heading: "1. Independent contractor (1099) status",
    paragraphs: [
      "Contractor is an independent contractor, not an employee of Zippy. Nothing in this Agreement creates an employment, partnership, or joint venture relationship.",
    ],
    bullets: [
      "Contractor sets their own hours and chooses when to be available.",
      "Contractor may accept or decline any job offered through Zippy.",
      "Contractor uses their own tools, equipment, and vehicle.",
      "Contractor carries their own liability insurance.",
      "This Agreement is non-exclusive. Contractor may work for others, including other companies and customers.",
      "Contractor is responsible for their own federal, state, and local taxes, including self-employment tax. Zippy does not withhold taxes.",
      "Contractor receives no employee benefits from Zippy. Zippy reports Contractor's pay on IRS Form 1099 when required.",
    ],
  },
  {
    heading: "2. Quality and customer-service standards",
    paragraphs: [
      "To give customers consistent, trustworthy service, Zippy asks every contractor to follow these customer-service standards on each job:",
    ],
    bullets: [
      "Scan the vehicle's VIN barcode on site before starting work.",
      "Use a scanner and complete a diagnosis before recommending repairs.",
      "Complete a battery test before starting service.",
      "Show diagnostic trouble codes (DTCs) and explain the findings to the customer.",
    ],
  },
  {
    heading: "3. No collecting payments",
    paragraphs: [
      "Contractor never collects payment from any customer, dealership, fleet company, or insurance company. All payments go to Zippy. Zippy then pays Contractor their share.",
    ],
  },
  {
    heading: "4. Pay share",
    paragraphs: [
      "Contractor's share of each job's labor, travel, and flat fees is set by their score on Zippy's 50-question ASE-style skills test. A score of 80% or higher is required to pass:",
    ],
    bullets: [
      "100% score: Contractor receives 75%.",
      "90% to 99% score: Contractor receives 70%.",
      "80% to 89% score: Contractor receives 65%.",
    ],
  },
  {
    heading: "5. Parts",
    paragraphs: [
      "For parts bought during service, the customer must approve and pay the parts quote before any parts are bought. Zippy buys the parts after the customer pays. You never pay for parts. Parts cost is not deducted from Contractor's pay. " +
        "The parts markup is split by the same tier as labor: Contractor receives 75%, 70%, or 65% of the markup, matching their test tier.",
      "Key programming technicians and tow / transport partners who do not take the skills test are paid according to the payout percentage shown on their Zippy dashboard.",
    ],
  },
  {
    heading: "6. Bonuses",
    paragraphs: ["Bonuses are paid as 1099 contractor payments. Zippy may change or end the bonus program."],
    bullets: [
      "Sign-on bonus: a one-time $1,000 bonus after Contractor completes 100 work orders (completed jobs with confirmed payment).",
      "Federal holiday loyalty bonus: $100 on each of the 11 US federal holidays for contractors who have completed 100 or more jobs and stay active with at least 5 completed jobs in the 30 days before the holiday. No work is required on holidays.",
    ],
  },
  {
    heading: "7. Confidentiality and customer relationships",
    paragraphs: [
      "Contractor will keep customer information learned through Zippy private and use it only to do Zippy jobs. While working with Zippy, and for a reasonable time after, Contractor agrees not to use Zippy's customer lists to solicit Zippy customers for work outside of Zippy.",
    ],
  },
  {
    heading: "8. Ending this Agreement",
    paragraphs: [
      "Either Contractor or Zippy may end this Agreement at any time by giving the other written notice, including by email or through the app. Zippy will pay Contractor for completed jobs owed up to the end date.",
    ],
  },
  {
    heading: "9. Illinois law",
    paragraphs: ["This Agreement is governed by the laws of the State of Illinois."],
  },
  {
    heading: "10. Electronic signature",
    paragraphs: [
      "Contractor agrees that typing their full legal name, checking \"I agree\", and selecting Sign is Contractor's electronic signature, and that it has the same effect as a handwritten signature. " +
        "Zippy records the typed name, the date and time, the IP address, and the version of this Agreement that was signed.",
    ],
  },
];

export const AGREEMENT_FOOTER = "Template — have an attorney review.";

/** Plain-text version of the agreement, used in emails. */
export function agreementPlainText(): string {
  const lines = ["Zippy Mobile Mechanic – Independent Contractor Agreement (version " + AGREEMENT_VERSION + ")", "", AGREEMENT_INTRO, ""];
  for (const s of AGREEMENT_SECTIONS) {
    lines.push(s.heading);
    for (const p of s.paragraphs) lines.push(p);
    for (const b of s.bullets ?? []) lines.push("- " + b);
    lines.push("");
  }
  lines.push(AGREEMENT_FOOTER);
  return lines.join("\n");
}
