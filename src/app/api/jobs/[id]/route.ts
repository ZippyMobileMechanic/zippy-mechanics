import { currentUser } from "@/lib/auth";
import { getJob, jobEvents, mechanicCanSeeJob } from "@/lib/jobs";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  const { id } = await context.params;
  const job = await getJob(id);
  if (!job || !(await mechanicCanSeeJob(user, job))) return Response.json({ error: "Job not found." }, { status: 404 });
  const events = await jobEvents(id);
  return Response.json({ job, events });
}
