import { isResponse, requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireUser(["admin"]);
  if (isResponse(user)) return user;
  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as { action?: string } | null;
  const action = body?.action;
  if (action === "approve") {
    await sql(
      `update mechanic_profiles
       set status = 'approved', background_check_status = 'clear', updated_at = now()
       where user_id = $1`,
      [id],
    );
    return Response.json({ ok: true });
  }
  if (action === "reject") {
    await sql(
      `update mechanic_profiles
       set status = 'rejected', background_check_status = 'review', updated_at = now()
       where user_id = $1`,
      [id],
    );
    return Response.json({ ok: true });
  }
  return Response.json({ error: "Unknown action." }, { status: 400 });
}
