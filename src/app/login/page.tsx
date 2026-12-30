"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { Mascot } from "@/components/Mascot";
import { Brand } from "@/components/Brand";
import { CustomersChoice } from "@/components/CustomersChoice";
import { RealReviews, ReviewsDivider } from "@/components/RealReviews";
import { GetAppLink } from "@/components/ZippyInstall";
import { api, homeFor } from "@/lib/client";

/** Only allow same-site customer paths such as /customer/book?service=engine_rebuild. */
function safeNext(value: string | null): string | null {
  if (!value || !(value.startsWith("/customer") || value === "/scanner") || value.startsWith("//") || value.includes("\\")) return null;
  return value;
}

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [signupHref, setSignupHref] = useState("/signup");
  const [staffMode, setStaffMode] = useState(false);
  const [phone, setPhone] = useState("");
  useEffect(() => {
    const next = safeNext(new URLSearchParams(window.location.search).get("next"));
    if (next) setSignupHref("/signup?role=customer&next=" + encodeURIComponent(next));
    if (new URLSearchParams(window.location.search).get("staff") === "1") setStaffMode(true);
  }, []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await api<{ role: string }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify(staffMode ? { phone, password } : { email, password }),
      });
      const next = safeNext(new URLSearchParams(window.location.search).get("next"));
      router.push(next === "/scanner" ? next : result.role === "customer" && next ? next : homeFor(result.role));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not log in.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="shell">
      <Brand />
      <div className="mascot-center sparkles" style={{ width: 120 }}><Mascot size={120} priority /></div>
      <h1 style={{ marginTop: 22 }}>Welcome back</h1>
      <p className="muted">Log in to book a visit or pick up the next job.</p>
      <form className="card stack" onSubmit={onSubmit}>
        {staffMode ? (
          <label>Staff phone number<input value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" inputMode="tel" autoComplete="tel" required /></label>
        ) : (
          <label>Email<input value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="email" required /></label>
        )}
        <label>Password<input value={password} onChange={(e) => setPassword(e.target.value)} type="password" autoComplete="current-password" required /></label>
        {error ? <div className="error">{error}</div> : null}
        <button className="btn primary block" disabled={busy}>{busy ? "Signing in…" : staffMode ? "Staff log in" : "Log in"}</button>
      </form>
      {!staffMode ? <p className="footer-note"><Link href="/forgot-password">Forgot password?</Link></p> : null}
      <p className="footer-note">
        {staffMode ? "Staff sign in with the phone number the owner added. " : "Zippy staff? "}
        <button type="button" className="btn ghost" onClick={() => { setStaffMode(!staffMode); setError(""); }}>
          {staffMode ? "Log in with email instead" : "Staff? Sign in with phone"}
        </button>
      </p>
      <p className="footer-note">New here? <Link href={signupHref}><strong>Create an account</strong></Link></p>
      <p className="footer-note"><Link href="/privacy">Privacy</Link> · <Link href="/warranty">Parts Warranty</Link> · <Link href="/terms">Terms</Link> · <GetAppLink /></p>

      <RealReviews />
      <ReviewsDivider />
      <CustomersChoice />
    </main>
  );
}
