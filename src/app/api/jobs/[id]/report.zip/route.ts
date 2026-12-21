import { currentUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { slotLabel } from "@/lib/inspection";
import { getJob, mechanicCanSeeJob } from "@/lib/jobs";
import { makeZip } from "@/lib/zip";

type Row = { id: string; slot: string; note: string; mime_type: string; data: Buffer | Uint8Array; taken_at: string };

/** Download all inspection photos plus a text summary as one ZIP file. */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  const { id } = await context.params;
  const job = /^[0-9a-f-]{36}$/i.test(id) ? await getJob(id) : null;
  if (!job || !job.is_inspection || !(await mechanicCanSeeJob(user, job))) return Response.json({ error: "Inspection not found." }, { status: 404 });
  const rows = await query<Row>(
    "select id, slot, note, mime_type, data, taken_at from inspection_photos where job_id = $1 order by taken_at asc",
    [id],
  );
  const claim = (job.claim_number || "claim").replace(/[^A-Za-z0-9_-]/g, "_");
  const summary = [
    "Zippy Mechanics claim photo inspection",
    "Insurance company: " + job.insurer_company_name,
    "Claim number: " + job.claim_number,
    "Vehicle: " + job.vehicle_year + " " + job.vehicle_make + " " + job.vehicle_model,
    "VIN: " + (job.vin || "not provided"),
    "Location: " + job.location_label,
    "Owner contact: " + job.owner_contact,
    "Damage notes: " + job.damage_notes,
    "Due date: " + (job.due_date ? String(job.due_date).slice(0, 10) : ""),
    "Mechanic: " + (job.mechanic_name ?? ""),
    "Report submitted: " + (job.inspection_submitted_at ? new Date(job.inspection_submitted_at).toISOString() : "not yet"),
    "",
    "Photos:",
    ...rows.map((row, index) =>
      (index + 1) + ". " + slotLabel(row.slot) + " · taken " + new Date(row.taken_at).toISOString() + (row.note ? " · " + row.note : ""),
    ),
  ].join("\n");
  const files = [
    { name: claim + "-summary.txt", data: new TextEncoder().encode(summary) },
    ...rows.map((row, index) => {
      const ext = row.mime_type === "image/png" ? "png" : row.mime_type === "image/webp" ? "webp" : "jpg";
      return {
        name: String(index + 1).padStart(2, "0") + "-" + row.slot + "." + ext,
        data: new Uint8Array(row.data),
        date: new Date(row.taken_at),
      };
    }),
  ];
  return new Response(makeZip(files), {
    headers: {
      "content-type": "application/zip",
      "content-disposition": "attachment; filename=\"" + claim + "-photo-report.zip\"",
      "cache-control": "private, no-store",
    },
  });
}
