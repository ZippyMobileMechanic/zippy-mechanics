import Link from "next/link";

/**
 * "Sponsors" block at the very bottom of the home page.
 * The parts stores named here are not sponsors; they are listed only as places parts are sourced from,
 * in plain text with no logos or links. The open slots are for businesses that want to advertise.
 */
export function SponsorsSection() {
  return (
    <section className="sponsors-section sparkles" id="sponsors" aria-labelledby="sponsors-title">
      <h2 className="sponsors-title" id="sponsors-title">Sponsors</h2>
      <p className="sponsors-parts">
        Parts sourced from local stores including AutoZone, O&apos;Reilly Auto Parts, NAPA and Advance Auto Parts.
      </p>
      <div className="sponsor-slots">
        {[1, 2, 3, 4].map((n) => (
          <Link className="sponsor-slot" href="/advertise" key={n} aria-label={"Sponsor slot " + n + ": your brand here"}>
            <span className="sponsor-slot-star" aria-hidden="true">✦</span>
            <span>Your brand here</span>
          </Link>
        ))}
      </div>
      <Link className="btn primary sponsor-cta" href="/advertise">Become a Zippy<sup className="tm">™</sup> sponsor</Link>
    </section>
  );
}
