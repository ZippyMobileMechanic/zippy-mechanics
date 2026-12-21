import { isResponse, requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { addEvent, canSeeJob, getJob } from "@/lib/jobs";
import { capturedStatus, getStripe, isAuthorized, releasedStatus, stripeConfigured } from "@/lib/payments";
import { notifyUser } from "@/lib/push";

const MECHANIC_NEXT: Record<string, string[]> = {
  requested: ["accepted", "declined"],
  accepted: ["en_route"],
  en_route: ["in_progress"],
  in_progress: ["completed"],
};

async function releaseHold(job: { id: string; payment_status: string; payment_provider?: string; stripe_payment_intent_id?: string }) {
  if (job.stripe_payment_intent_id && stripeConfigured() && job.payment_status === "stripe_authorized") {
    await getStripe().paymentIntents.cancel(job.stripe_payment_intent_id);
    await sql("update jobs set payment_status = 'stripe_canceled', updated_at = now() where id = $1", [job.id]);
    return;
  }
  if (
    job.payment_status === "mock_authorized" ||
    job.payment_status === "unpaid" ||
    job.payment_status === "zelle_authorized" ||
    job.payment_status === "cashapp_authorized" ||
    job.payment_status === "stripe_requires_payment"
  ) {
    await sql("update jobs set payment_status = $2, updated_at = now() where id = $1", [
      job.id,
      releasedStatus(job.payment_status === "unpaid" || job.payment_status === "stripe_requires_payment" ? "mock_authorized" : job.payment_status),
    ]);
  }
}

async function captureHold(job: { id: string; payment_status: string; stripe_payment_intent_id?: string }) {
  if (job.stripe_payment_intent_id && stripeConfigured() && job.payment_status === "stripe_authorized") {
    await getStripe().paymentIntents.capture(job.stripe_payment_intent_id);
    await sql("update jobs set payment_status = 'stripe_paid', updated_at = now() where id = $1", [job.id]);
    return;
  }
  await sql("update jobs set payment_status = $2, updated_at = now() where id = $1", [job.id, capturedStatus(job.payment_status)]);
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireUser(["customer", "dealership", "mechanic"]);
  if (isResponse(user)) return user;
  const { id } = await context.params;
  const job = await getJob(id);
  if (!job || !canSeeJob(user, job)) return Response.json({ error: "Job not found." }, { status: 404 });

  const body = (await request.json().catch(() => null)) as { action?: string } | null;
  const action = body?.action ?? "";
  const paymentJob = job as typeof job & { payment_provider?: string; stripe_payment_intent_id?: string };

  if (user.role === "customer" || user.role === "dealership") {
    if (action !== "cancel" || job.status !== "requested") {
      return Response.json({ error: "You can cancel only while the request is waiting." }, { status: 400 });
    }
    await sql("update jobs set status = 'cancelled', updated_at = now() where id = $1", [id]);
    await releaseHold(paymentJob);
    await addEvent(id, "cancelled", "The requester cancelled. Any card hold was released.", user.id);
    if (job.mechanic_id && isAuthorized(job.payment_status)) {
      await notifyUser(job.mechanic_id, "Visit cancelled", "The requester cancelled a requested visit.", `/mechanic`);
    }
    return Response.json({ ok: true });
  }

  const allowed = MECHANIC_NEXT[job.status] ?? [];
  if (!allowed.includes(action)) {
    return Response.json({ error: "That status change is not available." }, { status: 400 });
  }
  if (job.status === "requested" && !isAuthorized(job.payment_status)) {
    return Response.json({ error: "This visit is still waiting for payment." }, { status: 400 });
  }

  await sql("update jobs set status = $1, updated_at = now() where id = $2", [action, id]);
  if (action === "declined") await releaseHold(paymentJob);
  if (action === "completed") await captureHold(paymentJob);

  const notes: Record<string, string> = {
    accepted: "Mechanic accepted the job.",
    declined: "Mechanic declined the job. The card hold was released.",
    en_route: "Mechanic is on the way.",
    in_progress: "Work has started.",
    completed: "Job completed. Payment captured and the mechanic payout recorded.",
  };
  await addEvent(id, action, notes[action] ?? action, user.id);

  const customerNotes: Record<string, string> = {
    accepted: "Your mechanic accepted the visit.",
    declined: "Your mechanic declined. The card hold was released.",
    en_route: "Your mechanic is on the way.",
    in_progress: "Work has started on your car.",
    completed: "Your visit is complete. You can leave a rating.",
  };
  if (customerNotes[action]) {
    const requesterPath = job.requester_kind === "dealership" ? `/dealership/jobs/${id}` : `/customer/jobs/${id}`;
    await notifyUser(job.customer_id, "Zippy Mechanics", customerNotes[action], requesterPath);
  }

  if (action === "completed" && job.mechanic_id) {
    await sql(
      "update mechanic_profiles set jobs_completed = jobs_completed + 1, updated_at = now() where user_id = $1",
      [job.mechanic_id],
    );
  }
  return Response.json({ ok: true });
}
