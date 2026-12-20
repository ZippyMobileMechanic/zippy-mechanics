import { currentUser } from "@/lib/auth";
import { canSeeJob, getJob, jobEvents } from "@/lib/jobs";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  const { id } = await context.params;
  const job = await getJob(id);
  if (!job || !canSeeJob(user, job)) return Response.json({ error: "Job not found." }, { status: 404 });
  const events = await jobEvents(id);
  return Response.json({ job, events });
}
