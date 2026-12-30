import { loadEngagementStats } from "@/lib/engagement";
import { isDeskResponse, requireDesk } from "@/lib/staff";

export const dynamic = "force-dynamic";

export async function GET() {
  const desk = await requireDesk("stats");
  if (isDeskResponse(desk)) return desk;
  if (desk.deskRole !== "owner" || desk.user.role !== "admin") {
    return Response.json({ error: "You do not have access to that." }, { status: 403 });
  }
  return Response.json(await loadEngagementStats(), { headers: { "Cache-Control": "private, no-store" } });
}
