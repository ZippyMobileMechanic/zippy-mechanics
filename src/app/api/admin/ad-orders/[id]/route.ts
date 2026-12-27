import { sql } from "@/lib/db";
import { isUuid } from "@/lib/ads";
import { isDeskResponse, requireDesk } from "@/lib/staff";

export const dynamic = "force-dynamic";

/**
 * Owner actions on an ad order.
 * mark_paid: confirms payment; sets paid_at = now and expires_at = now + 1 month (monthly) or + 1 year (yearly).
 *   Also used to renew an expired ad or put a taken-down paid ad back up (restarts the period from now).
 * take_down: hides the ad from the home page.
 */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const access = await requireDesk("support");
  if (isDeskResponse(access)) return access;
  const { id } = await context.params;
  if (!isUuid(id)) return Response.json({ error: "Order not found." }, { status: 404 });
  const body = (await request.json().catch(() => null)) as { action?: unknown } | null;
  const action = body?.action;
  if (action === "mark_paid") {
    const rows = await sql<{ id: string }>(
      "update ad_orders set status = 'paid', paid_at = now(), taken_down_at = null, " +
        "expires_at = case when billing = 'yearly' then now() + interval '1 year' else now() + interval '1 month' end, " +
        "updated_at = now() where id = $1 returning id",
      [id],
    );
    if (rows.length === 0) return Response.json({ error: "Order not found." }, { status: 404 });
    return Response.json({ ok: true });
  }
  if (action === "take_down") {
    const rows = await sql<{ id: string }>(
      "update ad_orders set status = 'taken_down', taken_down_at = now(), updated_at = now() where id = $1 returning id",
      [id],
    );
    if (rows.length === 0) return Response.json({ error: "Order not found." }, { status: 404 });
    return Response.json({ ok: true });
  }
  return Response.json({ error: "Unknown action." }, { status: 400 });
}
