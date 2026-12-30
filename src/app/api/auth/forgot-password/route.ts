import { normalizeEmail, validEmail } from "@/lib/auth";
import { sql } from "@/lib/db";
import { hashToken, newToken } from "@/lib/password";
import { sendPasswordResetEmail } from "@/lib/notify-email";
import { burstLimited, clientIp, hashIp } from "@/lib/support";

export const dynamic = "force-dynamic";

const SAME_ANSWER = "If an account uses that email, we sent a password reset link. Check your inbox and spam folder. The link expires in 1 hour.";

/** Request a password reset link. The answer is the same whether or not an account uses the email. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { email?: string } | null;
  const email = normalizeEmail(String(body?.email ?? ""));
  if (!validEmail(email)) return Response.json({ error: "Enter a valid email." }, { status: 400 });
  const ipHash = hashIp(clientIp(request.headers));
  if (burstLimited("forgot:" + ipHash, 6)) {
    return Response.json({ error: "Too many tries. Please wait a minute and try again." }, { status: 429 });
  }

  try {
    const rows = await sql<{ id: string; name: string; email: string }>(
      "select id, name, email from users where email = $1 and role <> 'staff' and is_guest = false",
      [email],
    );
    const user = rows[0];
    if (user) {
      const recent = await sql<{ n: number }>(
        "select count(*)::int as n from password_reset_tokens where user_id = $1 and created_at > now() - interval '1 hour'",
        [user.id],
      );
      if ((recent[0]?.n ?? 0) < 5) {
        const token = newToken();
        await sql(
          "insert into password_reset_tokens (user_id, token_hash, expires_at) values ($1, $2, now() + interval '1 hour')",
          [user.id, hashToken(token)],
        );
        sendPasswordResetEmail({ email: user.email, name: user.name, token });
      }
    }
  } catch (error) {
    console.error("password reset request failed:", error instanceof Error ? error.message.slice(0, 160) : "error");
  }
  return Response.json({ ok: true, message: SAME_ANSWER });
}
