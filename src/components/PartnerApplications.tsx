"use client";

import { useCallback, useEffect, useState } from "react";
import { EmptyState } from "@/components/EmptyState";
import { api, when } from "@/lib/client";

type App = {
  id: string;
  name: string;
  phone: string;
  email: string;
  service_area: string;
  years_experience?: number;
  tools?: string;
  makes?: string;
  equipment?: string;
  max_weight?: string;
  insured?: boolean | null;
  notes: string;
  status: string;
  mechanic_user_id: string | null;
  created_at: string;
};

const EQUIPMENT: Record<string, string> = { flatbed: "Flatbed tow truck", wheel_lift: "Wheel-lift / wrecker", car_hauler: "Car hauler trailer", other: "Other" };

export function PartnerApplications() {
  const [key, setKey] = useState<App[] | null>(null);
  const [tow, setTow] = useState<App[] | null>(null);
  const [error, setError] = useState("");
  const [links, setLinks] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    try {
      const data = await api<{ key: App[]; tow: App[] }>("/api/admin/partner-applications");
      setKey(data.key);
      setTow(data.tow);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function act(kind: "key" | "tow", id: string, action: "approve" | "reject" | "setup_link") {
    setError("");
    try {
      const res = await api<{ setupPath?: string }>("/api/admin/partner-applications", { method: "POST", body: JSON.stringify({ kind, id, action }) });
      if (res.setupPath) setLinks((l) => ({ ...l, [id]: window.location.origin + res.setupPath }));
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  function list(kind: "key" | "tow", apps: App[] | null, roleLabel: string) {
    return (
      <>
        {apps !== null && apps.length === 0 ? <EmptyState>No {roleLabel.toLowerCase()} applications yet.</EmptyState> : null}
        {(apps ?? []).map((a) => (
          <div className="card stack" key={a.id} data-application-email={a.email}>
            <div className="spread">
              <strong>{a.name}</strong>
              <span className="pill">{a.status}</span>
            </div>
            <div><span className="pill ink">{roleLabel}</span></div>
            <div className="muted">{a.email} · {a.phone} · Area: {a.service_area || "—"} · {when(a.created_at)}</div>
            {kind === "key" ? (
              <div className="muted">{a.years_experience} years · Tools: {a.tools || "—"} · Makes: {a.makes || "—"}</div>
            ) : (
              <div className="muted">Equipment: {EQUIPMENT[a.equipment ?? ""] ?? a.equipment} · Max vehicle: {a.max_weight || "—"} · Insurance: {a.insured === true ? "yes" : a.insured === false ? "no" : "—"}</div>
            )}
            {a.notes ? <div className="muted">Notes: {a.notes}</div> : null}
            <div className="muted">1099 independent contractor: agreed · No ASE test required for this role</div>
            <div className="row" style={{ flexWrap: "wrap" }}>
              {a.status !== "approved" ? <button className="btn mint" onClick={() => void act(kind, a.id, "approve")}>Approve</button> : null}
              {a.status === "approved" ? <button className="btn secondary" onClick={() => void act(kind, a.id, "setup_link")}>New setup link</button> : null}
              {a.status !== "rejected" ? <button className="btn danger" onClick={() => void act(kind, a.id, "reject")}>Reject</button> : null}
            </div>
            {links[a.id] ? (
              <div className="notice">Send this one-time setup link to {a.name} so they can set a password and sign in (valid 14 days):<br /><a href={links[a.id]}>{links[a.id]}</a></div>
            ) : null}
          </div>
        ))}
      </>
    );
  }

  return (
    <>
      {error ? <div className="error">{error}</div> : null}
      <section className="stack" style={{ marginTop: 18 }} id="key-programming-applications">
        <h2>Key programming tech applications</h2>
        {list("key", key, "Key programming tech")}
      </section>
      <section className="stack" style={{ marginTop: 18 }} id="tow-partner-applications">
        <h2>Tow / transport partner applications</h2>
        {list("tow", tow, "Tow / transport partner")}
      </section>
    </>
  );
}
