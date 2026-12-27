import { sql } from "@/lib/db";
import { hashPassword, hashToken } from "@/lib/password";
import { validPassword, createSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

type Row = { id: string; name: string; mechanic_user_id: string | null; kind: "key" | "tow" };

async function findByToken(token: string): Promise<Row | null> {
  if (!/^[0-9a-f]{64}$/i.test(token)) return null;
  const hash = hashToken(token);
  const key = await sql<Row>("select id, name, mechanic_user_id, 'key' as kind from key_programming_applications where setup_token_hash = $1 and setup_expires_at > now() and status = 'approved'", [hash]);
  if (key[0]) return key[0];
  const tow = await sql<Row>("select id, name, mechanic_user_id, 'tow' as kind from tow_partner_applications where setup_token_hash = $1 and setup_expires_at > now() and status = 'approved'", [hash]);
  return tow[0] ?? null;
}

export async function GET(request: Request) {
  const row = await findByToken(new URL(request.url).searchParams.get("token") ?? "");
  if (!row || !row.mechanic_user_id) return Response.json({ error: "This setup link is invalid or has expired. Ask Zippy for a new link." }, { status: 404 });
  return Response.json({ name: row.name, roleLabel: row.kind === "key" ? "Key programming tech" : "Tow / transport partner" });
}

export async function POST(request: Request) {
  const body = ((await request.json().catch(() => null)) ?? {}) as { token?: string; password?: string };
  const row = await findByToken(String(body.token ?? ""));
  if (!row || !row.mechanic_user_id) return Response.json({ error: "This setup link is invalid or has expired. Ask Zippy for a new link." }, { status: 404 });
  const password = String(body.password ?? "");
  if (!validPassword(password)) return Response.json({ error: "Use a password with 8 to 128 characters." }, { status: 400 });
  await sql("update users set password_hash = $2 where id = $1", [row.mechanic_user_id, await hashPassword(password)]);
  const table = row.kind === "key" ? "key_programming_applications" : "tow_partner_applications";
  await sql("update " + table + " set setup_token_hash = null, setup_expires_at = null, updated_at = now() where id = $1", [row.id]);
  await createSession(row.mechanic_user_id);
  return Response.json({ ok: true, next: "/mechanic" });
}
