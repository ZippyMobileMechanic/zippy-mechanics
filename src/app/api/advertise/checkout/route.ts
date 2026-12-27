import { burstLimited, clientIp, hashIp } from "@/lib/support";
import { createAdOrder, publicAdOrder, recentAdOrdersFromIp, validateAdCheckout } from "@/lib/ads";

export const dynamic = "force-dynamic";

/** Create a paid advertising order. The buyer then pays by Scan to pay with the order number in the note. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return Response.json({ error: "Missing checkout details." }, { status: 400 });
  const trap = typeof body.website === "string" ? body.website.trim() : "";
  if (trap) return Response.json({ error: "Could not start checkout. Please try again." }, { status: 400 });

  const ipHash = hashIp(clientIp(request.headers));
  if (burstLimited("adcheckout:" + ipHash, 8)) return Response.json({ error: "Too many attempts. Please wait a minute and try again." }, { status: 429 });

  const checked = validateAdCheckout(body);
  if (!checked.ok) return Response.json({ error: checked.error }, { status: 400 });
  if ((await recentAdOrdersFromIp(ipHash)) >= 6) {
    return Response.json({ error: "Too many orders from this connection. Please try again later." }, { status: 429 });
  }
  const order = await createAdOrder(checked.value, ipHash);
  return Response.json({ ok: true, order: publicAdOrder(order) }, { status: 201 });
}
