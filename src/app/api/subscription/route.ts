import { isResponse, requireUser } from "@/lib/auth";
import { SUBSCRIPTION_PRICE_CENTS } from "@/lib/pricing";
import { activeSubscription, startSubscription } from "@/lib/subscription";
import { walletRecipient } from "@/lib/payments";
import { PLAN_LABOR_ALLOWANCE_CENTS, planLaborRemainingCents, planLaborUsedCents } from "@/lib/plan-allowance";

export async function GET() {
  const user = await requireUser(["customer"]);
  if (isResponse(user)) return user;
  const subscription = await activeSubscription(user.id);
  return Response.json({
    priceCents: SUBSCRIPTION_PRICE_CENTS,
    subscription,
    planAllowance: subscription
      ? {
          allowanceCents: PLAN_LABOR_ALLOWANCE_CENTS,
          usedCents: await planLaborUsedCents(user.id, subscription),
          remainingCents: await planLaborRemainingCents(user.id, subscription),
        }
      : null,
    zelleRecipient: walletRecipient("zelle"),
    cashAppCashtag: walletRecipient("cashapp"),
  });
}

export async function POST(request: Request) {
  const user = await requireUser(["customer"]);
  if (isResponse(user)) return user;
  const body = (await request.json().catch(() => null)) as {
    method?: string;
    cardNumber?: string;
    payerHandle?: string;
  } | null;
  const method = body?.method === "zelle" || body?.method === "cashapp" ? body.method : "card";

  let provider = "mock";
  let reference = "";
  if (method === "zelle") {
    reference = String(body?.payerHandle ?? "").trim().slice(0, 80);
    if (reference.length < 5) {
      return Response.json({ error: "Enter the Zelle email or phone you paid from." }, { status: 400 });
    }
    provider = "zelle";
  } else if (method === "cashapp") {
    const cashTag = String(body?.payerHandle ?? "").trim().replace(/^\$/, "");
    if (!/^[A-Za-z][A-Za-z0-9_]{1,}$/.test(cashTag)) {
      return Response.json({ error: "Enter a Cash App $cashtag, such as $YourName." }, { status: 400 });
    }
    reference = `$${cashTag}`;
    provider = "cashapp";
  } else {
    const digits = String(body?.cardNumber ?? "").replace(/\D/g, "");
    if (digits.length < 12 || digits.length > 19) {
      return Response.json({ error: "Enter a demo card number. No real card is charged." }, { status: 400 });
    }
    reference = digits.slice(-4);
    provider = "mock";
  }

  const subscription = await startSubscription({ userId: user.id, provider, reference });
  return Response.json({ ok: true, subscription, priceCents: SUBSCRIPTION_PRICE_CENTS });
}
