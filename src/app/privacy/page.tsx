import Link from "next/link";
import { Brand } from "@/components/Brand";

export default function PrivacyPage() {
  return (
    <main className="shell">
      <Brand />
      <h1 style={{ marginTop: 18 }}>Privacy policy</h1>
      <p className="muted">Draft for Zippy Mechanics. Michael should have counsel review this before store submission.</p>
      <div className="card stack">
        <p>Zippy Mechanics is a marketplace that connects Illinois drivers and dealerships with independent mobile mechanics.</p>
        <p>We collect the account details you enter, including name, email, phone, and password. Mechanics also submit a service area, skills, and a mock tax placeholder. We do not ask for a real Social Security number in this preview.</p>
        <p>If you allow location, the app uses your device location to pick the nearest Illinois town and find nearby mechanics. You can refuse location and choose a town yourself.</p>
        <p>Job details include the vehicle, the problem, the visit location, quotes, payment status, and ratings. Payments go to Zippy by scan to pay, Cash App, or card. Card payments are processed by Stripe when card payments are turned on.</p>
        <p>The apps can register a device for job-status notifications. Push delivery stays off until Firebase and Apple push keys are added.</p>
        <p>You can delete your account in the app from Account, or on the web at /delete-account. Deletion removes your login, profile, and the jobs you requested. Records needed to finish an open visit with another person may keep a job reference without your login.</p>
        <p>Questions: zippymobilemechanicowner@gmail.com.</p>
      </div>
      <p className="footer-note"><Link href="/delete-account">Delete account</Link> · <Link href="/warranty">Parts Warranty</Link> · <Link href="/terms">Terms of use</Link> · <Link href="/">Home</Link></p>
    </main>
  );
}
