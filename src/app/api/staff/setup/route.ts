import { sql } from "@/lib/db";
import { hashPassword, hashToken } from "@/lib/password";
import { validPassword } from "@/lib/auth";
import { STAFF_ROLE_LABEL, formatPhone, type StaffRole } from "@/lib/staff";

type SetupRow = { user_id: string; name: string; phone: string; staff_role: StaffRole; status: string };

async function findByToken(token: string): Promise<SetupRow | null> {
  if (!/^[0-9a-f]{64}$/i.test(token)) return null;
  const rows = await sql<SetupRow>(
    `select user_id, name, phone, staff_role, status from staff_members
     where setup_token_hash = $1 and setup_expires_at > now()`,
    [hashToken(token)],
  );
  return rows[0] ?? null;
}

/** Check a setup link before showing the password form. */
export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token") ?? "";
  const staff = await findByToken(token);
  if (!staff) return Response.json({ error: "This setup link is invalid or has expired. Ask the owner for a new link." }, { status: 404 });
  if (staff.status === "deactivated") return Response.json({ error: "This staff account is deactivated. Contact the owner." }, { status: 403 });
  return Response.json({ name: staff.name, phone: formatPhone(staff.phone), roleLabel: STAFF_ROLE_LABEL[staff.staff_role] });
}

/** Staff member sets their password from the one-time setup link. */
export async function POST(request: Request) {
  const body = ((await request.json().catch(() => null)) ?? {}) as { token?: string; password?: string };
  const staff = await findByToken(String(body.token ?? ""));
  if (!staff) return Response.json({ error: "This setup link is invalid or has expired. Ask the owner for a new link." }, { status: 404 });
  if (staff.status === "deactivated") return Response.json({ error: "This staff account is deactivated. Contact the owner." }, { status: 403 });
  const password = String(body.password ?? "");
  if (!validPassword(password)) return Response.json({ error: "Use a password with 8 to 128 characters." }, { status: 400 });
  const hash = await hashPassword(password);
  const updated = await sql<{ user_id: string }>(
    `update staff_members set password_set = true, status = 'active', setup_token_hash = null, setup_expires_at = null, updated_at = now()
     where user_id = $1 and setup_token_hash is not null returning user_id`,
    [staff.user_id],
  );
  if (!updated[0]) return Response.json({ error: "This setup link was already used." }, { status: 400 });
  await sql("update users set password_hash = $2 where id = $1", [staff.user_id, hash]);
  await sql("delete from sessions where user_id = $1", [staff.user_id]);
  return Response.json({ ok: true, phone: formatPhone(staff.phone) });
}
