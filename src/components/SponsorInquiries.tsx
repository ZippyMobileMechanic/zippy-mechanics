"use client";

import { useCallback, useEffect, useState } from "react";
import { EmptyState } from "@/components/EmptyState";
import { api, when } from "@/lib/client";

type Inquiry = {
  id: string;
  company: string;
  contact_name: string;
  email: string;
  phone: string;
  message: string;
  status: "new" | "closed";
  created_at: string;
  closed_at: string | null;
};

function replyHref(i: Inquiry): string {
  return "mailto:" + i.email + "?subject=" + encodeURIComponent("Re: Advertising with Zippy Mechanics");
}

/** Owner desk "Sponsor inquiries" section: advertising inquiries from /advertise. */
export function SponsorInquiries() {
  const [items, setItems] = useState<Inquiry[] | null>(null);
  const [showClosed, setShowClosed] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await api<{ inquiries: Inquiry[] }>("/api/admin/sponsor-inquiries");
      setItems(data.inquiries);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load sponsor inquiries.");
      setItems([]);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function setStatus(id: string, status: "new" | "closed") {
    setBusy(id);
    setError("");
    try {
      await api("/api/admin/sponsor-inquiries/" + id, { method: "POST", body: JSON.stringify({ status }) });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the inquiry.");
    } finally {
      setBusy("");
    }
  }

  const all = items ?? [];
  const open = all.filter((i) => i.status === "new");
  const closed = all.filter((i) => i.status === "closed");
  const shown = showClosed ? [...open, ...closed] : open;

  return (
    <section className="stack" style={{ marginTop: 18 }} id="sponsor-inquiries">
      <div className="spread">
        <h2>Sponsor inquiries</h2>
        <span className="pill">{open.length} new</span>
      </div>
      <p className="muted">Advertising inquiries sent from the &quot;Advertise with Zippy&quot; page. Reply from your email app, then mark the inquiry closed.</p>
      {error ? <div className="error">{error}</div> : null}
      {items !== null && shown.length === 0 ? <EmptyState>{showClosed ? "No sponsor inquiries yet." : "No new sponsor inquiries."}</EmptyState> : null}
      {shown.map((i) => (
        <div className={"card stack support-ticket" + (i.status === "closed" ? " is-closed" : "")} key={i.id}>
          <div className="spread">
            <strong>{i.company}</strong>
            <span className={"pill " + (i.status === "new" ? "mint" : "")}>{i.status === "new" ? "New" : "Closed"}</span>
          </div>
          <div className="muted">{i.contact_name} · {i.email}{i.phone ? " · " + i.phone : ""} · {when(i.created_at)}</div>
          <p style={{ whiteSpace: "pre-wrap", margin: 0 }}>{i.message}</p>
          <div className="row" style={{ flexWrap: "wrap" }}>
            <a className="btn secondary" href={replyHref(i)}>Reply by email</a>
            {i.status === "new" ? (
              <button type="button" className="btn mint" disabled={busy === i.id} onClick={() => void setStatus(i.id, "closed")}>Mark closed</button>
            ) : (
              <button type="button" className="btn ghost" disabled={busy === i.id} onClick={() => void setStatus(i.id, "new")}>Reopen</button>
            )}
          </div>
        </div>
      ))}
      {closed.length > 0 ? (
        <button type="button" className="btn ghost" onClick={() => setShowClosed((v) => !v)}>
          {showClosed ? "Hide closed inquiries" : "Show " + closed.length + " closed inquir" + (closed.length === 1 ? "y" : "ies")}
        </button>
      ) : null}
    </section>
  );
}
