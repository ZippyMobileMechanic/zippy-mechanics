import { isDeskResponse, requireDesk } from "@/lib/staff";
import { sql } from "@/lib/db";
import { confirmReportedPayment, rejectReportedPayment } from "@/lib/payment-flow";
import { walletRecipient } from "@/lib/payments";

/** Owner: Zelle / Cash App payments customers and businesses reported as sent, waiting for confirmation. */
export async function GET() {
  const user = await requireDesk("finance");
  if (isDeskResponse(user)) return user;
  const pending = await sql(
    `select j.id, j.payment_status, j.payment_provider, j.payment_reference, j.payment_reported_at, j.quote_total_cents,
            j.service_type, j.requester_kind, j.status, j.vehicle_year, j.vehicle_make, j.vehicle_model,
            j.is_emergency, j.is_inspection, j.is_key_programming, j.is_towing, j.fleet_batch_id,
            c.name as customer_name, c.email as customer_email, m.display_name as mechanic_name,
            coalesce(nullif(j.dealership_name, ''), nullif(j.fleet_company_name, ''), nullif(j.insurer_company_name, '')) as business_name
     from jobs j
     join users c on c.id = j.customer_id
     left join mechanic_profiles m on m.user_id = j.mechanic_id
     where j.payment_status in ('zelle_pending', 'cashapp_pending')
     order by j.payment_reported_at asc nulls last`,
  );
  const recent = await sql(
    `select j.id, j.payment_status, j.payment_provider, j.payment_reference, j.payment_confirmed_at, j.quote_total_cents,
            c.name as customer_name, j.requester_kind
     from jobs j join users c on c.id = j.customer_id
     where j.payment_confirmed_at is not null and j.payment_provider in ('zelle', 'cashapp', 'stripe')
     order by j.payment_confirmed_at desc limit 20`,
  );
  return Response.json({
    pending,
    recent,
    zelleRecipient: walletRecipient("zelle"),
    cashAppCashtag: walletRecipient("cashapp"),
  });
}

export async function POST(request: Request) {
  const user = await requireDesk("finance");
  if (isDeskResponse(user)) return user;
  const body = (await request.json().catch(() => null)) as { jobId?: string; action?: string } | null;
  const jobId = String(body?.jobId ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(jobId)) return Response.json({ error: "Payment not found." }, { status: 404 });
  if (body?.action === "confirm") {
    const ok = await confirmReportedPayment(jobId, user.user.id);
    if (!ok) return Response.json({ error: "That payment is not waiting for confirmation." }, { status: 400 });
    return Response.json({ ok: true });
  }
  if (body?.action === "not_received") {
    const ok = await rejectReportedPayment(jobId, user.user.id);
    if (!ok) return Response.json({ error: "That payment is not waiting for confirmation." }, { status: 400 });
    return Response.json({ ok: true });
  }
  return Response.json({ error: "Unknown action." }, { status: 400 });
}
