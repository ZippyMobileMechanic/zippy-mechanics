import { canPayInPersonQuote, inPersonAmountDue } from "@/lib/in-person-quotes";
import { isResponse, requireUser } from "@/lib/auth";
import { getJob } from "@/lib/jobs";
import { CARD_COMING_SOON, stripeConfigured, walletRecipient } from "@/lib/payments";
import { createCheckoutSession, isPayable } from "@/lib/payment-flow";
import { requesterJobPath } from "@/lib/routes";

/** Start Stripe Checkout for one job. Card money goes to the owner's Stripe account (and then the owner's bank). */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireUser(["customer", "dealership", "fleet", "insurer"]);
  if (isResponse(user)) return user;
  const { id } = await context.params;
  const job = await getJob(id);
  if (!job || job.customer_id !== user.id) return Response.json({ error: "Job not found." }, { status: 404 });
  if (job.is_in_person_quote) {
    if (!canPayInPersonQuote(job)) return Response.json({ error: "Approve the mechanic's final quote before paying." }, { status: 400 });
  } else if (job.status !== "requested") return Response.json({ error: "This visit is no longer waiting for payment." }, { status: 400 });
  if (!isPayable(job.payment_status)) {
    return Response.json({ error: "This visit is already paid or waiting for Zippy to confirm the payment." }, { status: 400 });
  }
  const base = {
    cardEnabled: stripeConfigured(),
    zelleRecipient: walletRecipient("zelle"),
    cashAppCashtag: walletRecipient("cashapp"),
  };
  if (!stripeConfigured()) {
    return Response.json({ ...base, mode: "unavailable", message: CARD_COMING_SOON });
  }
  try {
    const result = await createCheckoutSession(
      request,
      { kind: "job", jobId: job.id },
      [job.is_in_person_quote ? { id: job.id, quote_total_cents: inPersonAmountDue(job) } : job],
      requesterJobPath(job.requester_kind, job.id),
      `/pay/${job.id}`,
    );
    if ("error" in result) return Response.json({ ...base, mode: "unavailable", message: result.error });
    return Response.json({ ...base, mode: "stripe", url: result.url });
  } catch (error) {
    console.error("stripe checkout failed", error instanceof Error ? error.message : error);
    return Response.json({ ...base, error: "Card checkout is not available right now. Scan to pay or use Cash App." }, { status: 502 });
  }
}
