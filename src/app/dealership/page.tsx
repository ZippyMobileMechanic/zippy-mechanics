"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AppNav } from "@/components/AppNav";
import { EmptyState } from "@/components/EmptyState";
import { Brand } from "@/components/Brand";
import { DemoBanner } from "@/components/DemoBanner";
import { JobCard, type JobSummary } from "@/components/JobCard";
import { api, when } from "@/lib/client";
import { DealershipChoices } from "@/components/DealershipChoices";

type HireRequest = {
  id: string;
  dealership_name: string;
  schedule: string;
  start_date: string | null;
  mechanics_needed: number;
  skills: string;
  pay_range: string;
  hourly_wage?: number | null;
  hours_per_week?: number | null;
  service_fee_cents?: number | null;
  status: "new" | "contacted" | "matched" | "closed";
  created_at: string;
};

const HIRE_STATUS: Record<HireRequest["status"], string> = { new: "New", contacted: "Contacted", matched: "Matched", closed: "Closed" };

export default function DealershipHome() {
  const router = useRouter();
  const [dealership, setDealership] = useState("");
  const [email, setEmail] = useState("");
  const [city, setCity] = useState("");
  const [jobs, setJobs] = useState<(JobSummary & { payment_status?: string; stock_number?: string })[]>([]);
  const [error, setError] = useState("");
  const [hires, setHires] = useState<HireRequest[]>([]);

  useEffect(() => {
    let stop = false;
    async function load() {
      try {
        const me = await api<{ user: { email: string; role: string } | null }>("/api/me");
        if (!me.user || me.user.role !== "dealership") {
          router.replace("/login");
          return;
        }
        const [profile, data, hireData] = await Promise.all([
          api<{ profile: { dealership_name: string; city: string } | null }>("/api/dealership/profile"),
          api<{ jobs: (JobSummary & { payment_status?: string; stock_number?: string })[] }>("/api/jobs"),
          api<{ requests: HireRequest[] }>("/api/dealership/hire").catch(() => ({ requests: [] as HireRequest[] })),
        ]);
        if (!stop) {
          setDealership(profile.profile?.dealership_name ?? "Dealership");
          setEmail(me.user.email);
          setCity(profile.profile?.city ?? "");
          setJobs(data.jobs);
          setHires(hireData.requests);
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
      <section id="dealership-options" style={{ marginTop: 12 }}>
        <h2 style={{ marginBottom: 4 }}>What do you need?</h2>
        <DealershipChoices checkLogin={false} />
      </section>
      <Link className="btn secondary block" href="/account" style={{ marginTop: 12 }}>Account and deletion</Link>
      {error ? <div className="error" style={{ marginTop: 12 }}>{error}</div> : null}
      <section className="stack" style={{ marginTop: 18 }} id="hire-requests">
        <h2>Full-time hire requests</h2>
        {hires.length === 0 ? <EmptyState>No full-time hire requests yet.</EmptyState> : null}
        {hires.map((hire) => (
          <div className="card stack" key={hire.id}>
            <div className="spread">
              <strong>{hire.mechanics_needed} mechanic{hire.mechanics_needed === 1 ? "" : "s"} · {hire.dealership_name}</strong>
              <span className={"pill " + (hire.status === "matched" ? "mint" : "")}>{HIRE_STATUS[hire.status]}</span>
            </div>
            <div className="muted">Schedule: {hire.schedule}</div>
            {hire.start_date ? <div className="muted">Start date: {hire.start_date}</div> : null}
            {hire.skills ? <div className="muted">Skills: {hire.skills}</div> : null}
            <div className="muted">Zippy service fee: ${((hire.service_fee_cents ?? 100000) / 100).toLocaleString("en-US")}/month{hire.hourly_wage ? ` · Wage: $${Number(hire.hourly_wage).toFixed(2)}/hour per technician` : ""}{hire.hours_per_week ? ` · ${Number(hire.hours_per_week)} hrs/week` : ""}</div>
            {hire.pay_range && !hire.hourly_wage ? <div className="muted">Pay offered: {hire.pay_range}</div> : null}
            <div className="muted">Sent {when(hire.created_at)}. We&apos;ll match you with qualified technicians and follow up to confirm the details.</div>
          </div>
        ))}
      </section>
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
      <AppNav items={[{ href: "/dealership", label: "Lot" }, { href: "/dealership/request", label: "One-time" }, { href: "/dealership/hire", label: "Full-time" }]} />
    </main>
  );
}
