"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AppNav } from "@/components/AppNav";
import { EmptyState } from "@/components/EmptyState";
import { Brand } from "@/components/Brand";
import { PlanChoices } from "@/components/PlanChoices";
import { ZippyRewards } from "@/components/ZippyRewards";
import { DemoBanner } from "@/components/DemoBanner";
import { JobCard, type JobSummary } from "@/components/JobCard";
import { api, money, when } from "@/lib/client";

export default function CustomerHome() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [jobs, setJobs] = useState<JobSummary[]>([]);
  const [planEnds, setPlanEnds] = useState<string | null>(null);
  const [joinedForFuture, setJoinedForFuture] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let stop = false;
    async function load() {
      try {
        const me = await api<{ user: { name: string; email: string; role: string; joined_for_future?: boolean } | null }>("/api/me");
        if (!me.user || me.user.role !== "customer") {
          router.replace("/login");
          return;
        }
        const [data, plan] = await Promise.all([
          api<{ jobs: JobSummary[] }>("/api/jobs"),
          api<{ subscription: { ends_at: string } | null }>("/api/subscription"),
        ]);
        if (!stop) {
          setName(me.user.name);
          setEmail(me.user.email);
          setJobs(data.jobs);
          setPlanEnds(plan.subscription?.ends_at ?? null);
          setJoinedForFuture(Boolean(me.user.joined_for_future));
        }
      } catch (err) {
        if (!stop) setError(err instanceof Error ? err.message : "Could not load jobs.");
      }
    }
    void load();
    const timer = setInterval(() => void load(), 4000);
    return () => {
      stop = true;
      clearInterval(timer);
    };
  }, [router]);

  async function logout() {
    await api("/api/auth/logout", { method: "POST" });
    router.push("/");
  }

  const active = jobs.filter((job) => !["completed", "declined", "cancelled"].includes(job.status));
  const past = jobs.filter((job) => ["completed", "declined", "cancelled"].includes(job.status));

  return (
    <main className="shell">
      <header className="topbar">
        <Brand href="/customer" />
        <button className="btn ghost" onClick={() => void logout()}>Log out</button>
      </header>
      <h1>Hi {name.split(" ")[0] || "there"}</h1>
      <DemoBanner email={email} />
      <p className="muted">Book a mobile mechanic anywhere in Illinois.</p>
      {joinedForFuture ? (
        <div className="card stack" id="future-welcome" style={{ marginTop: 12, border: "1px solid var(--gold, #d4af37)" }}>
          <strong>Welcome to Zippy Mechanics! Your free account is ready.</strong>
          <p className="muted" style={{ margin: 0 }}>Thanks for joining for free. No booking or payment is needed now. Whenever you need a mechanic, book a visit right here.</p>
          <Link className="btn primary block" href="/customer/book">Book a mechanic when you&apos;re ready</Link>
        </div>
      ) : null}
      <Link className="btn secondary block" href="/account" style={{ marginTop: 12 }}>Account and deletion</Link>
      <section id="plans" style={{ marginTop: 16 }}>
        <h2 style={{ marginBottom: 4 }}>{joinedForFuture ? "Plans (optional)" : "Your plan"}</h2>
        {joinedForFuture && !planEnds ? <p className="muted" style={{ marginTop: 0 }}>You&apos;re on the free account. Pick a plan only when you book, if you want to.</p> : null}
        {planEnds ? <p className="muted" style={{ marginTop: 0 }}>Monthly Plan active through {when(planEnds)}. It covers up to $500 of labor per month; you pay any labor above $500 that month. Travel and parts are extra on each visit.</p> : null}
        <PlanChoices
          monthlyHref="/customer/membership"
          payPerRepairHref="/customer/book"
          monthlyActive={Boolean(planEnds)}
        />
      </section>
      <ZippyRewards />
      {error ? <div className="error" style={{ marginTop: 12 }}>{error}</div> : null}
      <section className="stack" style={{ marginTop: 18 }}>
        <h2>Active visits</h2>
        {active.length === 0 ? <EmptyState>No active visits yet.</EmptyState> : null}
        {active.map((job) => (
          <JobCard
            key={job.id}
            job={job}
            href={job.payment_status === "unpaid" || job.payment_status === "stripe_requires_payment" ? `/pay/${job.id}` : `/customer/jobs/${job.id}`}
          />
        ))}
      </section>
      <section className="stack" style={{ marginTop: 18 }}>
        <h2>Past visits</h2>
        {past.length === 0 ? <EmptyState>Completed jobs will show up here.</EmptyState> : null}
        {past.map((job) => <JobCard key={job.id} job={job} href={`/customer/jobs/${job.id}`} />)}
      </section>
      <AppNav items={[{ href: "/customer", label: "Home" }, { href: "/customer/book", label: "Book" }, { href: "/customer/membership", label: "Plan" }]} />
    </main>
  );
}
