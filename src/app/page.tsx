import Link from "next/link";
import { Brand } from "@/components/Brand";
import { SERVICES } from "@/lib/catalog";

export default function LandingPage() {
  return (
    <main className="shell wide">
      <header className="topbar">
        <Brand />
        <div className="row">
          <Link className="btn ghost" href="/login">Log in</Link>
          <Link className="btn primary" href="/signup">Sign up</Link>
        </div>
      </header>

      <section className="hero stack">
        <div className="hero-badge">Fast help, right in your driveway</div>
        <h1>A mechanic comes to you. Zippy, friendly, and local.</h1>
        <p className="lead">
          Zippy Mechanics matches Illinois drivers and dealerships with independent mobile mechanics.
          Tell us the car and the trouble, see who is nearby, and book a time that works.
        </p>
        <div className="choice">
          <Link className="card" href="/signup?role=customer">
            <span className="pill">For drivers</span>
            <h2>I need a mechanic</h2>
            <p className="muted">Oil, brakes, batteries, diagnostics, and more — at home, work, or the curb. Drivers can add a $199 monthly plan that covers labor.</p>
          </Link>
          <Link className="card" href="/signup?role=dealership">
            <span className="pill ink">For dealerships</span>
            <h2>Request a lot mechanic</h2>
            <p className="muted">Send a mobile mechanic to a stock vehicle on the lot, with the same nearby quotes and tracking.</p>
          </Link>
          <Link className="card" href="/signup?role=mechanic">
            <span className="pill mint">For mechanics</span>
            <h2>I want to take jobs</h2>
            <p className="muted">Sign up as an independent 1099 contractor. Set your radius, rate, and hours.</p>
          </Link>
        </div>
      </section>

      <section className="stack" style={{ marginTop: 22 }}>
        <h2>How a visit works</h2>
        <div className="card stack">
          <p><strong>1. Share the car.</strong> Year, make, model, and where it is sitting. Dealerships add a stock number.</p>
          <p><strong>2. See nearby pros.</strong> Rating, distance, services, and a clear price estimate.</p>
          <p><strong>3. Book and track.</strong> Requested, accepted, en route, in progress, completed.</p>
        </div>
      </section>

      <section className="stack" style={{ marginTop: 22 }}>
        <h2>Common services</h2>
        <div className="chips">
          {SERVICES.filter((service) => service.id !== "other").map((service) => (
            <span className="chip" key={service.id}>{service.label}</span>
          ))}
        </div>
      </section>

      <section className="card stack" style={{ marginTop: 22 }}>
        <h2>Built for Illinois</h2>
        <p className="muted">
          Search a town anywhere in Illinois, from Chicago and Rockford to Peoria, Springfield,
          Champaign, and Carbondale. Mechanics on Zippy are independent contractors, not employees.
        </p>
        <p className="muted">Pay with a card, Zelle, or Cash App. This preview records the payment and does not move real money.</p>
      </section>

      <p className="footer-note">Zippy Mechanics · Mobile repair across Illinois</p>
      <p className="footer-note"><a href="/privacy">Privacy</a> · <a href="/terms">Terms</a></p>
    </main>
  );
}
