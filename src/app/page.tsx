import { WarrantyNote } from "@/components/Warranty";
import Link from "next/link";
import { DiagnosticFirstOption } from "@/components/DiagnosticFirst";
import { Brand } from "@/components/Brand";
import { PayPerRepair } from "@/components/PayPerRepair";
import { DealershipChoices } from "@/components/DealershipChoices";
import { Mascot } from "@/components/Mascot";
import { ContactFooter } from "@/components/ContactFooter";
import { SponsorsSection } from "@/components/SponsorsSection";
import { AreasWeServe } from "@/components/ServiceAreaParts";
import { CommonServices } from "@/components/CommonServices";
import { IllinoisMap } from "@/components/IllinoisMap";
import { MechanicBonusOffer } from "@/components/MechanicBonusOffer";
import { money } from "@/lib/pricing";
import { roadsidePriceCents } from "@/lib/roadside";
import { inspectionPriceCents } from "@/lib/inspection";
import { RealReviews, ReviewsDivider } from "@/components/RealReviews";
import { CustomersChoice } from "@/components/CustomersChoice";
import { getPublicReviews } from "@/lib/public-reviews";

export const dynamic = "force-dynamic";

export default async function LandingPage() {
  const reviews = await getPublicReviews().catch(() => null);
  return (
    <main className="shell wide">
      <header className="topbar">
        <Brand />
        <div className="header-actions">
          <div className="row">
            <Link className="btn ghost" href="/login">Log in</Link>
            <Link className="btn primary" href="/signup">Sign up</Link>
          </div>
          <Link className="btn merch-link" href="/store">Merch Store</Link>
          <Link className="btn ghost" href="/scanner">Scan my car — free with sign up</Link>
        </div>
      </header>

      <section className="hero stack">
        <div className="hero-badge">Zippy<sup className="tm">™</sup> helps right in your driveway, dealership and much more</div>
        <div className="hero-row sparkles">
          <div className="hero-copy">
            <h1>A mechanic comes to you. Zippy, friendly, and local.</h1>
          </div>
          <Mascot size={190} priority />
        </div>
        <p className="lead">
          Zippy Mechanics matches Illinois drivers, dealerships, fleet owners, and insurance companies with independent mobile mechanics.
          Tell us the car and the trouble, see who is nearby, and book a time that works.
        </p>
        <Link className="card roadside-card" href="/roadside" style={{ display: "block", marginBottom: 12 }}>
          <span className="pill emergency">Emergency Roadside</span>
          <h2 style={{ marginTop: 6 }}>Flat {money(roadsidePriceCents())} roadside help, no account needed</h2>
          <p className="muted">Spare tire change, jump start, battery replacement, or 5-gallon gas delivery. The nearest available mechanics are alerted first.</p>
        </Link>
        <div className="choice">
          <div className="card" id="for-customers">
            <span className="pill">For customers</span>
            <DiagnosticFirstOption />
            <h2>I need a mechanic</h2>
            <p className="muted">Oil, brakes, batteries, diagnostics, and more — at home, work, or the curb.</p>
            <p className="muted" id="customer-rewards-note"><strong>Zippy Rewards:</strong> earn 1,000 points for every $100 spent. 10,000 points gets a free oil change, and 25,000 points gets a free routine service multi-point inspection.</p>
            <PayPerRepair
              signupHref="/signup?role=customer"
              loggedInHref="/customer/book"
            />
          </div>
          <div className="card join-free" id="join-for-free">
            <span className="pill">For customers</span>
            <h2 style={{ marginTop: 6 }}>I don&apos;t need service now but will need it in the future</h2>
            <p className="muted">Join for free today. No booking and no payment needed. Your free account is ready whenever you need a mechanic.</p>
            <Link className="btn primary block" href="/signup?role=customer&intent=future">Join for free</Link>
          </div>
          <div className="card" id="for-dealerships">
            <span className="pill ink">For dealerships</span>
            <h2>Mechanics for your lot</h2>
            <p className="muted">Book a mobile mechanic for vehicles on the lot, or hire full-time technicians: a $1,000 per month Zippy service fee plus at least $50 per hour for each technician, minimum 2 technicians.</p>
            <DealershipChoices />
          </div>
          <Link className="card" href="/signup?role=fleet">
            <span className="pill">For fleet owners</span>
            <h2>Keep my fleet on the road</h2>
            <p className="muted">Add your company vehicles, request a mobile mechanic for one or several at once, and track each vehicle&apos;s service history.</p>
          </Link>
          <Link className="card" href="/signup?role=insurer">
            <span className="pill ink">For insurance companies</span>
            <h2>Claim photo inspections</h2>
            <p className="muted">Send a nearby mobile mechanic to photograph a claimed vehicle with a required photo checklist, then view and download the photo report. Flat {money(inspectionPriceCents())} per inspection.</p>
          </Link>
          <div className="card" id="for-mechanics">
            <span className="pill mint">For mechanics</span>
            <h2>I want to take jobs</h2>
            <p className="muted">Sign up as an independent 1099 contractor. Set your radius, rate, and hours.</p>
            <MechanicBonusOffer />
            <Link className="btn primary block" href="/signup?role=mechanic" style={{ marginTop: 10 }}>Become a Zippy mechanic</Link>
          </div>
          <div className="card" id="for-dealership-techs">
            <span className="pill mint">Dealership tech – side jobs</span>
            <h2>Already a mechanic at a dealership?</h2>
            <p className="muted">Pick up side jobs as an independent 1099 mechanic on your evenings, weekends, or days off. A short application, and you only get jobs during the windows you choose.</p>
            <MechanicBonusOffer />
            <Link className="btn primary block" href="/dealership-tech" style={{ marginTop: 10 }}>Apply for side jobs</Link>
          </div>
        </div>
      </section>

      <section className="stack" style={{ marginTop: 22 }}>
        <h2>How a visit works</h2>
        <div className="card stack">
          <p><strong>1. Share the car.</strong> Year, make, model, and where it is sitting. Dealerships add a stock number, and fleet owners pick from their saved vehicles.</p>
          <p><strong>2. See nearby pros.</strong> Rating, distance, services, and a clear price estimate.</p>
          <p><strong>3. Book and track.</strong> Requested, accepted, en route, in progress, completed.</p>
        </div>
      </section>

      <section className="stack" style={{ marginTop: 22 }}>
        <h2>Common services</h2>
        <DiagnosticFirstOption />
        <CommonServices />
        <WarrantyNote />
      </section>

      <RealReviews initial={reviews} />
      <ReviewsDivider />
      <CustomersChoice />

      <IllinoisMap />

      <p className="footer-note">Zippy Mechanics<sup className="tm">™</sup> · Mobile repair across Illinois</p>
      <p className="footer-note">Mechanics on Zippy are independent contractors, not employees.</p>
      <p className="footer-note">Pay Zippy directly: scan to pay or Cash App $ZippyMechanics. Mechanics never collect payment.</p>
      <p className="footer-note"><a href="/warranty">Parts Warranty</a> · <a href="/privacy">Privacy</a> · <a href="/terms">Terms</a></p>
      <ContactFooter />
      <AreasWeServe />
      <SponsorsSection />
    </main>
  );
}
