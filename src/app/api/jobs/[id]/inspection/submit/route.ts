import { syncMechanicBonuses } from "@/lib/bonuses";
import { isResponse, requireJobWorker } from "@/lib/auth";
import { sql } from "@/lib/db";
import { missingSlots, photoList } from "@/lib/inspection";
import { addEvent, getJob } from "@/lib/jobs";
import { capturedStatus, isAuthorized } from "@/lib/payments";
import { notifyUser } from "@/lib/push";

/** Mechanic submits the photo report once every required checklist photo is uploaded. Completes the inspection. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireJobWorker();
  if (isResponse(user)) return user;
  const { id } = await context.params;
  const job = /^[0-9a-f-]{36}$/i.test(id) ? await getJob(id) : null;
  if (!job || !job.is_inspection || job.mechanic_id !== user.id) return Response.json({ error: "Inspection not found." }, { status: 404 });
  if (!["accepted", "en_route", "in_progress"].includes(job.status)) {
    return Response.json({ error: "This inspection is not open for submission." }, { status: 400 });
  }
  if (!isAuthorized(job.payment_status)) {
    return Response.json({ error: "This visit is still waiting for payment." }, { status: 400 });
  }
  // Onsite VIN scan is required before the inspection is completed.
  if (!job.scanned_vin) {
    return Response.json({ error: "Scan the vehicle's VIN barcode before submitting the photo report." }, { status: 400 });
  }
  const photos = await photoList(id);
  const missing = missingSlots(photos);
  if (missing.length > 0) return Response.json({ error: "Add the missing checklist photos: " + missing.join(", ") + ".", missing }, { status: 400 });
  const body = (await request.json().catch(() => null)) as { notes?: string } | null;
  const notes = String(body?.notes ?? "").trim().slice(0, 1000);
  await sql(
    "update jobs set status = 'completed', inspection_submitted_at = now(), payment_status = $2, updated_at = now() where id = $1",
    [id, capturedStatus(job.payment_status)],
  );
  await addEvent(id, "completed", "Photo report submitted with " + photos.length + " photos." + (notes ? " Mechanic notes: " + notes : ""), user.id);
  await sql("update mechanic_profiles set jobs_completed = jobs_completed + 1, updated_at = now() where user_id = $1", [user.id]);
  await syncMechanicBonuses(user.id);
  await notifyUser(job.customer_id, "Zippy Mechanics", "The photo report for claim " + job.claim_number + " is ready.", "/insurer/jobs/" + id);
  return Response.json({ ok: true });
}
