import { currentUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { getJob, mechanicCanSeeJob } from "@/lib/jobs";
import { sql } from "@/lib/db";

type PhotoRow = { data: Buffer | Uint8Array; mime_type: string; slot: string };

export async function GET(request: Request, context: { params: Promise<{ id: string; photoId: string }> }) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  const { id, photoId } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id) || !/^[0-9a-f-]{36}$/i.test(photoId)) return Response.json({ error: "Photo not found." }, { status: 404 });
  const job = await getJob(id);
  if (!job || !job.is_inspection || !(await mechanicCanSeeJob(user, job))) return Response.json({ error: "Photo not found." }, { status: 404 });
  const rows = await query<PhotoRow>("select data, mime_type, slot from inspection_photos where id = $1 and job_id = $2", [photoId, id]);
  const photo = rows[0];
  if (!photo) return Response.json({ error: "Photo not found." }, { status: 404 });
  const download = new URL(request.url).searchParams.get("download") === "1";
  const ext = photo.mime_type === "image/png" ? "png" : photo.mime_type === "image/webp" ? "webp" : "jpg";
  const body = new Uint8Array(photo.data);
  return new Response(body, {
    headers: {
      "content-type": photo.mime_type,
      "cache-control": "private, max-age=3600",
      ...(download ? { "content-disposition": "attachment; filename=\"" + (job.claim_number || "claim").replace(/[^A-Za-z0-9_-]/g, "_") + "-" + photo.slot + "-" + photoId.slice(0, 8) + "." + ext + "\"" } : {}),
    },
  });
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string; photoId: string }> }) {
  const user = await currentUser();
  if (!user || (user.role !== "mechanic" && user.role !== "admin" && user.role !== "staff")) return Response.json({ error: "Only the mechanic can remove photos." }, { status: 403 });
  const { id, photoId } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id) || !/^[0-9a-f-]{36}$/i.test(photoId)) return Response.json({ error: "Photo not found." }, { status: 404 });
  const job = await getJob(id);
  if (!job || job.mechanic_id !== user.id || !["accepted", "en_route", "in_progress"].includes(job.status)) {
    return Response.json({ error: "Photo not found." }, { status: 404 });
  }
  await sql("delete from inspection_photos where id = $1 and job_id = $2", [photoId, id]);
  return Response.json({ ok: true });
}
