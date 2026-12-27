import { getAdOrder, publicAdOrder } from "@/lib/ads";

export const dynamic = "force-dynamic";

/** Order status for the buyer's payment and logo page. The order id is an unguessable UUID. */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const order = await getAdOrder(id);
  if (!order) return Response.json({ error: "Order not found." }, { status: 404 });
  return Response.json({ order: publicAdOrder(order) });
}
