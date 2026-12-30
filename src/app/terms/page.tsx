import Link from "next/link";
import { Brand } from "@/components/Brand";

export default function TermsPage() {
  return (
    <main className="shell">
      <Brand />
      <h1 style={{ marginTop: 18 }}>Terms of use</h1>
      <p className="muted">Draft for Zippy Mechanics. Michael should have counsel review this before store submission.</p>
      <div className="card stack">
        <p>Zippy Mechanics is a marketplace. Mechanics who take jobs are independent 1099 contractors, not Zippy employees. Zippy does not set their schedule or treat them as staff.</p>
        <p>Customers and dealerships request a visit, see a quote, and confirm payment. The mechanic decides whether to accept. A quote is an estimate until the work is done.</p>
        <p>Mechanics, including dealership technicians applying for side jobs, must take the Zippy ASE-style skills test after signing up before they can be approved. The test has 50 original questions. It is not the official ASE exam, and Zippy Mechanics is not affiliated with or endorsed by ASE. The score sets the mechanic&apos;s payout tier on each job&apos;s labor, travel, and flat fees: 100% correct gives the mechanic 75% (Zippy 25%), 90% to 99% gives 70% (Zippy 30%), and 80% to 89% gives 65% (Zippy 35%). A score below 80% does not pass, the mechanic cannot be approved, and the test may be retaken after 7 days. Zippy buys the parts after the customer pays. You never pay for parts. Mechanics also get their tier share of any Service mode parts markup. The owner may adjust a mechanic&apos;s payout percent. The 25% user fee applies to labor and parts markup; parts cost passes through to buy the parts.</p>
        <section id="pricing">
          <h2>Pricing</h2>
          <p>Service prices shown as &quot;Starts at&quot; are starting prices. The final price is set at the time of service, after the mechanic&apos;s on-site diagnostic, based on your vehicle, its condition and how long the job takes. You will see and approve any change before work begins, and parts are approved and paid for before they are purchased. &quot;Starts at&quot; prices are labor only; parts are quoted separately. Flat prices, such as emergency roadside and insurance claim photo inspections, stay as listed.</p>
        </section>
        <p>Customers pay per repair: each visit is priced from its quote (labor, parts, and travel). Dealerships hiring full-time technicians pay a Zippy service fee of $1,000 per month, which is Zippy&apos;s fee, plus a technician wage of at least $50 per hour for each technician, with a minimum of 2 technicians. Technician wages are not subject to an additional Zippy percentage.</p>
        <p>Zippy Rewards is for customer accounts only. Customers earn 1,000 points for every $100 they pay on completed, paid visits. 10,000 points can be redeemed for a free oil change, and 25,000 points for a free routine service multi-point inspection. Points have no cash value, can&apos;t be transferred, and Zippy may change or end the rewards program.</p>
        <p id="mechanic-bonuses">Mechanic bonuses: independent mechanics and dealership technicians taking side jobs can earn a one-time $1,000 sign-on bonus after 100 completed work orders (completed and paid jobs, including Zippy Rewards visits; cancelled, declined, or refunded jobs do not count). After reaching 100 completed jobs, a mechanic who stays active with at least 5 completed repair jobs in the 30 days before a US federal holiday earns a $100 holiday payout for that holiday, <strong>No work required on holidays.</strong> Only jobs completed before a holiday count toward that holiday&apos;s bonus, so declining or not taking jobs on a holiday never counts against the mechanic. The 11 federal holidays are New Year&apos;s Day, MLK Jr. Day, Presidents&apos; Day, Memorial Day, Juneteenth, Independence Day, Labor Day, Columbus Day, Veterans Day, Thanksgiving, and Christmas, on their actual dates. Bonuses are paid as 1099 contractor payments, and Zippy may change or end the bonus program.</p>
        <p>Customers, dealerships, fleets, and insurance companies pay Zippy directly: scan to pay or Cash App at $ZippyMechanics. Card payments, when available, go to Zippy. Mechanics and technicians never collect payment; Zippy pays mechanics their share.</p>
        <p>You must be old enough to form a contract, give accurate vehicle and location details, and use the service only for lawful repairs.</p>
        <p>You can delete your account from Account. Deleting an account ends your login. Open jobs may still need to be cancelled or finished with the other party.</p>
        <p>These terms are a draft for Illinois operations and are not a substitute for legal advice.</p>
      </div>
      <p className="footer-note"><Link href="/warranty">Parts Warranty</Link> · <Link href="/privacy">Privacy policy</Link> · <Link href="/">Home</Link></p>
    </main>
  );
}
