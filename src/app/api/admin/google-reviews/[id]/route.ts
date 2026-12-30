import { isResponse, requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Owner only: delete a Google review. */
export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireUser(["admin"]);
  if (isResponse(user)) return user;
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return Response.json({ error: "You do not have access to that." }, { status: 403 });
  }
  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return Response.json({ error: "Review not found." }, { status: 404 });
  const rows = await sql("delete from google_reviews where id = $1 returning id", [id]);
  if (!rows[0]) return Response.json({ error: "Review not found." }, { status: 404 });
  return Response.json({ ok: true });
}
