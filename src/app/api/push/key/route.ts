import { vapidKeys } from "@/lib/push";

export async function GET() {
  const keys = await vapidKeys();
  return Response.json({ publicKey: keys?.publicKey ?? null });
}
