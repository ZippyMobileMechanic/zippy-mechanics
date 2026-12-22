"use client";

import { useCallback, useEffect, useState } from "react";
import { EmptyState } from "@/components/EmptyState";
import { api, when } from "@/lib/client";

type Ticket = {
  id: string;
  name: string;
  email: string;
  phone: string;
  topic: string;
  message: string;
  status: "open" | "closed";
  created_at: string;
  closed_at: string | null;
};

function replyHref(t: Ticket): string {
  const subject = "Re: Your Zippy Mechanics support ticket (" + t.topic + ")";
  return "mailto:" + t.email + "?subject=" + encodeURIComponent(subject);
}

/** Owner desk "Support tickets" section (owner, Admin, Account Manager). */
export function SupportTickets() {
  const [tickets, setTickets] = useState<Ticket[] | null>(null);
  const [showClosed, setShowClosed] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await api<{ tickets: Ticket[] }>("/api/admin/support");
      setTickets(data.tickets);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load support tickets.");
      setTickets([]);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function setStatus(id: string, status: "open" | "closed") {
    setBusy(id);
    setError("");
    try {
      await api("/api/admin/support/" + id, { method: "POST", body: JSON.stringify({ status }) });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the ticket.");
    } finally {
      setBusy("");
    }
  }

  const all = tickets ?? [];
  const open = all.filter((t) => t.status === "open");
  const closed = all.filter((t) => t.status === "closed");
  const shown = showClosed ? [...open, ...closed] : open;

  return (
    <section className="stack" style={{ marginTop: 18 }} id="support-tickets">
      <div className="spread">
        <h2>Support tickets</h2>
        <span className="pill">{open.length} open</span>
      </div>
      <p className="muted">Tickets sent from the support form. Reply from your email app, then mark the ticket closed.</p>
      {error ? <div className="error">{error}</div> : null}
      {tickets !== null && shown.length === 0 ? <EmptyState>{showClosed ? "No support tickets yet." : "No open support tickets."}</EmptyState> : null}
      {shown.map((t) => (
        <div className={"card stack support-ticket" + (t.status === "closed" ? " is-closed" : "")} key={t.id}>
          <div className="spread">
            <strong>{t.topic}</strong>
            <span className={"pill " + (t.status === "open" ? "mint" : "")}>{t.status === "open" ? "Open" : "Closed"}</span>
          </div>
          <div className="muted">{t.name} · {t.email}{t.phone ? " · " + t.phone : ""} · {when(t.created_at)}</div>
          <p style={{ whiteSpace: "pre-wrap", margin: 0 }}>{t.message}</p>
          <div className="row" style={{ flexWrap: "wrap" }}>
            <a className="btn secondary" href={replyHref(t)}>Reply by email</a>
            {t.status === "open" ? (
              <button type="button" className="btn mint" disabled={busy === t.id} onClick={() => void setStatus(t.id, "closed")}>Mark closed</button>
            ) : (
              <button type="button" className="btn ghost" disabled={busy === t.id} onClick={() => void setStatus(t.id, "open")}>Reopen</button>
            )}
          </div>
        </div>
      ))}
      {closed.length > 0 ? (
        <button type="button" className="btn ghost" onClick={() => setShowClosed((v) => !v)}>
          {showClosed ? "Hide closed tickets" : "Show " + closed.length + " closed ticket" + (closed.length === 1 ? "" : "s")}
        </button>
      ) : null}
    </section>
  );
}
