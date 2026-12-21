import { isResponse, requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { appOrigin, getStripe, refreshConnectAccount, stripeConfigured } from "@/lib/payments";

export async function GET() {
  const user = await requireUser(["mechanic"]);
  if (isResponse(user)) return user;
  const enabled = stripeConfigured() ? await refreshConnectAccount(user.id) : false;
  const rows = await sql<{ stripe_account_id: string; stripe_charges_enabled: boolean }>(
    "select stripe_account_id, stripe_charges_enabled from mechanic_profiles where user_id = $1",
    [user.id],
  );
  return Response.json({
    configured: stripeConfigured(),
    accountId: rows[0]?.stripe_account_id ?? "",
    chargesEnabled: enabled || Boolean(rows[0]?.stripe_charges_enabled),
  });
}

export async function POST(request: Request) {
  const user = await requireUser(["mechanic"]);
  if (isResponse(user)) return user;
  if (!stripeConfigured()) {
    return Response.json({
      mode: "demo",
      message: "Stripe keys are not set. Demo payouts stay on until STRIPE_SECRET_KEY and the publishable key are added.",
    });
  }

  const stripe = getStripe();
  const rows = await sql<{ stripe_account_id: string }>(
    "select stripe_account_id from mechanic_profiles where user_id = $1",
    [user.id],
  );
  let accountId = rows[0]?.stripe_account_id ?? "";
  if (!accountId) {
    const account = await stripe.accounts.create({
      type: "express",
      country: "US",
      email: user.email,
      capabilities: {
        card_payments: { requested: true },
        transfers: { requested: true },
      },
      business_type: "individual",
      metadata: { mechanicId: user.id },
    });
    accountId = account.id;
    await sql("update mechanic_profiles set stripe_account_id = $2, updated_at = now() where user_id = $1", [
      user.id,
      accountId,
    ]);
  }

  const origin = appOrigin(request);
  const link = await stripe.accountLinks.create({
    account: accountId,
    refresh_url: `${origin}/mechanic/payouts`,
    return_url: `${origin}/mechanic/payouts?returned=1`,
    type: "account_onboarding",
  });
  return Response.json({ mode: "stripe", url: link.url });
}
