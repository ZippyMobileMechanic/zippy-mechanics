import Link from "next/link";
import { liveAds } from "@/lib/ads";

const SLOT_COUNT = 4;

/**
 * "Where we source parts" note and the separate advertising block at the very bottom of the home page.
 * The parts stores are not advertisers; they are listed only as places parts are sourced from,
 * in plain text with no logos or links. Paid, live ads fill the slots first; empty slots say "Your brand here".
 */
export async function SponsorsSection() {
  const ads = await liveAds();
  const emptySlots = Math.max(0, SLOT_COUNT - ads.length);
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
          {ads.map((ad) => (
            <a
              className="sponsor-slot sponsor-slot-ad"
              href={ad.websiteUrl}
              key={ad.id}
              target="_blank"
              rel="sponsored noopener"
              aria-label={ad.company}
            >
              <img src={"/api/ads/" + ad.id + "/logo?v=" + ad.logoVersion} alt={ad.company + " logo"} loading="lazy" />
            </a>
          ))}
          {Array.from({ length: emptySlots }, (_, i) => (
            <Link className="sponsor-slot" href="/advertise" key={"empty-" + i} aria-label={"Ad slot " + (ads.length + i + 1) + ": your brand here"}>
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
