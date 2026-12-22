"use client";

import { useCallback, useEffect, useState } from "react";
import { api, when } from "@/lib/client";

type StaffRole = "account_manager" | "sales_manager" | "admin";

type Staff = {
  user_id: string;
  name: string;
  phone: string;
  staff_role: StaffRole;
  status: "invited" | "active" | "deactivated";
  has_setup_link: boolean;
  setup_expires_at: string | null;
  created_at: string;
};

const ROLE_LABEL: Record<StaffRole, string> = { account_manager: "Account Manager", sales_manager: "Sales Manager", admin: "Admin" };
const ROLES: StaffRole[] = ["account_manager", "sales_manager", "admin"];
const STATUS_LABEL: Record<Staff["status"], string> = { invited: "Waiting for setup", active: "Active", deactivated: "Deactivated" };

export function formatPhone(digits: string): string {
  const d = digits.replace(/\D/g, "");
  return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : digits;
}

function setupUrl(token: string): string {
  return `${window.location.origin}/staff/setup?token=${token}`;
}

/** Owner-only staff management: add by phone number, change roles, deactivate, remove, share setup links. */
export function OwnerStaff() {
  const [staff, setStaff] = useState<Staff[]>([]);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<StaffRole>("account_manager");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [links, setLinks] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState("");
  const [editing, setEditing] = useState<string>("");
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editRole, setEditRole] = useState<StaffRole>("account_manager");

  const load = useCallback(async () => {
    const data = await api<{ staff: Staff[] }>("/api/admin/staff");
    setStaff(data.staff);
  }, []);

  useEffect(() => {
    void load().catch((err) => setError(err instanceof Error ? err.message : "Could not load staff."));
  }, [load]);

  async function run(key: string, fn: () => Promise<void>) {
    setError("");
    setBusy(key);
    try {
      await fn();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy("");
    }
  }

  async function add() {
    await run("add", async () => {
      const res = await api<{ staff: Staff; setupToken: string }>("/api/admin/staff", {
        method: "POST",
        body: JSON.stringify({ name, phone, role }),
      });
      setLinks((l) => ({ ...l, [res.staff.user_id]: setupUrl(res.setupToken) }));
      setName("");
      setPhone("");
    });
  }

  async function newLink(id: string) {
    await run("link" + id, async () => {
      const res = await api<{ setupToken: string }>(`/api/admin/staff/${id}`, { method: "POST", body: JSON.stringify({ action: "new_link" }) });
      setLinks((l) => ({ ...l, [id]: setupUrl(res.setupToken) }));
    });
  }

  async function copy(id: string) {
    const link = links[id];
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(id);
      setTimeout(() => setCopied(""), 2000);
    } catch {
      window.prompt("Copy this setup link:", link);
    }
  }

  function startEdit(s: Staff) {
    setEditing(s.user_id);
    setEditName(s.name);
    setEditPhone(formatPhone(s.phone));
    setEditRole(s.staff_role);
  }

  async function saveEdit(id: string) {
    await run("edit" + id, async () => {
      await api(`/api/admin/staff/${id}`, { method: "POST", body: JSON.stringify({ action: "update", name: editName, phone: editPhone, role: editRole }) });
      setEditing("");
    });
  }

  return (
    <section className="stack" style={{ marginTop: 18 }} id="staff">
      <h2>Staff</h2>
      <p className="muted">
        Add Account Managers, Sales Managers and Admins by phone number. Each gets a one-time setup link (valid 7 days) to choose a password, then signs in with their phone number.
        Only you can manage staff, fees, payouts and owner earnings.
      </p>
      {error ? <div className="error">{error}</div> : null}
      <div className="card stack">
        <strong>Add a staff member</strong>
        <label>Name<input value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" placeholder="Full name" /></label>
        <label>Phone number<input value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" inputMode="tel" autoComplete="off" placeholder="(312) 555-0123" /></label>
        <label>Role
          <select value={role} onChange={(e) => setRole(e.target.value as StaffRole)}>
            {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
          </select>
        </label>
        <div className="muted">
          Account Manager: customers, mechanics and bookings. Sales Manager: leads, Join-for-free sign-ups, business accounts and stats; customers read-only.
          Admin: all operations, but not staff, fees, payouts or owner earnings.
        </div>
        <button type="button" className="btn primary block" disabled={busy === "add"} onClick={() => void add()}>{busy === "add" ? "Adding…" : "Add staff member"}</button>
      </div>

      {staff.length === 0 ? <div className="muted">No staff yet.</div> : null}
      {staff.map((s) => {
        const link = links[s.user_id];
        const sms = link ? `sms:+1${s.phone}?&body=${encodeURIComponent(`Hi ${s.name}, set up your Zippy Mechanics staff login (${ROLE_LABEL[s.staff_role]}) here: ${link}`)}` : "";
        return (
          <div className="card stack" key={s.user_id}>
            <div className="spread">
              <div>
                <strong>{s.name}</strong>
                <div className="muted">{formatPhone(s.phone)} · Added {when(s.created_at)}</div>
              </div>
              <span className={"pill " + (s.status === "active" ? "mint" : "")}>{ROLE_LABEL[s.staff_role]}</span>
            </div>
            <div className="muted">Status: {STATUS_LABEL[s.status]}{s.status === "invited" && !s.has_setup_link ? " · setup link expired, make a new one" : ""}</div>
            {link ? (
              <div className="notice stack">
                <div><strong>Setup link</strong> (shown once; expires in 7 days)</div>
                <input readOnly value={link} onFocus={(e) => e.currentTarget.select()} aria-label="Setup link" />
                <div className="row" style={{ flexWrap: "wrap" }}>
                  <button type="button" className="btn secondary" onClick={() => void copy(s.user_id)}>{copied === s.user_id ? "Copied!" : "Copy link"}</button>
                  <a className="btn primary" href={sms}>Text it</a>
                </div>
              </div>
            ) : null}
            {editing === s.user_id ? (
              <div className="stack">
                <label>Name<input value={editName} onChange={(e) => setEditName(e.target.value)} /></label>
                <label>Phone number<input value={editPhone} onChange={(e) => setEditPhone(e.target.value)} type="tel" inputMode="tel" /></label>
                <label>Role
                  <select value={editRole} onChange={(e) => setEditRole(e.target.value as StaffRole)}>
                    {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                  </select>
                </label>
                <div className="row" style={{ flexWrap: "wrap" }}>
                  <button type="button" className="btn mint" disabled={busy === "edit" + s.user_id} onClick={() => void saveEdit(s.user_id)}>Save</button>
                  <button type="button" className="btn ghost" onClick={() => setEditing("")}>Cancel</button>
                </div>
              </div>
            ) : (
              <div className="row" style={{ flexWrap: "wrap" }}>
                <button type="button" className="btn secondary" onClick={() => startEdit(s)}>Edit</button>
                {s.status !== "deactivated" ? (
                  <button type="button" className="btn secondary" disabled={busy === "link" + s.user_id} onClick={() => void newLink(s.user_id)}>
                    {s.status === "invited" ? "New setup link" : "Reset password link"}
                  </button>
                ) : null}
                {s.status === "deactivated" ? (
                  <button type="button" className="btn mint" onClick={() => void run("st" + s.user_id, async () => { await api(`/api/admin/staff/${s.user_id}`, { method: "POST", body: JSON.stringify({ action: "reactivate" }) }); })}>Reactivate</button>
                ) : (
                  <button type="button" className="btn ghost" onClick={() => void run("st" + s.user_id, async () => { await api(`/api/admin/staff/${s.user_id}`, { method: "POST", body: JSON.stringify({ action: "deactivate" }) }); })}>Deactivate</button>
                )}
                <button type="button" className="btn danger" onClick={() => { if (window.confirm(`Remove ${s.name} from staff?`)) void run("rm" + s.user_id, async () => { await api(`/api/admin/staff/${s.user_id}`, { method: "DELETE" }); }); }}>Remove</button>
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}
