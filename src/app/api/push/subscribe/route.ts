import { isResponse, requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";

export async function POST(request: Request) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const body = (await request.json().catch(() => null)) as {
    endpoint?: string;
    keys?: { p256dh?: string; auth?: string };
  } | null;
  if (!body?.endpoint || !body.keys?.p256dh || !body.keys.auth) {
    return Response.json({ error: "Missing push subscription." }, { status: 400 });
  }
  await sql(
    `insert into push_subscriptions (id, user_id, endpoint, p256dh, auth)
     values ($1, $2, $3, $4, $5)
     on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth`,
    [crypto.randomUUID(), user.id, body.endpoint, body.keys.p256dh, body.keys.auth],
  );
  return Response.json({ ok: true });
}
