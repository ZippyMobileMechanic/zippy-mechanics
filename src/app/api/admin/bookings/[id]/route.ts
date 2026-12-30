import { sql, withTransaction } from "@/lib/db";
import { addEvent, getJob } from "@/lib/jobs";
import { applyJobSplit } from "@/lib/split";
import { notifyUser } from "@/lib/push";
import { currentDesk, isDeskResponse, requireDesk } from "@/lib/staff";
import { ensureOwnerMechanic, isOwnerMechanic } from "@/lib/owner-mechanic";
import { currentUser } from "@/lib/auth";
import { isAuthorized } from "@/lib/payments";
import { requesterJobPath } from "@/lib/routes";
import { notifyMechanicAssigned } from "@/lib/notify-email";

const ASSIGNABLE = ["requested", "accepted"];

async function assignToOwner(id: string, ownerId: string, actor: string, expectedMechanic?: string | null, checkExpected = false, unassignedOnly = false): Promise<Response> {
  await ensureOwnerMechanic(ownerId);
  const result = await withTransaction(async (tx) => {
    const rows = await tx<{ status: string; payment_status: string; mechanic_id: string | null; is_in_person_quote: boolean; payout_paid_at: string | null }>(
      "select status, payment_status, mechanic_id, is_in_person_quote, payout_paid_at from jobs where id = $1 for update",
      [id],
    );
    const job = rows[0];
    if (!job) return { error: Response.json({ error: "Booking not found." }, { status: 404 }) };
    if (!ASSIGNABLE.includes(job.status)) {
      return { error: Response.json({ error: "Only bookings that are requested or accepted can be assigned." }, { status: 400 }) };
    }
    if (job.payout_paid_at) {
      return { error: Response.json({ error: "This job has already been paid out to a mechanic." }, { status: 400 }) };
    }
    if (checkExpected && (job.mechanic_id ?? null) !== (expectedMechanic ?? null)) {
      return { error: Response.json({ error: "This job's mechanic just changed. Refresh and try again." }, { status: 409 }) };
    }
    if (unassignedOnly && job.mechanic_id && job.mechanic_id !== ownerId) {
      return { error: Response.json({ error: "This job already has a mechanic. You can only take unassigned jobs." }, { status: 409 }) };
    }
    const profile = await tx<{ display_name: string; status: string }>(

      "select coalesce(nullif(trim(u.name), ''), 'Zippy Mobile Mechanic') as display_name, p.status from mechanic_profiles p join users u on u.id = p.user_id where p.user_id = $1 and (u.role = 'admin' or (u.role = 'staff' and exists ( select 1 from staff_members sm where sm.user_id = u.id and sm.status = 'active'             and sm.staff_role in ('admin', 'account_manager', 'sales_manager'))))",
      [ownerId],
    );
    if (profile[0]?.status !== "approved") {
      return { error: Response.json({ error: "Choose an approved mechanic." }, { status: 400 }) };
    }
    const ready = Boolean(job.is_in_person_quote) || isAuthorized(job.payment_status);
    if (job.mechanic_id === ownerId && (job.status !== "requested" || !ready)) {
      return { changed: false };
    }
    const status = job.status === "requested" && ready ? "accepted" : job.status;
    await tx(
      "update jobs set mechanic_id = $2, status = $3, mechanic_payout_cents = 0, updated_at = now() where id = $1",
      [id, ownerId, status],
    );
    await tx(
      "insert into job_events (id, job_id, status, note, actor_id) values ($1, $2, 'assigned', $3, $4)",
      [crypto.randomUUID(), id, `${profile[0].display_name} from Zippy Mobile Mechanic is assigned to this booking.`, actor],
    );
    return { changed: true, previous: job.mechanic_id, name: profile[0].display_name };
  });
  if (result.error) return result.error;
  await applyJobSplit(id, ownerId);
  if (result.changed) {
    notifyMechanicAssigned(id, ownerId);
    const job = await getJob(id);
    if (job) {
      await notifyUser(job.customer_id, "Zippy Mechanics", `${result.name} from Zippy Mobile Mechanic is assigned to your visit.`, requesterJobPath(job.requester_kind, id)).catch(() => undefined);
      if (result.previous && result.previous !== ownerId) {
        await notifyUser(result.previous, "Booking reassigned", "Zippy reassigned a booking.", "/mechanic").catch(() => undefined);
      }
    }
  }
  return Response.json({ ok: true });
}

