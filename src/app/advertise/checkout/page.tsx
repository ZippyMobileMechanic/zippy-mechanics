import type { Metadata } from "next";
import Link from "next/link";
import { Brand } from "@/components/Brand";
import { isAdBilling, isAdPlan } from "@/lib/ad-plans";
import { AdCheckoutForm } from "./AdCheckoutForm";

export const metadata: Metadata = { title: "Advertising checkout", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdCheckoutPage({ searchParams }: { searchParams: Promise<{ plan?: string; billing?: string }> }) {
  const { plan, billing } = await searchParams;
  return (
    <main className="shell">
      <header className="topbar">
        <Brand />
        <Link className="btn ghost" href="/advertise">Back</Link>
      </header>
      <h1>Advertising checkout</h1>
      {isAdPlan(plan) ? (
        <AdCheckoutForm plan={plan} initialBilling={isAdBilling(billing) ? billing : "monthly"} />
      ) : (
        <div className="card stack">
          <p>Choose a plan to check out.</p>
          <Link className="btn primary" href="/advertise#ad-plans">See advertising plans</Link>
        </div>
      )}
    </main>
  );
}
