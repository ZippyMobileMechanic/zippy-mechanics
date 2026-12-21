"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Brand } from "@/components/Brand";
import { STATUS_LABEL } from "@/lib/catalog";
import { api, money, when } from "@/lib/client";

type Mechanic = {
  user_id: string;
  display_name: string;
  city: string;
  status: string;
  background_check_status: string;
  w9_status: string;
  email: string;
  rating_avg: string | number;
};

type Job = {
  id: string;
  status: string;
  customer_name: string;
  mechanic_name: string | null;
  location_label: string;
  scheduled_at: string;
  quote_total_cents: number;
  platform_fee_cents: number;
  payment_status: string;
  requester_kind: string;
  stock_number: string;
  dealership_name: string;
};

export default function AdminPage() {
  const router = useRouter();
  const [mechanics, setMechanics] = useState<Mechanic[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [error, setError] = useState("");

  async function load() {
    const me = await api<{ user: { role: string } | null }>("/api/me");
    if (!me.user || me.user.role !== "admin") {
      router.replace("/login");
      return;
    }
    const data = await api<{ mechanics: Mechanic[]; jobs: Job[] }>("/api/admin/overview");
    setMechanics(data.mechanics);
    setJobs(data.jobs);
  }

  useEffect(() => {
    void load().catch((err) => setError(err instanceof Error ? err.message : "Could not load admin."));
  }, []);

  async function decide(id: string, action: "approve" | "reject" | "screen_clear" | "screen_review") {
    setError("");
    try {
      await api(`/api/admin/mechanics/${id}`, { method: "POST", body: JSON.stringify({ action }) });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the mechanic.");
    }
  }

  async function logout() {
    await api("/api/auth/logout", { method: "POST" });
    router.push("/");
  }

  const pending = mechanics.filter((mechanic) => mechanic.status === "pending");

  return (
    <main className="shell wide">
      <header className="topbar">
        <Brand href="/admin" />
        <button className="btn ghost" onClick={() => void logout()}>Log out</button>
      </header>
      <h1>Owner desk</h1>
      <p className="muted">Michael’s admin view for Zippy Mechanics. Approve contractors and watch jobs.</p>
      {error ? <div className="error">{error}</div> : null}

      <section className="stack" style={{ marginTop: 16 }}>
        <h2>Pending applications</h2>
        {pending.length === 0 ? <div className="card muted">No applications waiting.</div> : null}
        {pending.map((mechanic) => (
          <div className="card stack" key={mechanic.user_id}>
            <div className="spread">
              <strong>{mechanic.display_name}</strong>
              <span className="pill">{mechanic.city}</span>
            </div>
            <div className="muted">{mechanic.email}</div>
            <div className="muted">W-9: {mechanic.w9_status} · Background: {mechanic.background_check_status}</div>
            <div className="row" style={{ flexWrap: "wrap" }}>
              {mechanic.background_check_status !== "clear" ? (
                <button className="btn secondary" onClick={() => void decide(mechanic.user_id, "screen_clear")}>Mark screening clear</button>
              ) : null}
              <button className="btn mint" onClick={() => void decide(mechanic.user_id, "approve")}>Approve</button>
              <button className="btn danger" onClick={() => void decide(mechanic.user_id, "reject")}>Reject</button>
            </div>
          </div>
        ))}
      </section>

      <section className="stack" style={{ marginTop: 18 }}>
        <h2>Mechanics</h2>
        {mechanics.filter((mechanic) => mechanic.status !== "draft").map((mechanic) => (
          <div className="card spread" key={mechanic.user_id}>
            <div>
              <strong>{mechanic.display_name}</strong>
              <div className="muted">{mechanic.city || "No home base yet"} · {mechanic.status}</div>
            </div>
            <span className="stars">{Number(mechanic.rating_avg).toFixed(1)}</span>
          </div>
        ))}
      </section>

      <section className="stack" style={{ marginTop: 18 }}>
        <h2>Jobs</h2>
        {jobs.map((job) => (
          <div className="card stack" key={job.id}>
            <div className="spread">
              <strong>{job.requester_kind === "dealership" ? job.dealership_name || job.customer_name : job.customer_name}</strong>
              <span className="pill">{STATUS_LABEL[job.status] ?? job.status}</span>
            </div>
            <div className="muted">
              {job.requester_kind === "dealership" ? `Dealership · Stock ${job.stock_number} · ` : ""}
              {job.mechanic_name ?? "Unassigned"} · {job.location_label} · {when(job.scheduled_at)}
            </div>
            <div className="muted">Payment: {job.payment_status.replaceAll("_", " ")}</div>
            <div className="spread">
              <span>{money(job.quote_total_cents)}</span>
              <span className="muted">Fee {money(job.platform_fee_cents)}</span>
            </div>
          </div>
        ))}
      </section>
    </main>
  );
}
