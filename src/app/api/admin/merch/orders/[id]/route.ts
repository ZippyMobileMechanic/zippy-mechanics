import { sql } from "@/lib/db";
import { isDeskResponse, requireDesk } from "@/lib/staff";
import { sendOrderToPrintful } from "@/lib/merch";

/** Retry sending a paid/failed merch order to Printful. */
export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const desk = await requireDesk("finance");
  if (isDeskResponse(desk)) return desk;
  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return Response.json({ error: "Unknown order." }, { status: 404 });
  const rows = await sql<{ status: string }>("select status from merch_orders where id = $1", [id]);
  if (!rows[0]) return Response.json({ error: "Unknown order." }, { status: 404 });
  if (rows[0].status !== "failed" && rows[0].status !== "paid") {
    return Response.json({ error: "Only paid or failed orders can be sent to Printful." }, { status: 400 });
  }
  const status = await sendOrderToPrintful(id);
  const after = await sql<{ error: string }>("select error from merch_orders where id = $1", [id]);
  return Response.json({ status, error: after[0]?.error ?? "" });
}
