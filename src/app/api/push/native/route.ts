import { isResponse, requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";

export async function POST(request: Request) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const body = (await request.json().catch(() => null)) as { token?: string; platform?: string } | null;
  const token = body?.token?.trim() ?? "";
  const platform = body?.platform === "ios" || body?.platform === "android" ? body.platform : "";
  if (token.length < 8 || !platform) {
    return Response.json({ error: "Missing device token." }, { status: 400 });
  }
  await sql(
    `insert into native_push_tokens (id, user_id, platform, token)
     values ($1, $2, $3, $4)
     on conflict (token) do update set user_id = excluded.user_id, platform = excluded.platform`,
    [crypto.randomUUID(), user.id, platform, token],
  );
  return Response.json({
    ok: true,
    delivery: process.env.FCM_SERVER_KEY || process.env.APNS_KEY_ID ? "configured" : "stubbed",
  });
}
