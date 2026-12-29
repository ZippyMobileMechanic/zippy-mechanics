import { BATCH_AMOUNT_SQL, batchPaymentFilter } from "@/lib/in-person-quotes";
import { isResponse, requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { CARD_COMING_SOON, stripeConfigured } from "@/lib/payments";
import { createCheckoutSession } from "@/lib/payment-flow";

/** Start Stripe Checkout for every unpaid vehicle in a dealership request. Card money goes to the owner's Stripe account. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireUser(["dealership"]);
  if (isResponse(user)) return user;
  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return Response.json({ error: "Request not found." }, { status: 404 });
  if (!stripeConfigured()) return Response.json({ mode: "unavailable", message: CARD_COMING_SOON });
  const jobs = await sql<{ id: string; quote_total_cents: number }>(
    "select id, " + BATCH_AMOUNT_SQL + " from jobs where fleet_batch_id = $1 and customer_id = $2 and requester_kind = 'dealership' and " + batchPaymentFilter() + " and payment_status in ('unpaid', 'stripe_requires_payment')",
    [id, user.id],
  );
  if (jobs.length === 0) return Response.json({ error: "Nothing in this request is waiting for payment." }, { status: 400 });
  try {
    const result = await createCheckoutSession(request, { kind: "batch", batchId: id, requesterKind: "dealership" }, jobs, "/dealership/pay/" + id, "/dealership/pay/" + id);
    if ("error" in result) return Response.json({ mode: "unavailable", message: result.error });
    return Response.json({ mode: "stripe", url: result.url });
  } catch (error) {
    console.error("stripe checkout failed", error instanceof Error ? error.message : error);
    return Response.json({ error: "Card checkout is not available right now. Scan to pay or use Cash App." }, { status: 502 });
  }
}
