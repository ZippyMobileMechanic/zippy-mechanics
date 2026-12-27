import { isResponse, requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { getStripe, stripeConfigured } from "@/lib/payments";
import { markCheckoutSessionPaid } from "@/lib/payment-flow";

/**
 * After Stripe Checkout redirects back, check the session with Stripe and mark the payer's jobs paid if it is paid.
 * The webhook does the same; this just avoids waiting for it. Only the payer who owns the jobs can trigger it.
 */
export async function POST(request: Request) {
  const user = await requireUser(["customer", "dealership", "fleet", "insurer"]);
  if (isResponse(user)) return user;
  if (!stripeConfigured()) return Response.json({ error: "Card payments are not on." }, { status: 400 });
  const body = (await request.json().catch(() => null)) as { sessionId?: string } | null;
  const sessionId = String(body?.sessionId ?? "");
  if (!/^cs_[A-Za-z0-9_]+$/.test(sessionId)) return Response.json({ error: "Unknown checkout." }, { status: 400 });
  const owned = await sql<{ id: string }>("select id from jobs where stripe_checkout_session_id = $1 and customer_id = $2", [sessionId, user.id]);
  if (owned.length === 0) return Response.json({ error: "Unknown checkout." }, { status: 404 });
  const session = await getStripe().checkout.sessions.retrieve(sessionId);
  const changed = await markCheckoutSessionPaid(session);
  return Response.json({ ok: true, paid: session.payment_status === "paid", jobsMarkedPaid: changed });
}
