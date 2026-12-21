"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AppNav } from "@/components/AppNav";
import { EmptyState } from "@/components/EmptyState";
import { Brand } from "@/components/Brand";
import { DemoBanner } from "@/components/DemoBanner";
import { JobCard, type JobSummary } from "@/components/JobCard";
import { api, money, when } from "@/lib/client";

export default function CustomerHome() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [jobs, setJobs] = useState<JobSummary[]>([]);
  const [planEnds, setPlanEnds] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let stop = false;
    async function load() {
      try {
        const me = await api<{ user: { name: string; email: string; role: string } | null }>("/api/me");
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
      <Link className="btn primary block" href="/customer/book">Book a mechanic</Link>
      <Link className="btn secondary block" href="/account" style={{ marginTop: 12 }}>Account and deletion</Link>
      <Link className="card stack" href="/customer/membership" style={{ marginTop: 12 }}>
        <div className="spread">
          <strong>{planEnds ? "Membership active" : "Customer membership"}</strong>
          <span className="pill mint">{money(19900)}/mo</span>
        </div>
        <div className="muted">
          {planEnds
            ? `Labor is covered through ${when(planEnds)}. Travel and parts are still due on each visit.`
            : "Subscribe for $199 a month and labor is covered on any repair. Travel and parts stay on the visit quote."}
        </div>
      </Link>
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
