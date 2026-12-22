"use client";

import { useCallback, useEffect, useState } from "react";
import { api, apiBaseUrl } from "@/lib/client";

type Photo = { id: string; slot: string; note: string; byte_size: number; taken_at: string };

const CHECKLIST = [
  { slot: "front", label: "Front" },
  { slot: "rear", label: "Rear" },
  { slot: "driver_side", label: "Driver side" },
  { slot: "passenger_side", label: "Passenger side" },
  { slot: "corner_front_left", label: "Front-left corner" },
  { slot: "corner_front_right", label: "Front-right corner" },
  { slot: "corner_rear_left", label: "Rear-left corner" },
  { slot: "corner_rear_right", label: "Rear-right corner" },
  { slot: "vin", label: "VIN plate" },
  { slot: "odometer", label: "Odometer" },
  { slot: "damage", label: "Damage close-up" },
];

export function photoUrl(jobId: string, photoId: string, download = false): string {
  return apiBaseUrl() + "/api/jobs/" + jobId + "/photos/" + photoId + (download ? "?download=1" : "");
}

export function slotLabel(slot: string): string {
  if (slot === "extra") return "Extra photo";
  return CHECKLIST.find((item) => item.slot === slot)?.label ?? slot;
}

/** Resize and compress a phone photo in the browser before upload (max 1600px, JPEG). */
async function compress(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.8));
    return blob ?? file;
  } catch {
    return file;
  }
}

export function PhotoGallery({ jobId, photos, onDelete }: { jobId: string; photos: Photo[]; onDelete?: (photoId: string) => void }) {
  if (photos.length === 0) return <div className="muted">No photos yet.</div>;
  return (
    <div className="photo-grid">
      {photos.map((photo) => (
        <figure key={photo.id} style={{ margin: 0 }} className="stack">
          <a href={photoUrl(jobId, photo.id)} target="_blank" rel="noreferrer">
            <img src={photoUrl(jobId, photo.id)} alt={slotLabel(photo.slot)} loading="lazy" />
          </a>
          <figcaption>
            <strong>{slotLabel(photo.slot)}</strong>
            <div className="muted">{new Date(photo.taken_at).toLocaleString("en-US")}</div>
            {photo.note ? <div className="muted">{photo.note}</div> : null}
          </figcaption>
          <a className="no-print" href={photoUrl(jobId, photo.id, true)}>Download</a>
          {onDelete ? <button type="button" className="btn ghost no-print" onClick={() => onDelete(photo.id)}>Remove</button> : null}
        </figure>
      ))}
    </div>
  );
}

export function PhotoChecklist({ jobId, editable, onSubmitted, vinScanned = true }: { jobId: string; editable: boolean; onSubmitted?: () => void; vinScanned?: boolean }) {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [missing, setMissing] = useState<string[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [reportNotes, setReportNotes] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const data = await api<{ photos: Photo[]; missing: string[] }>("/api/jobs/" + jobId + "/photos");
    setPhotos(data.photos);
    setMissing(data.missing);
  }, [jobId]);

  useEffect(() => {
    void load().catch((err) => setError(err instanceof Error ? err.message : "Could not load photos."));
  }, [load]);

  async function upload(slot: string, file: File | undefined, input: HTMLInputElement) {
    if (!file) return;
    setBusy(slot);
    setError("");
    try {
      const blob = await compress(file);
      const form = new FormData();
      form.append("photo", blob, "photo.jpg");
      form.append("slot", slot);
      form.append("note", notes[slot] ?? "");
      form.append("takenAt", new Date(file.lastModified || Date.now()).toISOString());
      const response = await fetch(apiBaseUrl() + "/api/jobs/" + jobId + "/photos", { method: "POST", body: form, credentials: "include" });
      const data = (await response.json().catch(() => ({}))) as { error?: string; photos?: Photo[]; missing?: string[] };
      if (!response.ok) throw new Error(data.error || "Could not upload the photo.");
      setPhotos(data.photos ?? []);
      setMissing(data.missing ?? []);
      setNotes({ ...notes, [slot]: "" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload the photo.");
    } finally {
      input.value = "";
      setBusy("");
    }
  }

  async function remove(photoId: string) {
    setError("");
    try {
      await api("/api/jobs/" + jobId + "/photos/" + photoId, { method: "DELETE" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove the photo.");
    }
  }

  async function submit() {
    setBusy("submit");
    setError("");
    try {
      await api("/api/jobs/" + jobId + "/inspection/submit", { method: "POST", body: JSON.stringify({ notes: reportNotes }) });
      onSubmitted?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit the report.");
    } finally {
      setBusy("");
    }
  }

  const row = (slot: string, label: string) => {
    const taken = photos.filter((photo) => photo.slot === slot);
    return (
      <div className="stack" key={slot} style={{ borderTop: "1px solid rgba(212, 175, 55, 0.3)", paddingTop: 8 }}>
        <div className="spread">
          <strong>{label}</strong>
          <span className="pill">{taken.length > 0 ? "Done ✓" : slot === "extra" ? "Optional" : "Needed"}</span>
        </div>
        {taken.length > 0 ? <PhotoGallery jobId={jobId} photos={taken} onDelete={editable ? (id) => void remove(id) : undefined} /> : null}
        {editable ? (
          <>
            <input value={notes[slot] ?? ""} onChange={(e) => setNotes({ ...notes, [slot]: e.target.value })} placeholder="Photo note (optional)" />
            <label className="btn secondary block" style={{ textAlign: "center" }}>
              {busy === slot ? "Uploading…" : taken.length > 0 && slot !== "extra" ? "Retake photo" : "Take or choose photo"}
              <input
                type="file"
                accept="image/*"
                capture="environment"
                style={{ display: "none" }}
                disabled={busy === slot}
                onChange={(e) => void upload(slot, e.target.files?.[0], e.target)}
              />
            </label>
          </>
        ) : null}
      </div>
    );
  };

  return (
    <div className="card stack">
      <div className="spread">
        <h2>Photo checklist</h2>
        <span className="pill">{CHECKLIST.length - missing.length}/{CHECKLIST.length} required</span>
      </div>
      {error ? <div className="error">{error}</div> : null}
      {CHECKLIST.map((item) => row(item.slot, item.label))}
      {row("extra", "Extra photos (optional)")}
      {editable ? (
        <>
          <label>Report notes (optional)<textarea value={reportNotes} onChange={(e) => setReportNotes(e.target.value)} /></label>
          {missing.length > 0 ? <div className="muted">Still needed: {missing.join(", ")}</div> : null}
          <button type="button" className="btn primary block" disabled={missing.length > 0 || busy === "submit" || !vinScanned} onClick={() => void submit()}>
            {busy === "submit" ? "Submitting…" : "Submit photo report"}
          </button>
          {!vinScanned ? <div className="muted" style={{ textAlign: "center" }}>Scan and confirm the VIN above to submit the report.</div> : null}
        </>
      ) : null}
    </div>
  );
}
