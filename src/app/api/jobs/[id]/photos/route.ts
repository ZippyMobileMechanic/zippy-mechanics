import { isResponse, requireJobWorker, requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { isValidSlot, MAX_PHOTO_BYTES, MAX_PHOTOS_PER_JOB, missingSlots, photoList } from "@/lib/inspection";
import { getJob, mechanicCanSeeJob } from "@/lib/jobs";
import { isAuthorized } from "@/lib/payments";

const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp"]);

async function loadJob(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  return getJob(id);
}

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const { id } = await context.params;
  const job = await loadJob(id);
  if (!job || !job.is_inspection || !(await mechanicCanSeeJob(user, job))) return Response.json({ error: "Inspection not found." }, { status: 404 });
  const photos = await photoList(id);
  return Response.json({ photos, missing: missingSlots(photos), submittedAt: job.inspection_submitted_at });
}

/** Mechanic uploads one checklist photo (already resized on the phone) with an optional note and capture time. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireJobWorker();
  if (isResponse(user)) return user;
  const { id } = await context.params;
  const job = await loadJob(id);
  if (!job || !job.is_inspection || job.mechanic_id !== user.id) return Response.json({ error: "Inspection not found." }, { status: 404 });
  if (!["accepted", "en_route", "in_progress"].includes(job.status)) {
    return Response.json({ error: "Photos can be added while the inspection is in progress." }, { status: 400 });
  }
  if (!isAuthorized(job.payment_status)) {
    return Response.json({ error: "This visit is still waiting for payment." }, { status: 400 });
  }
  const form = await request.formData().catch(() => null);
  const file = form?.get("photo");
  const slot = String(form?.get("slot") ?? "");
  const note = String(form?.get("note") ?? "").trim().slice(0, 300);
  if (!form || !(file instanceof Blob)) return Response.json({ error: "Choose or take a photo." }, { status: 400 });
  if (!isValidSlot(slot)) return Response.json({ error: "Pick which checklist photo this is." }, { status: 400 });
  const mime = file.type || "image/jpeg";
  if (!ALLOWED.has(mime)) return Response.json({ error: "Use a JPEG, PNG, or WebP photo." }, { status: 400 });
  if (file.size > MAX_PHOTO_BYTES) return Response.json({ error: "That photo is too large. Try again; photos are resized automatically." }, { status: 413 });
  const count = await sql<{ n: string }>("select count(*)::text as n from inspection_photos where job_id = $1", [id]);
  if (Number(count[0]?.n ?? 0) >= MAX_PHOTOS_PER_JOB) return Response.json({ error: "This inspection already has the maximum number of photos." }, { status: 400 });
  const takenRaw = String(form.get("takenAt") ?? "");
  const taken = new Date(takenRaw);
  const takenAt = Number.isNaN(taken.getTime()) ? new Date() : taken;
  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.length === 0) return Response.json({ error: "That photo was empty." }, { status: 400 });

  // One photo per required checklist slot: a new upload replaces the old one. Extras accumulate.
  if (slot !== "extra") await sql("delete from inspection_photos where job_id = $1 and slot = $2", [id, slot]);
  const photoId = crypto.randomUUID();
  await sql(
    "insert into inspection_photos (id, job_id, mechanic_id, slot, note, mime_type, byte_size, data, taken_at) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)",
    [photoId, id, user.id, slot, note, mime, bytes.length, bytes, takenAt.toISOString()],
  );
  if (job.status !== "in_progress") {
    await sql("update jobs set status = 'in_progress', updated_at = now() where id = $1", [id]);
  }
  const photos = await photoList(id);
  return Response.json({ id: photoId, photos, missing: missingSlots(photos) });
}
