import { isResponse, requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { notifyUser } from "@/lib/push";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireUser(["admin"]);
  if (isResponse(user)) return user;
  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as { action?: string } | null;
  const action = body?.action;

  if (action === "screen_clear" || action === "screen_review") {
    const status = action === "screen_clear" ? "clear" : "review";
    await sql(
      "update mechanic_profiles set background_check_status = $2, updated_at = now() where user_id = $1",
      [id, status],
    );
    await notifyUser(
      id,
      "Background check update",
      status === "clear" ? "Your screening came back clear." : "Your screening needs a closer review.",
      "/mechanic",
    );
    return Response.json({ ok: true });
  }

  if (action === "approve") {
    const rows = await sql<{ background_check_status: string }>(
      "select background_check_status from mechanic_profiles where user_id = $1",
      [id],
    );
    if (rows[0]?.background_check_status !== "clear") {
      return Response.json({ error: "Approve only after the background check is clear." }, { status: 400 });
    }
    await sql("update mechanic_profiles set status = 'approved', updated_at = now() where user_id = $1", [id]);
    await notifyUser(id, "You're approved", "Zippy Mechanics approved your contractor application.", "/mechanic");
    return Response.json({ ok: true });
  }
  if (action === "reject") {
    await sql(
      `update mechanic_profiles
       set status = 'rejected', updated_at = now()
       where user_id = $1`,
      [id],
    );
    await notifyUser(id, "Application update", "Zippy Mechanics could not approve this application.", "/mechanic/onboarding");
    return Response.json({ ok: true });
  }
  return Response.json({ error: "Unknown action." }, { status: 400 });
}
