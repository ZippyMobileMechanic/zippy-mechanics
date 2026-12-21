"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AppNav } from "@/components/AppNav";
import { EmptyState } from "@/components/EmptyState";
import { Brand } from "@/components/Brand";
import { DemoBanner } from "@/components/DemoBanner";
import { STATUS_LABEL } from "@/lib/catalog";
import { api, money, when } from "@/lib/client";

type Inspection = {
  id: string;
  status: string;
  payment_status: string;
  claim_number: string;
  vehicle_year: number;
  vehicle_make: string;
  vehicle_model: string;
  location_label: string;
  due_date: string | null;
  mechanic_name: string | null;
  quote_total_cents: number;
  inspection_submitted_at: string | null;
  scheduled_at: string;
};

const NAV = [{ href: "/insurer", label: "Claims" }, { href: "/insurer/request", label: "New request" }];

export default function InsurerHome() {
  const router = useRouter();
  const [company, setCompany] = useState("");
  const [email, setEmail] = useState("");
  const [price, setPrice] = useState(14900);
  const [jobs, setJobs] = useState<Inspection[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let stop = false;
    async function load() {
      try {
        const me = await api<{ user: { email: string; role: string } | null }>("/api/me");
        if (!me.user || me.user.role !== "insurer") {
          router.replace("/login");
          return;
        }
        const [profile, data] = await Promise.all([
          api<{ profile: { company_name: string } | null; quote: { totalCents: number } }>("/api/insurer/requests"),
          api<{ jobs: Inspection[] }>("/api/jobs"),
        ]);
        if (!stop) {
          setEmail(me.user.email);
          setCompany(profile.profile?.company_name ?? "Insurance company");
          setPrice(profile.quote.totalCents);
          setJobs(data.jobs.filter((job) => job.claim_number !== undefined));
        }
      } catch (err) {
        if (!stop) setError(err instanceof Error ? err.message : "Could not load inspections.");
      }
    }
    void load();
    const timer = setInterval(() => void load(), 5000);
    return () => {
      stop = true;
      clearInterval(timer);
    };
  }, [router]);

  async function logout() {
    await api("/api/auth/logout", { method: "POST" });
    router.push("/");
  }

  const open = jobs.filter((job) => !["completed", "declined", "cancelled"].includes(job.status));
  const done = jobs.filter((job) => ["completed", "declined", "cancelled"].includes(job.status));

  const card = (job: Inspection) => {
    const unpaid = job.payment_status === "unpaid" || job.payment_status === "stripe_requires_payment";
    return (
      <Link className="card stack" key={job.id} href={unpaid && job.status === "requested" ? "/pay/" + job.id : "/insurer/jobs/" + job.id}>
        <div className="spread">
          <strong>Claim {job.claim_number}</strong>
          <span className="pill">{STATUS_LABEL[job.status] ?? job.status}</span>
        </div>
        <div className="muted">{job.vehicle_year} {job.vehicle_make} {job.vehicle_model} · {job.location_label}</div>
        <div className="muted">
          Due {job.due_date ? String(job.due_date).slice(0, 10) : when(job.scheduled_at)} · {job.mechanic_name ?? (unpaid ? "Payment needed" : "Waiting for a nearby mechanic")}
        </div>
        <div className="spread">
          <span>{money(job.quote_total_cents)}</span>
          {job.status === "completed" ? <strong>Photo report ready</strong> : unpaid ? <span className="muted">Pay to send to mechanics</span> : null}
        </div>
      </Link>
    );
  };

  return (
    <main className="shell">
      <header className="topbar">
        <Brand href="/insurer" />
        <button className="btn ghost" onClick={() => void logout()}>Log out</button>
      </header>
      <h1>{company || "Insurance"}</h1>
      <DemoBanner email={email} />
      <p className="muted">Claim photo inspections · flat {money(price)} per inspection.</p>
      <Link className="btn primary block" href="/insurer/request">New photo inspection request</Link>
      <Link className="btn secondary block" href="/account" style={{ marginTop: 12 }}>Account and deletion</Link>
      {error ? <div className="error" style={{ marginTop: 12 }}>{error}</div> : null}
      <section className="stack" style={{ marginTop: 18 }}>
        <h2>Open requests</h2>
        {open.length === 0 ? <EmptyState>No open inspection requests.</EmptyState> : null}
        {open.map(card)}
      </section>
      <section className="stack" style={{ marginTop: 18 }}>
        <h2>Completed reports</h2>
        {done.length === 0 ? <EmptyState>Submitted photo reports will show up here.</EmptyState> : null}
        {done.map(card)}
      </section>
      <AppNav items={NAV} />
    </main>
  );
}
