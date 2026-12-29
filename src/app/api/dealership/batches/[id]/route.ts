import { canPayInPersonQuote, inPersonAmountDue, type InPersonFields } from "@/lib/in-person-quotes";
import { isResponse, requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { walletRecipient } from "@/lib/payments";
import { platformFeePercent } from "@/lib/fees";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireUser(["dealership"]);
  if (isResponse(user)) return user;
  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return Response.json({ error: "Request not found." }, { status: 404 });
  const jobs = await sql<InPersonFields & {
    id: string;
    status: string;
    payment_status: string;
    service_type: string;
    vehicle_year: number;
    vehicle_make: string;
    vehicle_model: string;
    stock_number: string;
    vin: string;
    quote_total_cents: number;
    platform_fee_cents: number;
    mechanic_payout_cents: number;
    mechanic_name: string | null;
    scheduled_at: string;
  }>(
    "select j.id, j.status, j.payment_status, j.service_type, j.vehicle_year, j.vehicle_make, j.vehicle_model, j.stock_number, j.vin, " +
      "j.quote_total_cents, j.quote_labor_cents, j.quote_travel_cents, j.is_in_person_quote, j.in_person_quote_status, j.platform_fee_cents, j.mechanic_payout_cents, j.scheduled_at, m.display_name as mechanic_name " +
      "from jobs j left join mechanic_profiles m on m.user_id = j.mechanic_id " +
      "where j.fleet_batch_id = $1 and j.customer_id = $2 and j.requester_kind = 'dealership' order by j.created_at",
    [id, user.id],
  );
  if (jobs.length === 0) return Response.json({ error: "Request not found." }, { status: 404 });
  const unpaid = jobs.filter((job) => (job.payment_status === "unpaid" || job.payment_status === "stripe_requires_payment") && (job.is_in_person_quote ? canPayInPersonQuote(job) : job.status === "requested"));
  const pendingCount = jobs.filter((job) => job.payment_status === "zelle_pending" || job.payment_status === "cashapp_pending").length;
  return Response.json({
    batchId: id,
    jobs: jobs.map((job) => job.is_in_person_quote ? { ...job, quote_total_cents: inPersonAmountDue(job) } : job),
    unpaidCount: unpaid.length,
    pendingCount,
    unpaidTotalCents: unpaid.reduce((sum, job) => sum + (job.is_in_person_quote ? inPersonAmountDue(job) : job.quote_total_cents), 0),
    totalCents: jobs.reduce((sum, job) => sum + (job.is_in_person_quote ? inPersonAmountDue(job) : job.quote_total_cents), 0),
    platformFeeCents: jobs.reduce((sum, job) => sum + job.platform_fee_cents, 0),
    mechanicPayoutCents: jobs.reduce((sum, job) => sum + job.mechanic_payout_cents, 0),
    platformFeePercent: platformFeePercent(),
    zelleRecipient: walletRecipient("zelle"),
    cashAppCashtag: walletRecipient("cashapp"),
  });
}
