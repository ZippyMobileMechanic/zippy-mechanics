import { currentUser } from "@/lib/auth";
import { getJob, jobEvents, mechanicCanSeeJob } from "@/lib/jobs";
import { jobPoints } from "@/lib/loyalty";
import { retryPendingVinDecode } from "@/lib/vin-retry";
import { diagnosisSummary } from "@/lib/service-mode";
import { currentDesk } from "@/lib/staff";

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
  // Service mode diagnosis summary. Costs and markup go only to the assigned mechanic and the owner.
  let includeCosts = user.role === "mechanic" && job.mechanic_id === user.id;
  if (user.role === "admin" || user.role === "staff") {
    const desk = await currentDesk().catch(() => null);
    includeCosts = desk?.deskRole === "owner";
  }
  const service = await diagnosisSummary(job, includeCosts, user.role === "mechanic" || user.role === "admin" || user.role === "staff" ? "mechanic" : "customer").catch(() => null);
  if (user.role === "staff") {
    const copy = { ...job } as Record<string, unknown>;
    delete copy.platform_fee_cents;
    delete copy.mechanic_payout_cents;
    delete copy.mechanic_payout_percent;
    return Response.json({ job: copy, events, loyalty, service });
  }
  return Response.json({ job, events, loyalty, service });
}
