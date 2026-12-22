"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { AppNav } from "@/components/AppNav";
import { Brand } from "@/components/Brand";
import { api, money, when } from "@/lib/client";
import { PLAN_DISCLAIMER } from "@/lib/plan-copy";

type Subscription = {
  status: string;
  price_cents: number;
  starts_at: string;
  ends_at: string;
  payment_provider: string;
  payment_reference: string;
};

type Method = "card" | "zelle" | "cashapp";

export default function MembershipPage() {
  const router = useRouter();
  const [priceCents, setPriceCents] = useState(19900);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [allowance, setAllowance] = useState<{ allowanceCents: number; usedCents: number; remainingCents: number } | null>(null);
  const [method, setMethod] = useState<Method>("card");
  const [cardNumber, setCardNumber] = useState("4242424242424242");
  const [payerHandle, setPayerHandle] = useState("");
  const [zelleRecipient, setZelleRecipient] = useState("onemanmovertransport@gmail.com");
  const [cashAppCashtag, setCashAppCashtag] = useState("$ZippyMechanics");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);

  async function load() {
    const me = await api<{ user: { role: string } | null }>("/api/me");
    if (!me.user || me.user.role !== "customer") {
      router.replace("/login");
      return;
    }
    const data = await api<{
      priceCents: number;
      subscription: Subscription | null;
      planAllowance?: { allowanceCents: number; usedCents: number; remainingCents: number } | null;
      zelleRecipient: string;
      cashAppCashtag: string;
    }>("/api/subscription");
    setPriceCents(data.priceCents);
    setSubscription(data.subscription);
    setAllowance(data.planAllowance ?? null);
    setZelleRecipient(data.zelleRecipient);
    setCashAppCashtag(data.cashAppCashtag);
    setLoaded(true);
  }

  useEffect(() => {
    void load().catch(() => router.replace("/login"));
  }, [router]);

  async function subscribe(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/api/subscription", {
        method: "POST",
        body: JSON.stringify(method === "card" ? { method, cardNumber } : { method, payerHandle }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start the membership.");
    } finally {
      setBusy(false);
    }
  }

  if (!loaded) return <main className="shell"><p>Loading membership…</p></main>;

  return (
    <main className="shell">
      <Brand href="/customer" />
      <h1 style={{ marginTop: 16 }}>Customer membership</h1>
      <p className="muted">For customers only. Dealerships and mechanics are not on this plan.</p>

      <div className="card stack">
        <div className="spread">
          <strong>{money(priceCents)} / month</strong>
          <span className="pill mint">Up to $500 labor/month</span>
        </div>
        <p>{PLAN_DISCLAIMER} The mechanic is still paid for the labor.</p>
        {subscription ? (
          <div className="notice">
            Active through {when(subscription.ends_at)}.{allowance ? ` Plan labor used this month: ${money(allowance.usedCents)} of ${money(allowance.allowanceCents)}. Remaining: ${money(allowance.remainingCents)}. ` : " The plan covers up to $500 of labor this month."}
            Renewing adds another 30 days after the current end date.
          </div>
        ) : (
          <div className="notice">You are not on the plan yet. Bookings still include labor until you subscribe.</div>
        )}
      </div>

      <form className="card stack" style={{ marginTop: 12 }} onSubmit={subscribe}>
        <h2>{subscription ? "Renew for another month" : "Subscribe"}</h2>
        <div className="chips">
          <button type="button" className={`chip ${method === "card" ? "on" : ""}`} onClick={() => setMethod("card")}>Card</button>
          <button type="button" className={`chip ${method === "zelle" ? "on" : ""}`} onClick={() => setMethod("zelle")}>Zelle</button>
          <button type="button" className={`chip ${method === "cashapp" ? "on" : ""}`} onClick={() => setMethod("cashapp")}>Cash App</button>
        </div>
        {method === "card" ? (
          <>
            <div className="notice">Demo card checkout. No real card is charged in this preview.</div>
            <label>Card number
              <input value={cardNumber} onChange={(e) => setCardNumber(e.target.value)} inputMode="numeric" autoComplete="cc-number" />
            </label>
          </>
        ) : null}
        {method === "zelle" ? (
          <>
            <div className="notice">Send {money(priceCents)} with Zelle to <strong>{zelleRecipient}</strong>. This preview records the membership payment.</div>
            <label>Zelle email or phone you paid from
              <input value={payerHandle} onChange={(e) => setPayerHandle(e.target.value)} required />
            </label>
          </>
        ) : null}
        {method === "cashapp" ? (
          <>
            <div className="notice">Send {money(priceCents)} with Cash App to <strong>{cashAppCashtag}</strong>. This preview records the membership payment.</div>
            <label>Your Cash App $cashtag
              <input value={payerHandle} onChange={(e) => setPayerHandle(e.target.value)} placeholder="$YourName" required />
            </label>
          </>
        ) : null}
        {error ? <div className="error">{error}</div> : null}
        <button className="btn primary block" disabled={busy}>
          {busy ? "Saving…" : subscription ? `Renew for ${money(priceCents)}` : `Subscribe for ${money(priceCents)}`}
        </button>
      </form>

      <AppNav items={[{ href: "/customer", label: "Home" }, { href: "/customer/book", label: "Book" }, { href: "/customer/membership", label: "Plan" }]} />
    </main>
  );
}
