import { isResponse, requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";

export async function GET() {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const rows = await sql<{
    id: string;
    title: string;
    body: string;
    url: string;
    read_at: string | null;
    created_at: string;
  }>(
    `select id, title, body, url, read_at, created_at
     from notifications where user_id = $1
     order by created_at desc limit 30`,
    [user.id],
  );
  return Response.json({ notifications: rows, unread: rows.filter((row) => !row.read_at).length });
}

export async function POST() {
  const user = await requireUser();
  if (isResponse(user)) return user;
  await sql("update notifications set read_at = now() where user_id = $1 and read_at is null", [user.id]);
  return Response.json({ ok: true });
}
