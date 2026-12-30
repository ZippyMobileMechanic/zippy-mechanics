"use client";

import { FormEvent, useEffect, useState } from "react";
import { api } from "@/lib/client";

type GoogleReview = { id: string; reviewer_name: string; rating: number; review_text: string; review_date: string };

export function OwnerGoogleReviews() {
  const [reviews, setReviews] = useState<GoogleReview[]>([]);
  const [name, setName] = useState("");
  const [rating, setRating] = useState("");
  const [text, setText] = useState("");
  const [date, setDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function load() {
    const data = await api<{ reviews: GoogleReview[] }>("/api/admin/google-reviews");
    setReviews(data.reviews);
  }

  useEffect(() => {
    load().catch(() => setError("Could not load Google reviews."));
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api("/api/admin/google-reviews", {
        method: "POST",
        body: JSON.stringify({ reviewerName: name, rating: Number(rating), text, date }),
      });
      setName("");
      setRating("");
      setText("");
      setDate("");
      setMessage("Google review added.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not add the review.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(review: GoogleReview) {
    if (!window.confirm("Delete this Google review from the website?")) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api("/api/admin/google-reviews/" + review.id, { method: "DELETE" });
      setMessage("Google review deleted.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete the review.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="card" style={{ marginTop: 16 }}>
      <summary style={{ cursor: "pointer", fontWeight: 700 }}>Add a Google review</summary>
      <form className="stack" onSubmit={submit} style={{ marginTop: 12 }}>
        <p className="muted" style={{ margin: 0 }}>Only paste real reviews exactly as written on Google.</p>
        <label>Reviewer name as shown on Google<input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} required /></label>
        <label>Stars
          <select value={rating} onChange={(e) => setRating(e.target.value)} required>
            <option value="">Choose stars</option>
            {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} {n === 1 ? "star" : "stars"}</option>)}
          </select>
        </label>
        <label>Review text<textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={5000} rows={4} /></label>
        <label>Date<input type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></label>
        <button className="btn primary block" disabled={busy}>{busy ? "Saving…" : "Add Google review"}</button>
      </form>
      {error ? <div className="error" role="alert" style={{ marginTop: 10 }}>{error}</div> : null}
      {message ? <p role="status">{message}</p> : null}
      <div className="stack" style={{ marginTop: 12 }}>
        {reviews.length === 0 ? <p className="muted" style={{ margin: 0 }}>No Google reviews added yet.</p> : null}
        {reviews.map((review) => (
          <div key={review.id} className="card stack" style={{ padding: 10 }}>
            <div>
              <strong>{review.reviewer_name}</strong> · {review.rating} ★ · {review.review_date}
            </div>
            {review.review_text ? <div style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{review.review_text}</div> : null}
            <div><button type="button" className="btn ghost" disabled={busy} onClick={() => void remove(review)}>Delete</button></div>
          </div>
        ))}
      </div>
    </details>
  );
}
