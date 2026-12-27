import { startMerchCheckout } from "@/lib/merch";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { items?: unknown };
  const result = await startMerchCheckout(request, body.items);
  if ("error" in result) return Response.json({ error: result.error }, { status: result.status });
  return Response.json({ url: result.url });
}
