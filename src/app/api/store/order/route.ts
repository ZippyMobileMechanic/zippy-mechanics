import { placeMerchOrder, type MerchOrderInput } from "@/lib/merch";

/** Place a merch order paid by Scan to pay QR or Cash App. The order starts as "awaiting payment". */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as MerchOrderInput;
  const result = await placeMerchOrder(body ?? {});
  if ("error" in result) return Response.json({ error: result.error }, { status: result.status });
  return Response.json({ order: result.order });
}
