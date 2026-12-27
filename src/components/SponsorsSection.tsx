import Link from "next/link";

/**
 * "Where we source parts" note and the separate "Sponsors" block at the very bottom of the home page.
 * The parts stores are not sponsors; they are listed only as places parts are sourced from,
 * in plain text with no logos or links. The open sponsor slots are for businesses that want to advertise.
 */
export function SponsorsSection() {
  return (
    <>
      <section className="parts-source-section" id="parts-sources" aria-labelledby="parts-sources-title">
        <h2 className="parts-source-title" id="parts-sources-title">Where we source parts</h2>
        <p className="parts-source-line">
          Parts sourced from local stores including AutoZone, O&apos;Reilly Auto Parts, NAPA and Advance Auto Parts.
        </p>
      </section>

      <section className="sponsors-section sparkles" id="advertise" aria-labelledby="advertise-title">
        <h2 className="sponsors-title" id="advertise-title">Advertise your business here</h2>
        <p className="sponsors-invite">
          Dealerships, fleet companies, insurance companies, and tow companies
        </p>
        <div className="sponsor-slots">
          {[1, 2, 3, 4].map((n) => (
            <Link className="sponsor-slot" href="/advertise" key={n} aria-label={"Ad slot " + n + ": your brand here"}>
              <span className="sponsor-slot-star" aria-hidden="true">✦</span>
              <span>Your brand here</span>
            </Link>
          ))}
        </div>
        <Link className="btn primary sponsor-cta" href="/advertise">Advertise with Zippy<sup className="tm">™</sup></Link>
      </section>
    </>
  );
}
