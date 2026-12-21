"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AppNav } from "@/components/AppNav";
import { EmptyState } from "@/components/EmptyState";
import { Brand } from "@/components/Brand";
import { DemoBanner } from "@/components/DemoBanner";
import { JobCard, type JobSummary } from "@/components/JobCard";
import { api } from "@/lib/client";

export default function DealershipHome() {
  const router = useRouter();
  const [dealership, setDealership] = useState("");
  const [email, setEmail] = useState("");
  const [city, setCity] = useState("");
  const [jobs, setJobs] = useState<(JobSummary & { payment_status?: string; stock_number?: string })[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let stop = false;
    async function load() {
      try {
        const me = await api<{ user: { email: string; role: string } | null }>("/api/me");
        if (!me.user || me.user.role !== "dealership") {
          router.replace("/login");
          return;
        }
        const [profile, data] = await Promise.all([
          api<{ profile: { dealership_name: string; city: string } | null }>("/api/dealership/profile"),
          api<{ jobs: (JobSummary & { payment_status?: string; stock_number?: string })[] }>("/api/jobs"),
        ]);
        if (!stop) {
          setDealership(profile.profile?.dealership_name ?? "Dealership");
          setEmail(me.user.email);
          setCity(profile.profile?.city ?? "");
          setJobs(data.jobs);
        }
      } catch (err) {
        if (!stop) setError(err instanceof Error ? err.message : "Could not load dealership jobs.");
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
        <Brand href="/dealership" />
        <button className="btn ghost" onClick={() => void logout()}>Log out</button>
      </header>
      <h1>{dealership || "Dealership"}</h1>
      <DemoBanner email={email} />
      <p className="muted">{city ? `${city} lot` : "Request a mobile mechanic for a vehicle on the lot."}</p>
      <Link className="btn primary block" href="/dealership/request">Request a mechanic</Link>
      <Link className="btn secondary block" href="/account" style={{ marginTop: 12 }}>Account and deletion</Link>
      {error ? <div className="error" style={{ marginTop: 12 }}>{error}</div> : null}
      <section className="stack" style={{ marginTop: 18 }}>
        <h2>Open requests</h2>
        {active.length === 0 ? <EmptyState>No open lot requests.</EmptyState> : null}
        {active.map((job) => (
          <JobCard
            key={job.id}
            job={job}
            href={job.payment_status === "unpaid" || job.payment_status === "stripe_requires_payment" ? `/pay/${job.id}` : `/dealership/jobs/${job.id}`}
          />
        ))}
      </section>
      <section className="stack" style={{ marginTop: 18 }}>
        <h2>Past requests</h2>
        {past.length === 0 ? <EmptyState>Completed lot work will show up here.</EmptyState> : null}
        {past.map((job) => <JobCard key={job.id} job={job} href={`/dealership/jobs/${job.id}`} />)}
      </section>
      <AppNav items={[{ href: "/dealership", label: "Lot" }, { href: "/dealership/request", label: "Request" }]} />
    </main>
  );
}
