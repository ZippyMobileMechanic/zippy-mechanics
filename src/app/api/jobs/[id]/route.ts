import { currentUser } from "@/lib/auth";
import { getJob, jobEvents, mechanicCanSeeJob } from "@/lib/jobs";
import { jobPoints } from "@/lib/loyalty";
import { retryPendingVinDecode } from "@/lib/vin-retry";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  const { id } = await context.params;
  let job = await getJob(id);
  if (!job || !(await mechanicCanSeeJob(user, job))) return Response.json({ error: "Job not found." }, { status: 404 });
  // A VIN confirmed while the NHTSA lookup was down gets decoded later, at most once every 10 minutes.
  job = await retryPendingVinDecode(job);
  const events = await jobEvents(id);
  // Zippy Rewards: points this visit earned (or spent), shown to the customer who owns it.
  const loyalty = user.role === "customer" && job.customer_id === user.id && job.requester_kind === "customer"
    ? await jobPoints(user.id, id).catch(() => null)
    : null;
  return Response.json({ job, events, loyalty });
}
