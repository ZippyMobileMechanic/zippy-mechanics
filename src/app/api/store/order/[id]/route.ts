import { getMerchOrderForCustomer } from "@/lib/merch";

export const dynamic = "force-dynamic";

/** Payment instructions for one merch order (order number, total, items, status). */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const order = await getMerchOrderForCustomer(id);
  if (!order) return Response.json({ error: "Order not found." }, { status: 404 });
  return Response.json({ order });
}
