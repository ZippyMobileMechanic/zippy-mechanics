import { sql } from "@/lib/db";
import { addEvent, getJob } from "@/lib/jobs";
import { applyJobSplit } from "@/lib/split";
import { notifyUser } from "@/lib/push";
import { isDeskResponse, requireDesk } from "@/lib/staff";

const ASSIGNABLE = ["requested", "accepted"];

/**
 * Owner, Admin and Account Manager: assign or reassign a mechanic on an open booking, or cancel a booking
 * that is still waiting (requested). Cancelling releases an uncaptured payment hold the same way a customer cancel does.
 */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const access = await requireDesk("bookings_edit");
  if (isDeskResponse(access)) return access;
  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return Response.json({ error: "Booking not found." }, { status: 404 });
  const job = await getJob(id);
  if (!job) return Response.json({ error: "Booking not found." }, { status: 404 });
  const body = ((await request.json().catch(() => null)) ?? {}) as { action?: string; mechanicId?: string };
  const actor = access.user.id;

  if (body.action === "assign") {
    const mechanicId = String(body.mechanicId ?? "");
    if (!/^[0-9a-f-]{36}$/i.test(mechanicId)) return Response.json({ error: "Choose a mechanic." }, { status: 400 });
    if (!ASSIGNABLE.includes(job.status)) {
      return Response.json({ error: "Only bookings that are requested or accepted can be assigned." }, { status: 400 });
    }
    const mech = await sql<{ status: string; display_name: string }>(
      "select status, display_name from mechanic_profiles where user_id = $1",
      [mechanicId],
    );
    if (mech[0]?.status !== "approved") return Response.json({ error: "Choose an approved mechanic." }, { status: 400 });
    await sql("update jobs set mechanic_id = $2, updated_at = now() where id = $1", [id, mechanicId]);
    await applyJobSplit(id, mechanicId);
    await addEvent(id, "assigned", `Zippy staff assigned ${mech[0].display_name} to this booking.`, actor);
    await notifyUser(mechanicId, "New booking assigned", "Zippy assigned you a booking.", "/mechanic");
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
