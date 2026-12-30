import { CLIENT_ENGAGEMENT_EVENTS, recordEngagement, type EngagementEvent } from "@/lib/engagement";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    if (request.headers.get("sec-fetch-site") === "cross-site") return new Response(null, { status: 204 });
    const text = await request.text();
    if (text.length > 500) return new Response(null, { status: 204 });
    const body = JSON.parse(text) as { event?: unknown } | null;
    if (body && typeof body.event === "string" && CLIENT_ENGAGEMENT_EVENTS.includes(body.event)) {
      await recordEngagement(body.event as EngagementEvent);
    }
  } catch {
    // Ignore invalid or failed tracking requests.
  }
  return new Response(null, { status: 204 });
}
