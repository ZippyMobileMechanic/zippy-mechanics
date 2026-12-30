import { getServiceMode, partsQuoteStatus, serviceParts } from "@/lib/service-mode";
import { syncMechanicBonuses } from "@/lib/bonuses";
import { applyJobSplit } from "@/lib/split";
import { withinAvailability } from "@/lib/sidejobs";
import type { Availability } from "@/lib/catalog";
import { isResponse, requireJobWorker } from "@/lib/auth";
import { sql } from "@/lib/db";
import { addEvent, getJob, mechanicCanSeeJob } from "@/lib/jobs";
import { missingSlots, photoList } from "@/lib/inspection";
import { requesterJobPath } from "@/lib/routes";
import { capturedStatus, getStripe, isAuthorized, releasedStatus, stripeConfigured } from "@/lib/payments";
import { notifyUser } from "@/lib/push";
import { syncCustomerPoints } from "@/lib/loyalty";
import { AGREEMENT_REQUIRED_MESSAGE, hasSignedAgreement } from "@/lib/agreement";
import { notifyMechanicAssigned } from "@/lib/notify-email";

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
    job.payment_status === "zelle_pending" ||
    job.payment_status === "cashapp_pending" ||
    job.payment_status === "stripe_requires_payment" ||
    job.payment_status === "reward_covered"
  ) {
    await sql("update jobs set payment_status = $2, updated_at = now() where id = $1", [
      job.id,
      job.payment_status === "reward_covered"
        ? "reward_released"
        : releasedStatus(job.payment_status === "unpaid" || job.payment_status === "stripe_requires_payment" ? "mock_authorized" : job.payment_status),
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
  const user = await requireJobWorker(["customer", "dealership", "fleet", "insurer"]);
  if (isResponse(user)) return user;
  // Contractors must sign the current Independent Contractor Agreement before accepting jobs.
  if (user.role === "mechanic") {
    const peek = (await request.clone().json().catch(() => null)) as { action?: string } | null;
    if (peek?.action === "accepted" && !(await hasSignedAgreement(user.id))) {
      return Response.json({ error: AGREEMENT_REQUIRED_MESSAGE, agreementRequired: true }, { status: 403 });
    }
  }
  const { id } = await context.params;
  const job = await getJob(id);
  if (!job || !(await mechanicCanSeeJob(user, job))) return Response.json({ error: "Job not found." }, { status: 404 });

  const body = (await request.json().catch(() => null)) as { action?: string } | null;
  const action = body?.action ?? "";
  const paymentJob = job as typeof job & { payment_provider?: string; stripe_payment_intent_id?: string };

  if (user.role === "customer" || user.role === "dealership" || user.role === "fleet" || user.role === "insurer") {
    const unapprovedVisit = Boolean(job.is_in_person_quote)
      && ["accepted", "en_route"].includes(job.status)
      && job.in_person_quote_status !== "approved"
      && job.payment_status === "unpaid";
    if (action !== "cancel" || (job.status !== "requested" && !unapprovedVisit)) {
      return Response.json({ error: "You can cancel only while the request is waiting." }, { status: 400 });
    }
    await sql("update jobs set status = 'cancelled', updated_at = now() where id = $1", [id]);
    await releaseHold(paymentJob);
    await addEvent(id, "cancelled", "The requester cancelled. Any card hold was released.", user.id);
    if (job.mechanic_id && (isAuthorized(job.payment_status) || job.is_in_person_quote)) {
      await notifyUser(job.mechanic_id, "Visit cancelled", "The requester cancelled a requested visit.", `/mechanic`);
    }
    // A cancelled reward visit returns its points.
    if (job.requester_kind === "customer") await syncCustomerPoints(job.customer_id).catch(() => undefined);
    return Response.json({ ok: true });
  }

  // The owner and staff work only jobs assigned to their own account.
  if ((user.role === "admin" || user.role === "staff")) {
    if (job.mechanic_id !== user.id) return Response.json({ error: "Job not found." }, { status: 404 });
    if (action === "declined") {
      return Response.json({ error: "Assign this job to another mechanic from the owner desk instead." }, { status: 400 });
    }
    if (job.status !== "requested" && ["en_route", "in_progress", "completed"].includes(action) && !isAuthorized(job.payment_status)) {
      const quoteVisit = Boolean(job.is_in_person_quote) && action === "en_route";
      if (!quoteVisit) return Response.json({ error: "This visit is still waiting for payment." }, { status: 400 });
    }
    if (action === "completed" && job.is_inspection) {
      return Response.json({ error: "Submit the photo report from the checklist to complete this inspection." }, { status: 400 });
    }
    if (action === "completed" && !job.is_inspection && !job.scanned_vin) {
      return Response.json({ error: "Scan the vehicle's VIN barcode before completing work." }, { status: 400 });
    }
  }

  // Unclaimed emergency roadside job: first nearby mechanic to accept gets it; a decline only hides it for that mechanic.
  const specialtyOpen = Boolean(job.is_key_programming || job.is_towing);
  if ((job.is_emergency || job.is_inspection || specialtyOpen) && !job.mechanic_id && job.status === "requested") {
    if (action === "declined") {
      await addEvent(id, "passed", job.is_inspection ? "A nearby mechanic passed on this inspection request." : "A nearby mechanic passed on this emergency request.", user.id);
      return Response.json({ ok: true });
    }
    if (action !== "accepted") return Response.json({ error: "Accept the request first." }, { status: 400 });
    // Key Programming and Towing are quote-on-request: technicians can accept before a price is set.
    if (!specialtyOpen && !isAuthorized(job.payment_status)) return Response.json({ error: "This visit is still waiting for payment." }, { status: 400 });
    if (specialtyOpen) {
      const offer = await sql<{ skills: string[]; status: string }>("select skills, status from mechanic_profiles where user_id = $1", [user.id]);
      const skills = Array.isArray(offer[0]?.skills) ? offer[0]!.skills : [];
      if (offer[0]?.status !== "approved" || !skills.includes(job.service_type)) {
        return Response.json({ error: "Only approved technicians who offer this service can accept it." }, { status: 403 });
      }
    }
    const tech = await sql<{ is_dealership_tech: boolean; availability: Availability }>(
      "select is_dealership_tech, availability from mechanic_profiles where user_id = $1",
      [user.id],
    );
    if (tech[0]?.is_dealership_tech && !withinAvailability(tech[0].availability, new Date())) {
      return Response.json({ error: "As a dealership technician you can take side jobs only during your side-job windows." }, { status: 400 });
    }
    const claimed = await sql<{ id: string }>(
      "update jobs set mechanic_id = $2, status = 'accepted', updated_at = now() where id = $1 and mechanic_id is null and status = 'requested' returning id",
      [id, user.id],
    );
    if (claimed[0]) await applyJobSplit(id, user.id);
    if (claimed[0]) notifyMechanicAssigned(id, user.id);
    if (!claimed[0]) return Response.json({ error: "Another mechanic already accepted this request." }, { status: 409 });
    await addEvent(id, "accepted", job.is_key_programming ? "Technician accepted the Key Programming request." : job.is_towing ? "Technician accepted the Towing request." : job.is_inspection ? "Mechanic accepted the claim photo inspection." : "Mechanic accepted the emergency roadside request.", user.id);
    await notifyUser(job.customer_id, "Zippy Mechanics", job.is_inspection ? "A mechanic accepted your claim photo inspection." : "A mechanic accepted your emergency roadside request.", requesterJobPath(job.requester_kind, id));
    return Response.json({ ok: true });
  }
  if (user.role === "mechanic" && job.mechanic_id !== user.id) return Response.json({ error: "Job not found." }, { status: 404 });

  // Shared by customer, roadside, dealership, fleet and insurance jobs, whoever works them.
  // In-person quote visits may travel and diagnose first; work on them starts only after payment.
  if (job.status !== "requested" && ["en_route", "in_progress", "completed"].includes(action)) {
    const quoteVisit = Boolean(job.is_in_person_quote) && action === "en_route";
    if (!quoteVisit && !isAuthorized(job.payment_status)) {
      return Response.json({ error: "This visit is still waiting for payment." }, { status: 400 });
    }
    if (action === "in_progress" || action === "completed") {
      const partsStatus = partsQuoteStatus(await getServiceMode(id));
      if (["sent", "approved"].includes(partsStatus)) {
        return Response.json({ error: "The parts quote must be approved and paid, or declined, before work continues." }, { status: 400 });
      }
      if (action === "completed" && partsStatus === "draft") {
        const saved = await serviceParts(id);
        if (saved.length > 0) {
          return Response.json({ error: "Send the saved parts quote and wait for payment, or remove those parts, before completing work." }, { status: 400 });
        }
      }
    }
  }
  const allowed = MECHANIC_NEXT[job.status] ?? [];
  if (!allowed.includes(action)) {
    return Response.json({ error: "That status change is not available." }, { status: 400 });
  }
  if (job.status === "requested" && !job.is_in_person_quote && !isAuthorized(job.payment_status)) {
    return Response.json({ error: "This visit is still waiting for payment." }, { status: 400 });
  }
  if (job.is_in_person_quote && (action === "in_progress" || action === "completed")) {
    if (job.in_person_quote_status !== "approved") {
      return Response.json({ error: "The customer must approve the final quote before work starts." }, { status: 400 });
    }
    if (!isAuthorized(job.payment_status)) {
      return Response.json({ error: "This visit is still waiting for payment." }, { status: 400 });
    }
    const partsStatus = partsQuoteStatus(await getServiceMode(id));
    if (["sent", "approved"].includes(partsStatus)) {
      return Response.json({ error: "The parts quote must be approved and paid, or declined, before work continues." }, { status: 400 });
    }
  }
  // Onsite VIN scan is required before work starts.
  if (action === "in_progress" && !job.scanned_vin) {
    return Response.json({ error: "Scan the vehicle's VIN barcode before starting work." }, { status: 400 });
  }

  if ((user.role === "admin" || user.role === "staff")) {
    const updated = await sql<{ id: string }>(
      "update jobs set status = $1, updated_at = now() where id = $2 and mechanic_id = $3 and status = $4 returning id",
      [action, id, user.id, job.status],
    );
    if (!updated[0]) return Response.json({ error: "This job just changed. Refresh and try again." }, { status: 409 });
  } else {
    await sql("update jobs set status = $1, updated_at = now() where id = $2", [action, id]);
  }
  if (action === "completed" && (user.role === "admin" || user.role === "staff")) await applyJobSplit(id, user.id);
  if (action === "declined") await releaseHold(paymentJob);
  if (action === "completed" && job.is_inspection) {
    const photos = await photoList(id);
    const missing = missingSlots(photos);
    if (missing.length > 0) {
      return Response.json({ error: "Submit the photo report from the checklist. Missing: " + missing.join(", ") + "." }, { status: 400 });
    }
    await sql("update jobs set inspection_submitted_at = coalesce(inspection_submitted_at, now()) where id = $1", [id]);
  }
  if (action === "completed") await captureHold(paymentJob);

  const notes: Record<string, string> = {
    accepted: "Mechanic accepted the job.",
    declined: "Mechanic declined the job. The card hold was released.",
    en_route: "Mechanic is on the way.",
    in_progress: "Work has started.",
    completed: "Job completed. Payment captured and the mechanic payout recorded.",
  };
  await addEvent(id, action, (user.role === "admin" || user.role === "staff") && action === "completed" ? "Job completed by Zippy Mobile Mechanic." : notes[action] ?? action, user.id);

  const customerNotes: Record<string, string> = {
    accepted: "Your mechanic accepted the visit.",
    declined: "Your mechanic declined. The card hold was released.",
    en_route: "Your mechanic is on the way.",
    in_progress: "Work has started on your car.",
    completed: "Your visit is complete. You can leave a rating.",
  };
  if (customerNotes[action]) {
    const requesterPath = requesterJobPath(job.requester_kind, id);
    await notifyUser(job.customer_id, "Zippy Mechanics", customerNotes[action], requesterPath);
  }

  if (action === "completed" && job.mechanic_id) {
    await sql(
      "update mechanic_profiles set jobs_completed = jobs_completed + 1, updated_at = now() where user_id = $1",
      [job.mechanic_id],
    );
  }
  // Award the sign-on bonus right away if this completion reached 100 completed work orders.
  if (action === "completed" && job.mechanic_id) await syncMechanicBonuses(job.mechanic_id);
  // Keep the customer's Zippy Rewards ledger current (earn on completion, return points on cancel/decline).
  if (job.requester_kind === "customer") await syncCustomerPoints(job.customer_id).catch(() => undefined);
  return Response.json({ ok: true });
}
