import { currentUser } from "@/lib/auth";
import { allowRequest, askZippy, cleanCodes, cleanVehicle, clientIp } from "@/lib/ai-explain";

import { recordEngagement } from "@/lib/engagement";

export const dynamic = "force-dynamic";

/** "Ask Zippy": short plain-English answer about symptoms and codes. Requires a signed-in account. */
export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Sign in or join for free to ask Zippy." }, { status: 401 });
  if (!allowRequest(clientIp(request))) {
    return Response.json({ error: "Too many requests. Please wait a few minutes and try again." }, { status: 429 });
  }
  const body = ((await request.json().catch(() => null)) ?? {}) as { question?: unknown; codes?: unknown; vehicle?: unknown };
  const question = String(body.question ?? "").replace(/\s+/g, " ").trim().slice(0, 600);
  if (question.length < 3) return Response.json({ error: "Describe the problem or ask a question." }, { status: 400 });
  const [result] = await Promise.all([askZippy(question, cleanCodes(body.codes), cleanVehicle(body.vehicle)), recordEngagement("scanner_ask")]);
  return Response.json(result);
}
