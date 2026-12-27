import { currentUser } from "@/lib/auth";
import { placeMerchOrder, type MerchOrderInput } from "@/lib/merch";

/**
 * Place a merch order paid by Scan to pay QR or Cash App. The order starts as "awaiting payment".
 * The customer must be signed in: checkout asks logged-out shoppers to create a free account or log in first.
 */
export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) {
    return Response.json({ error: "Create your free account or log in to finish checkout.", needsAccount: true }, { status: 401 });
  }
  const body = (await request.json().catch(() => ({}))) as MerchOrderInput;
  const result = await placeMerchOrder(body ?? {}, user.id);
  if ("error" in result) return Response.json({ error: result.error }, { status: result.status });
  return Response.json({ order: result.order });
}
