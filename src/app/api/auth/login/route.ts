import { createSession, normalizeEmail } from "@/lib/auth";
import { sql } from "@/lib/db";
import { verifyPassword } from "@/lib/password";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { email?: string; password?: string } | null;
  const email = normalizeEmail(body?.email ?? "");
  const password = body?.password ?? "";
  const rows = await sql<{ id: string; password_hash: string; role: string }>(
    "select id, password_hash, role from users where email = $1",
    [email],
  );
  const user = rows[0];
  const ok = user ? await verifyPassword(password, user.password_hash) : false;
  if (!user || !ok) return Response.json({ error: "Email or password is incorrect." }, { status: 401 });
  await createSession(user.id);
  return Response.json({ ok: true, role: user.role });
}
