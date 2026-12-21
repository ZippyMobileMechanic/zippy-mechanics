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
        <p>The customer membership is $199 per month and covers labor on repair quotes. Travel and parts stay payable. Dealership and mechanic accounts are not eligible for that membership.</p>
        <p>This preview records card, Zelle, and Cash App payments. It does not move real money. A live launch needs a payment processor, tax handling, and contractor agreements.</p>
        <p>You must be old enough to form a contract, give accurate vehicle and location details, and use the service only for lawful repairs.</p>
        <p>You can delete your account from Account. Deleting an account ends your login. Open jobs may still need to be cancelled or finished with the other party.</p>
        <p>These terms are a draft for Illinois operations and are not a substitute for legal advice.</p>
      </div>
      <p className="footer-note"><Link href="/privacy">Privacy policy</Link> · <Link href="/">Home</Link></p>
    </main>
  );
}
