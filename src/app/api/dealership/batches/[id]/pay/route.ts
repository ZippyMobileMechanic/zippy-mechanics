import { batchPaymentFilter } from "@/lib/in-person-quotes";
import { isResponse, requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { CARD_COMING_SOON } from "@/lib/payments";
import { reportWalletPayment, type PayableJob } from "@/lib/payment-flow";

/** Report a Zelle or Cash App payment sent to Zippy for every unpaid vehicle job in a dealership request. Owner confirms receipt. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireUser(["dealership"]);
  if (isResponse(user)) return user;
  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return Response.json({ error: "Request not found." }, { status: 404 });
  const body = (await request.json().catch(() => null)) as { method?: string; payerHandle?: string } | null;
  if (body?.method !== "zelle" && body?.method !== "cashapp") {
    return Response.json({ error: CARD_COMING_SOON }, { status: 400 });
  }
  const method = body.method;
  const handle = String(body?.payerHandle ?? "").trim().slice(0, 80);
  if (method === "zelle" && handle.length < 5) return Response.json({ error: "Enter the name, email or phone you paid from." }, { status: 400 });
  const cashTag = handle.replace(/^\$/, "");
  if (method === "cashapp" && !/^[A-Za-z][A-Za-z0-9_]{1,}$/.test(cashTag)) {
    return Response.json({ error: "Enter a Cash App $cashtag, such as $YourName." }, { status: 400 });
  }
  const reference = method === "cashapp" ? "$" + cashTag : handle;

  const jobs = await sql<PayableJob>(
    "select id, customer_id, mechanic_id, status, payment_status, requester_kind, is_emergency, is_inspection, is_in_person_quote, in_person_quote_status from jobs where fleet_batch_id = $1 and customer_id = $2 and requester_kind = 'dealership' and " + batchPaymentFilter() + " and payment_status in ('unpaid', 'stripe_requires_payment')",
    [id, user.id],
  );
  if (jobs.length === 0) return Response.json({ error: "Nothing in this request is waiting for payment." }, { status: 400 });

  for (const job of jobs) {
    await reportWalletPayment(job, method, reference, user.id, " (dealership request)");
  }
  return Response.json({ ok: true, paidJobs: jobs.length, paymentStatus: method + "_pending" });
}
