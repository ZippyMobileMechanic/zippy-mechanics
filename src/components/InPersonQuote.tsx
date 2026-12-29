"use client";

import Link from "next/link";
import { useState } from "react";
import { api, money } from "@/lib/client";
import { SERVICE_BY_ID, type ServiceId } from "@/lib/catalog";
import { awaitingInPersonQuote, canPayInPersonQuote, inPersonAmountDue, type InPersonFields } from "@/lib/in-person-quotes";

export function InPersonQuote({
  jobId,
  job,
  audience,
  onChanged,
}: {
  jobId: string;
  job: InPersonFields & { service_type?: string; status: string; payment_status: string };
  audience: "customer" | "mechanic";
  onChanged: () => Promise<void>;
}) {
  const [labor, setLabor] = useState("");
  const [travel, setTravel] = useState("");
  const [note, setNote] = useState("");
  const [declineNote, setDeclineNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!job.is_in_person_quote) return null;

  const status = job.in_person_quote_status ?? "";
  const open = ["accepted", "en_route"].includes(job.status);
  const closed = ["cancelled", "declined"].includes(job.status);
  const unpaid = job.payment_status === "unpaid" || job.payment_status === "stripe_requires_payment";
  const label = SERVICE_BY_ID[job.service_type as ServiceId]?.label ?? "In-person quote visit";

  async function send(action: "send" | "approve" | "decline") {
    setBusy(true);
    setError("");
    try {
      await api("/api/jobs/" + jobId + "/in-person-quote", {
        method: "POST",
        body: JSON.stringify(
          action === "send"
            ? { action, labor, travel: travel || "0", note }
            : { action, revision: Number(job.in_person_quote_revision ?? 0), note: declineNote },
        ),
      });
      if (action === "send") {
        setLabor("");
        setTravel("");
        setNote("");
      }
      await onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the quote.");
      await onChanged().catch(() => undefined);
    } finally {
      setBusy(false);
    }
  }

  async function cancel() {
    setBusy(true);
    setError("");
    try {
      await api("/api/jobs/" + jobId + "/action", { method: "POST", body: JSON.stringify({ action: "cancel" }) });
      await onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not cancel the visit.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card stack" style={{ marginTop: 12, marginBottom: 12 }} data-in-person-quote>
      <div className="spread">
        <strong>{label}</strong>
        {awaitingInPersonQuote(job) ? <strong>Quote in person</strong> : null}
      </div>
      {closed ? null : (
        <>
          {!status ? (
            <div className="muted">
              {audience === "mechanic"
                ? "After seeing the vehicle, send the customer your final quote for labor and travel. Send any parts through Service mode."
                : "No payment is needed for this quote visit. Your mechanic will send the final price after seeing the vehicle, and no work starts until you approve it."}
            </div>
          ) : null}
          {!awaitingInPersonQuote(job) ? (
            <div className="split">
              {job.in_person_quote_note ? <p>{job.in_person_quote_note}</p> : null}
              <div className="spread"><span>Labor</span><span>{money(Number(job.quote_labor_cents ?? 0))}</span></div>
              <div className="spread"><span>Travel</span><span>{money(Number(job.quote_travel_cents ?? 0))}</span></div>
              <div className="spread"><strong>Final price for labor and travel</strong><strong>{money(inPersonAmountDue(job))}</strong></div>
              <div className="muted">Any parts are quoted separately and also need approval before they are purchased.</div>
            </div>
          ) : null}
          {status === "declined" ? (
            <div className="notice">
              {audience === "mechanic" ? "The customer declined this quote. Do not start the work. You can send a revised quote." : "You declined this quote. Your mechanic can send a revised quote."}
            </div>
          ) : null}
          {status === "approved" ? <div className="notice">{audience === "mechanic" ? "The customer approved the final quote." : "You approved the final quote."}</div> : null}

          {audience === "customer" && status === "sent" && open ? (
            <>
              <div className="notice">Please review and approve the final quote.</div>
              <button className="btn primary block" disabled={busy} onClick={() => void send("approve")}>Approve final quote</button>
              <label>Reason for declining (optional)
                <input value={declineNote} onChange={(e) => setDeclineNote(e.target.value)} maxLength={300} />
              </label>
              <button className="btn secondary block" disabled={busy} onClick={() => void send("decline")}>Decline final quote</button>
            </>
          ) : null}
          {audience === "mechanic" && status === "sent" ? <div className="muted">Waiting for customer approval.</div> : null}

          {audience === "customer" && canPayInPersonQuote(job) && unpaid ? (
            <Link className="btn primary block" href={"/pay/" + jobId}>Pay approved quote</Link>
          ) : null}

          {audience === "customer" && open && status !== "approved" && job.payment_status === "unpaid" ? (
            <button className="btn danger block" disabled={busy} onClick={() => void cancel()}>Cancel quote visit</button>
          ) : null}

          {audience === "mechanic" && open && status !== "approved" ? (
            <form className="stack" onSubmit={(e) => { e.preventDefault(); void send("send"); }}>
              <strong>{status ? "Send a revised quote" : "Send final quote"}</strong>
              <label>Labor ($)
                <input type="number" min="0" step="0.01" inputMode="decimal" value={labor} onChange={(e) => setLabor(e.target.value)} required />
              </label>
              <label>Travel ($)
                <input type="number" min="0" step="0.01" inputMode="decimal" value={travel} onChange={(e) => setTravel(e.target.value)} placeholder="0" />
              </label>
              <label>Work included
                <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} />
              </label>
              <button className="btn primary block" disabled={busy}>{busy ? "Sending…" : "Send quote for customer approval"}</button>
            </form>
          ) : null}
        </>
      )}
      {error ? <div className="error">{error}</div> : null}
    </div>
  );
}
