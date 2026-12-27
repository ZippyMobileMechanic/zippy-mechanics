import { sql } from "@/lib/db";
import { isDeskResponse, requireDesk } from "@/lib/staff";
import { cancelMerchOrder, markMerchOrderPaid, sendOrderToPrintful } from "@/lib/merch";

/**
 * Retry sending a paid/failed merch order to Printful (self-fulfilled items are never sent),
 * or, with { action: "mark_shipped" }, record that the owner shipped the self-fulfilled items by hand.
 */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const desk = await requireDesk("finance");
  if (isDeskResponse(desk)) return desk;
  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return Response.json({ error: "Unknown order." }, { status: 404 });
  const body = (await request.json().catch(() => ({}))) as { action?: unknown };
  const rows = await sql<{ status: string; self_fulfillment: string }>("select status, self_fulfillment from merch_orders where id = $1", [id]);
  if (!rows[0]) return Response.json({ error: "Unknown order." }, { status: 404 });
  if (body.action === "mark_paid") {
    const result = await markMerchOrderPaid(id);
    if ("error" in result) return Response.json({ error: result.error }, { status: result.status });
    const after = await sql<{ error: string }>("select error from merch_orders where id = $1", [id]);
    return Response.json({ status: result.status, error: after[0]?.error ?? "" });
  }
  if (body.action === "cancel") {
    const result = await cancelMerchOrder(id);
    if ("error" in result) return Response.json({ error: result.error }, { status: result.status });
    return Response.json({ status: result.status, error: "" });
  }
  if (body.action === "mark_shipped") {
    if (rows[0].self_fulfillment !== "to_ship") {
      return Response.json({ error: "This order has no items waiting to be shipped by hand." }, { status: 400 });
    }
    await sql("update merch_orders set self_fulfillment = 'shipped', self_shipped_at = now(), updated_at = now() where id = $1", [id]);
    return Response.json({ status: rows[0].status, selfFulfillment: "shipped", error: "" });
  }
  const printfulItems = await sql<{ n: string }>(
    "select count(*)::text as n from merch_order_items where order_id = $1 and fulfillment <> 'self'",
    [id],
  );
  if (printfulItems[0]?.n === "0") {
    return Response.json({ error: "This order only has items Zippy ships by hand. Nothing is sent to Printful." }, { status: 400 });
  }
  if (rows[0].status !== "failed" && rows[0].status !== "paid") {
    return Response.json({ error: "Only paid or failed orders can be sent to Printful." }, { status: 400 });
  }
  const status = await sendOrderToPrintful(id);
  const after = await sql<{ error: string }>("select error from merch_orders where id = $1", [id]);
  return Response.json({ status, error: after[0]?.error ?? "" });
}
