import { isDeskResponse, requireDesk } from "@/lib/staff";
import { sql } from "@/lib/db";
import { confirmReportedPayment, rejectReportedPayment } from "@/lib/payment-flow";
import { markPartsQuotePaid } from "@/lib/service-mode";
import { addEvent, getJob } from "@/lib/jobs";
import { notifyUser } from "@/lib/push";
import { requesterJobPath } from "@/lib/routes";
import { walletRecipient } from "@/lib/payments";
import { notifyPaymentReceived } from "@/lib/notify-email";

/** Owner: Zelle / Cash App payments customers and businesses reported as sent, waiting for confirmation. */
export async function GET() {
  const user = await requireDesk("finance");
  if (isDeskResponse(user)) return user;
  const pending = await sql(
    `select j.id, j.payment_status, j.payment_provider, j.payment_reference, j.payment_reported_at, case when j.is_in_person_quote then j.quote_labor_cents + j.quote_travel_cents else j.quote_total_cents end as quote_total_cents,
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
    `select j.id, j.payment_status, j.payment_provider, j.payment_reference, j.payment_confirmed_at, case when j.is_in_person_quote then j.quote_labor_cents + j.quote_travel_cents else j.quote_total_cents end as quote_total_cents,
            c.name as customer_name, j.requester_kind
     from jobs j join users c on c.id = j.customer_id
     where j.payment_confirmed_at is not null and j.payment_provider in ('zelle', 'cashapp', 'stripe')
     order by j.payment_confirmed_at desc limit 20`,
  );
  // Parts quote payments (Service mode) reported by Zelle / Cash App.
  const partsPending = await sql<Record<string, unknown>>(
    `select j.id, sm.parts_payment_status as payment_status, sm.parts_payment_provider as payment_provider,
            sm.parts_payment_reference as payment_reference, sm.parts_payment_reported_at as payment_reported_at,
            sm.quote_customer_cents as quote_total_cents, j.service_type, j.requester_kind, j.status, j.vehicle_year, j.vehicle_make, j.vehicle_model,
            j.is_emergency, j.is_inspection, j.is_key_programming, j.is_towing,
            c.name as customer_name, c.email as customer_email, m.display_name as mechanic_name,
            coalesce(nullif(j.dealership_name, ''), nullif(j.fleet_company_name, ''), nullif(j.insurer_company_name, '')) as business_name,
            'parts' as kind
     from job_service_mode sm
     join jobs j on j.id = sm.job_id
     join users c on c.id = j.customer_id
     left join mechanic_profiles m on m.user_id = j.mechanic_id
     where sm.parts_payment_status in ('zelle_pending', 'cashapp_pending')
     order by sm.parts_payment_reported_at asc nulls last`,
  ).catch(() => []);
  return Response.json({
    pending: [...(pending as Record<string, unknown>[]).map((p) => ({ ...p, kind: "job" })), ...partsPending],
    recent,
    zelleRecipient: walletRecipient("zelle"),
    cashAppCashtag: walletRecipient("cashapp"),
  });
}

export async function POST(request: Request) {
  const user = await requireDesk("finance");
  if (isDeskResponse(user)) return user;
  const body = (await request.json().catch(() => null)) as { jobId?: string; action?: string; kind?: string } | null;
  if (body?.kind === "parts") {
    const jobId = String(body.jobId ?? "");
    if (!/^[0-9a-f-]{36}$/i.test(jobId)) return Response.json({ error: "Payment not found." }, { status: 404 });
    const job = await getJob(jobId);
    if (!job) return Response.json({ error: "Payment not found." }, { status: 404 });
    if (body.action === "confirm") {
      const rows = await sql<{ parts_payment_provider: string }>(
        "select parts_payment_provider from job_service_mode where job_id = $1 and parts_payment_status in ('zelle_pending', 'cashapp_pending')",
        [jobId],
      );
      if (!rows[0]) return Response.json({ error: "That payment is not waiting for confirmation." }, { status: 400 });
      const provider = rows[0].parts_payment_provider === "cashapp" ? "cashapp" : "zelle";
      const ok = await markPartsQuotePaid(jobId, provider, user.user.id);
      if (!ok) return Response.json({ error: "That payment is not waiting for confirmation." }, { status: 400 });
      notifyPaymentReceived([jobId], provider === "cashapp" ? "Cash App" : "Scan to pay", { parts: true });
      const label = provider === "cashapp" ? "Cash App" : "Zelle";
      await addEvent(jobId, "parts_payment_confirmed", `Zippy confirmed receipt of the ${provider === "cashapp" ? "Cash App" : "Scan to pay"} parts payment. Paid – Zippy buys the parts.`, user.user.id);
      if (job.mechanic_id) await notifyUser(job.mechanic_id, "Parts paid – Zippy buys the parts", "Zippy confirmed the customer's parts payment. Zippy buys the parts after the customer pays. You never pay for parts.", "/mechanic/jobs/" + jobId + "/service").catch(() => undefined);
      const customerLabel = provider === "cashapp" ? "Cash App" : "Scan to pay";
      await notifyUser(job.customer_id, "Parts payment confirmed", `Zippy confirmed your ${customerLabel} parts payment.`, requesterJobPath(job.requester_kind, jobId)).catch(() => undefined);
      return Response.json({ ok: true });
    }
    if (body.action === "not_received") {
      const rows = await sql<{ job_id: string }>(
        `update job_service_mode set parts_payment_status = 'unpaid', parts_payment_provider = '', parts_payment_reference = '', parts_payment_reported_at = null, updated_at = now()
         where job_id = $1 and parts_payment_status in ('zelle_pending', 'cashapp_pending') returning job_id`,
        [jobId],
      );
      if (!rows[0]) return Response.json({ error: "That payment is not waiting for confirmation." }, { status: 400 });
      await addEvent(jobId, "parts_payment_not_received", "Zippy could not find the reported parts payment. The parts are waiting for payment again.", user.user.id);
      await notifyUser(job.customer_id, "Parts payment not received", "Zippy could not find your reported parts payment. Please pay Zippy and report it again.", requesterJobPath(job.requester_kind, jobId)).catch(() => undefined);
      return Response.json({ ok: true });
    }
    return Response.json({ error: "Unknown action." }, { status: 400 });
  }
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
