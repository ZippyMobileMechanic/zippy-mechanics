"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AppNav } from "@/components/AppNav";
import { Brand } from "@/components/Brand";
import { DemoBanner } from "@/components/DemoBanner";
import { JobCard, type JobSummary } from "@/components/JobCard";
import { api, money } from "@/lib/client";

export default function MechanicHome() {
  const router = useRouter();
  const [status, setStatus] = useState("");
  const [email, setEmail] = useState("");
  const [jobs, setJobs] = useState<JobSummary[]>([]);
  const [earnings, setEarnings] = useState({ payoutCents: 0, pendingCents: 0, completedJobs: 0, platformFeesCents: 0 });
  const [error, setError] = useState("");

  useEffect(() => {
    let stop = false;
    async function load() {
      try {
        const me = await api<{ user: { email: string; role: string } | null; mechanicStatus: string | null }>("/api/me");
        if (!me.user || me.user.role !== "mechanic") {
          router.replace("/login");
          return;
        }
        if (me.mechanicStatus === "draft" || me.mechanicStatus === "rejected") {
          router.replace("/mechanic/onboarding");
          return;
        }
        const [jobData, earn] = await Promise.all([
          api<{ jobs: JobSummary[] }>("/api/jobs"),
          api<typeof earnings>("/api/mechanic/earnings"),
        ]);
        if (!stop) {
          setStatus(me.mechanicStatus ?? "");
          setEmail(me.user.email);
          setJobs(jobData.jobs);
          setEarnings(earn);
        }
      } catch (err) {
        if (!stop) setError(err instanceof Error ? err.message : "Could not load the dashboard.");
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

  const incoming = jobs.filter((job) => job.status === "requested");
  const active = jobs.filter((job) => ["accepted", "en_route", "in_progress"].includes(job.status));

  return (
    <main className="shell">
      <header className="topbar">
        <Brand href="/mechanic" />
        <button className="btn ghost" onClick={() => void logout()}>Log out</button>
      </header>
      <h1>Mechanic desk</h1>
      <DemoBanner email={email} />
      <p className="muted">Independent contractor dashboard for nearby Zippy jobs.</p>
      {status === "pending" ? (
        <div className="notice">Your application is waiting for Michael to approve it. You will see jobs after approval.</div>
      ) : null}
      {error ? <div className="error">{error}</div> : null}
      <div className="card stack" style={{ marginTop: 12 }}>
        <div className="spread"><span>Paid out</span><strong>{money(earnings.payoutCents)}</strong></div>
        <div className="spread"><span>In progress</span><span>{money(earnings.pendingCents)}</span></div>
        <div className="spread"><span>Completed jobs</span><span>{earnings.completedJobs}</span></div>
        <div className="muted">Platform fees on completed jobs: {money(earnings.platformFeesCents)}. Payouts are mock figures.</div>
      </div>
      <section className="stack" style={{ marginTop: 18 }}>
        <h2>Incoming requests</h2>
        {incoming.length === 0 ? <div className="card muted">No new requests right now.</div> : null}
        {incoming.map((job) => <JobCard key={job.id} job={job} href={`/mechanic/jobs/${job.id}`} />)}
      </section>
      <section className="stack" style={{ marginTop: 18 }}>
        <h2>Active jobs</h2>
        {active.length === 0 ? <div className="card muted">Nothing on the road yet.</div> : null}
        {active.map((job) => <JobCard key={job.id} job={job} href={`/mechanic/jobs/${job.id}`} />)}
      </section>
      <p style={{ marginTop: 16 }}><Link href="/mechanic/onboarding">Update profile</Link></p>
      <Link className="btn secondary block" href="/account">Account and deletion</Link>
      <AppNav items={[{ href: "/mechanic", label: "Jobs" }, { href: "/mechanic/onboarding", label: "Profile" }]} />
    </main>
  );
}
