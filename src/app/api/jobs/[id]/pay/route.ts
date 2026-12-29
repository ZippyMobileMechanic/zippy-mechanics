import { canPayInPersonQuote } from "@/lib/in-person-quotes";
import { isResponse, requireUser } from "@/lib/auth";
import { getJob } from "@/lib/jobs";
import { CARD_COMING_SOON } from "@/lib/payments";
import { isPayable, reportWalletPayment } from "@/lib/payment-flow";

type PayBody = {
  method?: string;
  payerHandle?: string;
};

/**
 * Payer reports a Zelle or Cash App payment sent to Zippy. The job becomes "Payment pending owner confirmation".
 * Card payments go through Stripe Checkout (/checkout) and are confirmed by the Stripe webhook.
 */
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

  const body = (await request.json().catch(() => null)) as PayBody | null;
  if (body?.method !== "zelle" && body?.method !== "cashapp") {
    return Response.json({ error: CARD_COMING_SOON }, { status: 400 });
  }
  const method = body.method;
  const handle = String(body?.payerHandle ?? "").trim().slice(0, 80);
  if (method === "zelle" && handle.length < 5) {
    return Response.json({ error: "Enter the name, email or phone you paid from." }, { status: 400 });
  }
  const cashTag = handle.replace(/^\$/, "");
  if (method === "cashapp" && !/^[A-Za-z][A-Za-z0-9_]{1,}$/.test(cashTag)) {
    return Response.json({ error: "Enter a Cash App $cashtag, such as $YourName." }, { status: 400 });
  }
  const reference = method === "cashapp" ? `$${cashTag}` : handle;
  await reportWalletPayment(job, method, reference, user.id);
  return Response.json({ ok: true, paymentStatus: method + "_pending" });
}
