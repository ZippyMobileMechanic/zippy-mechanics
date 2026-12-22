import { sql } from "@/lib/db";
import { validEmail, normalizeEmail } from "@/lib/auth";
import { isDeskResponse, requireDesk } from "@/lib/staff";

/** Owner, Admin and Account Manager: edit a customer's name, phone or email. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const access = await requireDesk("customers_edit");
  if (isDeskResponse(access)) return access;
  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return Response.json({ error: "Customer not found." }, { status: 404 });
  const body = ((await request.json().catch(() => null)) ?? {}) as { name?: string; phone?: string; email?: string };
  const sets: string[] = [];
  const params: unknown[] = [id];
  if (body.name !== undefined) {
    const name = String(body.name).trim().slice(0, 80);
    if (name.length < 2) return Response.json({ error: "Enter the customer's name." }, { status: 400 });
    params.push(name);
    sets.push(`name = $${params.length}`);
  }
  if (body.phone !== undefined) {
    params.push(String(body.phone).trim().slice(0, 30));
    sets.push(`phone = $${params.length}`);
  }
  if (body.email !== undefined) {
    const email = normalizeEmail(String(body.email));
    if (!validEmail(email)) return Response.json({ error: "Enter a valid email." }, { status: 400 });
    const clash = await sql<{ id: string }>("select id from users where email = $1 and id <> $2", [email, id]);
    if (clash[0]) return Response.json({ error: "Another account already uses that email." }, { status: 409 });
    params.push(email);
    sets.push(`email = $${params.length}`);
  }
  if (sets.length === 0) return Response.json({ error: "Nothing to change." }, { status: 400 });
  const rows = await sql<{ id: string }>(
    `update users set ${sets.join(", ")} where id = $1 and role = 'customer' returning id`,
    params,
  );
  if (!rows[0]) return Response.json({ error: "Customer not found." }, { status: 404 });
  return Response.json({ ok: true });
}
