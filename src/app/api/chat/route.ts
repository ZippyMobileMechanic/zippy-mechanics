import { clientIp } from "@/lib/ai-explain";
import { allowChatRequest, CHAT_FALLBACK, chatWithZippy, cleanHistory } from "@/lib/ai-chat";

import { recordEngagement } from "@/lib/engagement";

export const dynamic = "force-dynamic";

/** Public Zippy AI chat helper. Works for logged-out visitors, rate-limited per IP. */
export async function POST(request: Request) {
  if (!allowChatRequest(clientIp(request))) {
    return Response.json(
      { source: "fallback", rateLimited: true, reply: CHAT_FALLBACK },
      { status: 429 },
    );
  }
  const body = ((await request.json().catch(() => null)) ?? {}) as {
    messages?: unknown;
    message?: unknown;
  };
  const raw = Array.isArray(body.messages)
    ? body.messages
    : body.message !== undefined
      ? [{ role: "user", text: body.message }]
      : [];
  const history = cleanHistory(raw);
  if (history.length === 0) {
    return Response.json({ error: "Ask a question to get started." }, { status: 400 });
  }
  const [result] = await Promise.all([chatWithZippy(history), recordEngagement("chat")]);
  return Response.json(result);
}
