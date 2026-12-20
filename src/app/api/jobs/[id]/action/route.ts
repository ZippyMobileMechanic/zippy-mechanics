import { isResponse, requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { addEvent, canSeeJob, getJob } from "@/lib/jobs";

const MECHANIC_NEXT: Record<string, string[]> = {
  requested: ["accepted", "declined"],
  accepted: ["en_route"],
  en_route: ["in_progress"],
  in_progress: ["completed"],
};

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireUser(["customer", "mechanic"]);
  if (isResponse(user)) return user;
  const { id } = await context.params;
  const job = await getJob(id);
  if (!job || !canSeeJob(user, job)) return Response.json({ error: "Job not found." }, { status: 404 });

  const body = (await request.json().catch(() => null)) as { action?: string } | null;
  const action = body?.action ?? "";

  if (user.role === "customer") {
    if (action !== "cancel" || job.status !== "requested") {
      return Response.json({ error: "You can cancel only while the request is waiting." }, { status: 400 });
    }
    await sql("update jobs set status = 'cancelled', updated_at = now() where id = $1", [id]);
    await addEvent(id, "cancelled", "Customer cancelled the request.", user.id);
    return Response.json({ ok: true });
  }

  const allowed = MECHANIC_NEXT[job.status] ?? [];
  if (!allowed.includes(action)) {
    return Response.json({ error: "That status change is not available." }, { status: 400 });
  }

  const payment = action === "completed" ? "mock_paid" : job.payment_status;
  await sql("update jobs set status = $1, payment_status = $2, updated_at = now() where id = $3", [
    action,
    payment,
    id,
  ]);
  const notes: Record<string, string> = {
    accepted: "Mechanic accepted the job.",
    declined: "Mechanic declined the job.",
    en_route: "Mechanic is on the way.",
    in_progress: "Work has started.",
    completed: "Job completed. Mock payment marked paid.",
  };
  await addEvent(id, action, notes[action] ?? action, user.id);

  if (action === "completed" && job.mechanic_id) {
    await sql(
      "update mechanic_profiles set jobs_completed = jobs_completed + 1, updated_at = now() where user_id = $1",
      [job.mechanic_id],
    );
  }
  return Response.json({ ok: true });
}
