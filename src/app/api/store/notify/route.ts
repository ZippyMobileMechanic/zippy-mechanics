import { normalizeEmail, validEmail } from "@/lib/auth";
import { sql } from "@/lib/db";

/** "Notify me" when the store opens. Saves the email once. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { email?: unknown };
  const email = typeof body.email === "string" ? normalizeEmail(body.email).slice(0, 160) : "";
  if (!validEmail(email)) return Response.json({ error: "Enter a valid email address." }, { status: 400 });
  await sql("insert into merch_notify (id, email) values ($1, $2) on conflict (email) do nothing", [crypto.randomUUID(), email]);
  return Response.json({ ok: true });
}
