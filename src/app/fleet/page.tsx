"use client";

import { awaitingInPersonQuote, canPayInPersonQuote } from "@/lib/in-person-quotes";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { AppNav } from "@/components/AppNav";
import { EmptyState } from "@/components/EmptyState";
import { Brand } from "@/components/Brand";
import { JobCard, type JobSummary } from "@/components/JobCard";
import { STATUS_LABEL } from "@/lib/catalog";
import { api, money, when } from "@/lib/client";

type Vehicle = {
  id: string;
  vehicle_year: number;
  vehicle_make: string;
  vehicle_model: string;
  unit_number: string;
  plate: string;
  mileage: number;
};

type FleetJob = JobSummary & {
  payment_status?: string;
  fleet_vehicle_id?: string | null;
  fleet_batch_id?: string | null;
  stock_number?: string;
};

type Profile = { company_name: string; fleet_size: number; city: string };

const EMPTY = { year: "", make: "", model: "", unitNumber: "", plate: "", mileage: "" };
const NAV = [{ href: "/fleet", label: "Fleet" }, { href: "/fleet/request", label: "Request" }];

export default function FleetHome() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [jobs, setJobs] = useState<FleetJob[]>([]);
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const me = await api<{ user: { email: string; role: string } | null }>("/api/me");
    if (!me.user || me.user.role !== "fleet") {
      router.replace("/login");
      return;
    }
    const [p, v, j] = await Promise.all([
      api<{ profile: Profile | null }>("/api/fleet/profile"),
      api<{ vehicles: Vehicle[] }>("/api/fleet/vehicles"),
      api<{ jobs: FleetJob[] }>("/api/jobs"),
    ]);
    setProfile(p.profile);
    setVehicles(v.vehicles);
    setJobs(j.jobs);
  }

  useEffect(() => {
    void load().catch((err) => setError(err instanceof Error ? err.message : "Could not load the fleet."));
    const timer = setInterval(() => void load().catch(() => undefined), 5000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  async function saveVehicle(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const body = JSON.stringify({ ...form, year: Number(form.year), mileage: form.mileage === "" ? 0 : Number(form.mileage) });
      if (editing) await api("/api/fleet/vehicles/" + editing, { method: "PATCH", body });
      else await api("/api/fleet/vehicles", { method: "POST", body });
      setForm(EMPTY);
      setEditing(null);
      setShowForm(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the vehicle.");
    } finally {
      setBusy(false);
    }
  }

  async function removeVehicle(id: string) {
    if (!window.confirm("Remove this vehicle from the fleet? Its service history stays on past jobs.")) return;
    setError("");
    try {
      await api("/api/fleet/vehicles/" + id, { method: "DELETE" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove the vehicle.");
    }
  }

  async function logout() {
    await api("/api/auth/logout", { method: "POST" });
    router.push("/");
  }

  const active = jobs.filter((job) => !["completed", "declined", "cancelled"].includes(job.status));
  const past = jobs.filter((job) => ["completed", "declined", "cancelled"].includes(job.status));
  const unpaidBatches = [...new Set(active.filter((job) => job.payment_status === "unpaid" && job.fleet_batch_id && (!job.is_in_person_quote || canPayInPersonQuote(job))).map((job) => job.fleet_batch_id as string))];
  const jobHref = (job: FleetJob) =>
    job.payment_status === "unpaid" && job.fleet_batch_id && !job.is_in_person_quote ? "/fleet/pay/" + job.fleet_batch_id : "/fleet/jobs/" + job.id;

  return (
    <main className="shell">
      <header className="topbar">
        <Brand href="/fleet" />
        <button className="btn ghost" onClick={() => void logout()}>Log out</button>
      </header>
      <h1>{profile?.company_name ?? "Fleet"}</h1>
      <p className="muted">
        Fleet desk{profile?.city ? " · " + profile.city : ""}{profile ? " · " + vehicles.length + " vehicle" + (vehicles.length === 1 ? "" : "s") + " on file" : ""}
      </p>
      <Link className="btn primary block" href="/fleet/request">Request service for vehicles</Link>
      {unpaidBatches.map((batch) => (
        <Link key={batch} className="btn secondary block" style={{ marginTop: 8 }} href={"/fleet/pay/" + batch}>Finish payment for a fleet request</Link>
      ))}
      {error ? <div className="error" style={{ marginTop: 12 }}>{error}</div> : null}

      <section className="stack" style={{ marginTop: 18 }}>
        <div className="spread">
          <h2>Vehicles</h2>
          <button className="btn secondary" onClick={() => { setShowForm(!showForm); setEditing(null); setForm(EMPTY); }}>
            {showForm && !editing ? "Close" : "Add vehicle"}
          </button>
        </div>
        {showForm ? (
          <form className="card stack" onSubmit={saveVehicle}>
            <strong>{editing ? "Edit vehicle" : "Add a vehicle"}</strong>
            <div className="row">
              <label style={{ flex: 1 }}>Year<input value={form.year} onChange={(e) => setForm({ ...form, year: e.target.value })} inputMode="numeric" required /></label>
              <label style={{ flex: 1 }}>Make<input value={form.make} onChange={(e) => setForm({ ...form, make: e.target.value })} required /></label>
            </div>
            <label>Model<input value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} required /></label>
            <div className="row">
              <label style={{ flex: 1 }}>Unit number<input value={form.unitNumber} onChange={(e) => setForm({ ...form, unitNumber: e.target.value })} /></label>
              <label style={{ flex: 1 }}>Plate<input value={form.plate} onChange={(e) => setForm({ ...form, plate: e.target.value })} /></label>
            </div>
            <label>Mileage<input value={form.mileage} onChange={(e) => setForm({ ...form, mileage: e.target.value })} inputMode="numeric" /></label>
            <button className="btn primary block" disabled={busy}>{busy ? "Saving…" : editing ? "Save changes" : "Add vehicle"}</button>
          </form>
        ) : null}
        {vehicles.length === 0 ? <EmptyState>No vehicles yet. Add your first vehicle to request service.</EmptyState> : null}
        {vehicles.map((vehicle) => {
          const history = jobs.filter((job) => job.fleet_vehicle_id === vehicle.id);
          const open = history.find((job) => !["completed", "declined", "cancelled"].includes(job.status));
          const lastDone = history.find((job) => job.status === "completed");
          return (
            <details className="card" key={vehicle.id}>
              <summary>
                <strong>{vehicle.unit_number ? "Unit " + vehicle.unit_number + " · " : ""}{vehicle.vehicle_year} {vehicle.vehicle_make} {vehicle.vehicle_model}</strong>
                <div className="muted">
                  {vehicle.plate ? "Plate " + vehicle.plate + " · " : ""}{vehicle.mileage.toLocaleString("en-US")} mi
                  {" · "}{open ? STATUS_LABEL[open.status] ?? open.status : lastDone ? "Last serviced " + when(lastDone.scheduled_at) : "No service yet"}
                </div>
              </summary>
              <div className="stack" style={{ marginTop: 10 }}>
                <div className="row" style={{ flexWrap: "wrap" }}>
                  <button className="btn secondary" onClick={() => {
                    setEditing(vehicle.id);
                    setShowForm(true);
                    setForm({
                      year: String(vehicle.vehicle_year),
                      make: vehicle.vehicle_make,
                      model: vehicle.vehicle_model,
                      unitNumber: vehicle.unit_number,
                      plate: vehicle.plate,
                      mileage: String(vehicle.mileage),
                    });
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}>Edit</button>
                  <Link className="btn secondary" href={"/fleet/request?vehicle=" + vehicle.id}>Request service</Link>
                  <button className="btn danger" onClick={() => void removeVehicle(vehicle.id)}>Remove</button>
                </div>
                <strong>Service history</strong>
                {history.length === 0 ? <div className="muted">No service history yet.</div> : null}
                {history.map((job) => (
                  <Link key={job.id} href={jobHref(job)} className="spread">
                    <span>{when(job.scheduled_at)} · {job.service_type.replaceAll("_", " ")}</span>
                    <span className="pill">{STATUS_LABEL[job.status] ?? job.status}</span>
                    <span>{awaitingInPersonQuote(job) ? "Quote in person" : money(job.quote_total_cents)}</span>
                  </Link>
                ))}
              </div>
            </details>
          );
        })}
      </section>

      <section className="stack" style={{ marginTop: 18 }}>
        <h2>Open requests</h2>
        {active.length === 0 ? <EmptyState>No open fleet requests.</EmptyState> : null}
        {active.map((job) => <JobCard key={job.id} job={job} href={jobHref(job)} />)}
      </section>
      <section className="stack" style={{ marginTop: 18 }}>
        <h2>Past requests</h2>
        {past.length === 0 ? <EmptyState>Completed fleet work will show up here.</EmptyState> : null}
        {past.map((job) => <JobCard key={job.id} job={job} href={"/fleet/jobs/" + job.id} />)}
      </section>
      <Link className="btn secondary block" href="/account" style={{ marginTop: 12 }}>Account and deletion</Link>
      <AppNav items={NAV} />
    </main>
  );
}
