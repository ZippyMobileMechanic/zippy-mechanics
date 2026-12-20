"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AppNav } from "@/components/AppNav";
import { Brand } from "@/components/Brand";
import { JobCard, type JobSummary } from "@/components/JobCard";
import { api } from "@/lib/client";

export default function CustomerHome() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [jobs, setJobs] = useState<JobSummary[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let stop = false;
    async function load() {
      try {
        const me = await api<{ user: { name: string; role: string } | null }>("/api/me");
        if (!me.user || me.user.role !== "customer") {
          router.replace("/login");
          return;
        }
        const data = await api<{ jobs: JobSummary[] }>("/api/jobs");
        if (!stop) {
          setName(me.user.name);
          setJobs(data.jobs);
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
      <p className="muted">Book a mobile mechanic anywhere around Lake County.</p>
      <Link className="btn primary block" href="/customer/book">Book a mechanic</Link>
      {error ? <div className="error" style={{ marginTop: 12 }}>{error}</div> : null}
      <section className="stack" style={{ marginTop: 18 }}>
        <h2>Active visits</h2>
        {active.length === 0 ? <div className="card muted">No active visits yet.</div> : null}
        {active.map((job) => <JobCard key={job.id} job={job} href={`/customer/jobs/${job.id}`} />)}
      </section>
      <section className="stack" style={{ marginTop: 18 }}>
        <h2>Past visits</h2>
        {past.length === 0 ? <div className="card muted">Completed jobs will show up here.</div> : null}
        {past.map((job) => <JobCard key={job.id} job={job} href={`/customer/jobs/${job.id}`} />)}
      </section>
      <AppNav items={[{ href: "/customer", label: "Home" }, { href: "/customer/book", label: "Book" }]} />
    </main>
  );
}
