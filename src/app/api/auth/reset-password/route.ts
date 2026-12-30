import { sql, withTransaction } from "@/lib/db";
import { hashPassword, hashToken } from "@/lib/password";
import { validPassword } from "@/lib/auth";
import { burstLimited, clientIp, hashIp } from "@/lib/support";

export const dynamic = "force-dynamic";

const INVALID = "This reset link is invalid or has expired. Request a new one from the log in page.";

/** Check a reset link before showing the form. */
export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token") ?? "";
  if (!/^[0-9a-f]{64}$/i.test(token)) return Response.json({ valid: false });
  const rows = await sql<{ id: string }>(
    "select id from password_reset_tokens where token_hash = $1 and used_at is null and expires_at > now()",
    [hashToken(token)],
  );
  return Response.json({ valid: Boolean(rows[0]) });
}

/** Set a new password with a one-time reset link. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { token?: string; password?: string } | null;
  const token = String(body?.token ?? "");
  const password = String(body?.password ?? "");
  if (burstLimited("reset:" + hashIp(clientIp(request.headers)), 10)) {
    return Response.json({ error: "Too many tries. Please wait a minute and try again." }, { status: 429 });
  }
  if (!/^[0-9a-f]{64}$/i.test(token)) return Response.json({ error: INVALID }, { status: 400 });
  if (!validPassword(password)) return Response.json({ error: "Use a password with at least 8 characters." }, { status: 400 });
  const passwordHash = await hashPassword(password);

  const ok = await withTransaction(async (tx) => {
    // Claim the token: only one request can use it, and only before it expires.
    const claimed = await tx<{ user_id: string }>(
      "update password_reset_tokens set used_at = now() where token_hash = $1 and used_at is null and expires_at > now() returning user_id",
      [hashToken(token)],
    );
    const userId = claimed[0]?.user_id;
    if (!userId) return false;
    await tx("update users set password_hash = $2 where id = $1", [userId, passwordHash]);
    // Any other outstanding reset links for this account stop working, and other devices are signed out.
    await tx("update password_reset_tokens set used_at = now() where user_id = $1 and used_at is null", [userId]);
    await tx("delete from sessions where user_id = $1", [userId]);
    return true;
  });
  if (!ok) return Response.json({ error: INVALID }, { status: 400 });
  return Response.json({ ok: true, message: "Your password was changed. Log in with your new password." });
}
