import { currentUser } from "@/lib/auth";
import { allowRequest, cleanCodes, cleanVehicle, clientIp, explainCodes } from "@/lib/ai-explain";

import { recordEngagement } from "@/lib/engagement";

export const dynamic = "force-dynamic";

/** AI-assisted explanations for diagnostic codes. Requires a signed-in Zippy account. */
export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Sign in or join for free to see code explanations." }, { status: 401 });
  if (!allowRequest(clientIp(request))) {
    return Response.json({ error: "Too many requests. Please wait a few minutes and try again." }, { status: 429 });
  }
  const body = ((await request.json().catch(() => null)) ?? {}) as { codes?: unknown; vehicle?: unknown };
  const codes = cleanCodes(body.codes);
  if (codes.length === 0) return Response.json({ error: "Send at least one valid code, like P0420." }, { status: 400 });
  const [result] = await Promise.all([explainCodes(codes, cleanVehicle(body.vehicle)), recordEngagement("scanner_explain")]);
  return Response.json(result);
}