/**
 * Owner, Admin and Account Manager: assign or reassign a mechanic on an open booking, or cancel a booking
 * that is still waiting (requested). Cancelling releases an uncaptured payment hold the same way a customer cancel does.
 * The owner and any active staff member can take a job themselves.
 */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const peek = (await request.clone().json().catch(() => null)) as { action?: string; expectedMechanicId?: string | null } | null;
  if (peek?.action === "take") {
    const user = await currentUser();
    if (!user) return Response.json({ error: "Sign in to continue." }, { status: 401 });
    const desk = await currentDesk();
    if (!desk || (user.role !== "admin" && user.role !== "staff")) {
      return Response.json({ error: "Only the owner and active Zippy staff can take jobs here." }, { status: 403 });
    }
    const { id } = await context.params;
    if (!/^[0-9a-f-]{36}$/i.test(id)) return Response.json({ error: "Booking not found." }, { status: 404 });
    return assignToOwner(
      id,
      user.id,
      user.id,
      peek.expectedMechanicId ?? null,
      Object.prototype.hasOwnProperty.call(peek, "expectedMechanicId"),
      user.role === "staff",
    );
  }
  const access = await requireDesk("bookings_edit");
  if (isDeskResponse(access)) return access;
  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return Response.json({ error: "Booking not found." }, { status: 404 });
  const actor = access.user.id;

  const job = await getJob(id);
  if (!job) return Response.json({ error: "Booking not found." }, { status: 404 });
  const body = ((await request.json().catch(() => null)) ?? {}) as { action?: string; mechanicId?: string };

  if (body.action === "assign") {
    const mechanicId = String(body.mechanicId ?? "");
    if (!/^[0-9a-f-]{36}$/i.test(mechanicId)) return Response.json({ error: "Choose a mechanic." }, { status: 400 });
    if (!ASSIGNABLE.includes(job.status)) {
      return Response.json({ error: "Only bookings that are requested or accepted can be assigned." }, { status: 400 });
    }
    if (await isOwnerMechanic(mechanicId)) return assignToOwner(id, mechanicId, actor);
    const mech = await sql<{ status: string; display_name: string }>(
      "select status, display_name from mechanic_profiles where user_id = $1",
      [mechanicId],
    );
    if (mech[0]?.status !== "approved") return Response.json({ error: "Choose an approved mechanic." }, { status: 400 });
    const updated = await sql<{ id: string }>(
      "update jobs set mechanic_id = $2, updated_at = now() where id = $1 and status in ('requested', 'accepted') and payout_paid_at is null returning id",
      [id, mechanicId],
    );
    if (!updated[0]) return Response.json({ error: "Only bookings that are requested or accepted and not paid out can be assigned." }, { status: 400 });
    await applyJobSplit(id, mechanicId);
    await addEvent(id, "assigned", `Zippy staff assigned ${mech[0].display_name} to this booking.`, actor);
    await notifyUser(mechanicId, "New booking assigned", "Zippy assigned you a booking.", "/mechanic");
    if (job.mechanic_id !== mechanicId) notifyMechanicAssigned(id, mechanicId);
    return Response.json({ ok: true });
  }

  if (body.action === "cancel") {
    if (job.status !== "requested") {
      return Response.json({ error: "Only bookings that are still waiting (requested) can be cancelled here." }, { status: 400 });
    }
    await sql("update jobs set status = 'cancelled', updated_at = now() where id = $1", [id]);
    // Release an uncaptured hold. Captured card payments are left for the owner to refund.
    await sql(
      `update jobs set payment_status = case payment_status
          when 'mock_authorized' then 'mock_refunded'
          when 'zelle_authorized' then 'zelle_refunded'
          when 'zelle_pending' then 'zelle_refunded'
          when 'cashapp_pending' then 'cashapp_refunded'
          when 'cashapp_authorized' then 'cashapp_refunded'
          when 'stripe_requires_payment' then 'mock_refunded'
          when 'unpaid' then 'unpaid'
          else payment_status end, updated_at = now()
       where id = $1`,
      [id],
    );
    await addEvent(id, "cancelled", "Zippy staff cancelled this booking.", actor);
    await notifyUser(job.customer_id, "Booking cancelled", "Zippy Mechanics cancelled your booking request.", "/customer");
    return Response.json({ ok: true });
  }

  return Response.json({ error: "Unknown action." }, { status: 400 });
}
