import { sql } from "@/lib/db";
import { hashToken, newToken } from "@/lib/password";
import { isDeskResponse, isStaffRole, normalizePhone, requireDesk, staffEmail } from "@/lib/staff";

const SETUP_DAYS = 7;
const UUID = /^[0-9a-f-]{36}$/i;

/** Owner only: edit name, phone or role; deactivate/reactivate; or make a new setup link. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const access = await requireDesk("staff");
  if (isDeskResponse(access)) return access;
  const { id } = await context.params;
  if (!UUID.test(id)) return Response.json({ error: "Staff member not found." }, { status: 404 });
  const rows = await sql<{ user_id: string; phone: string; status: string; password_set: boolean }>(
    "select user_id, phone, status, password_set from staff_members where user_id = $1",
    [id],
  );
  const current = rows[0];
  if (!current) return Response.json({ error: "Staff member not found." }, { status: 404 });
  const body = ((await request.json().catch(() => null)) ?? {}) as {
    action?: string;
    name?: string;
    phone?: string;
    role?: string;
  };
  const action = body.action ?? "update";

  if (action === "update") {
    const sets: string[] = [];
    const params: unknown[] = [id];
    if (body.name !== undefined) {
      const name = String(body.name).trim().slice(0, 80);
      if (name.length < 2) return Response.json({ error: "Enter the staff member's name." }, { status: 400 });
      params.push(name);
      sets.push(`name = $${params.length}`);
    }
    if (body.role !== undefined) {
      if (!isStaffRole(body.role)) return Response.json({ error: "Choose Account Manager, Sales Manager or Admin." }, { status: 400 });
      params.push(body.role);
      sets.push(`staff_role = $${params.length}`);
    }
    let phone: string | null = null;
    if (body.phone !== undefined) {
      phone = normalizePhone(String(body.phone));
      if (!phone) return Response.json({ error: "Enter a valid 10-digit US phone number." }, { status: 400 });
      const clash = await sql<{ user_id: string }>("select user_id from staff_members where phone = $1 and user_id <> $2", [phone, id]);
      if (clash[0]) return Response.json({ error: "Another staff member already uses that phone number." }, { status: 409 });
      params.push(phone);
      sets.push(`phone = $${params.length}`);
    }
    if (sets.length === 0) return Response.json({ error: "Nothing to change." }, { status: 400 });
    await sql(`update staff_members set ${sets.join(", ")}, updated_at = now() where user_id = $1`, params);
    if (body.name !== undefined || phone) {
      await sql(
        "update users set name = (select name from staff_members where user_id = $1), phone = (select phone from staff_members where user_id = $1), email = $2 where id = $1",
        [id, staffEmail(phone ?? current.phone)],
      );
    }
    if (body.name !== undefined) {
      await sql("update mechanic_profiles set display_name = (select name from users where id = $1), updated_at = now() where user_id = $1 and is_staff", [id]);
    }
    return Response.json({ ok: true });
  }

  if (action === "deactivate") {
    await sql("update staff_members set status = 'deactivated', updated_at = now() where user_id = $1", [id]);
    await sql("delete from sessions where user_id = $1", [id]);
    return Response.json({ ok: true });
  }

  if (action === "reactivate") {
    await sql(
      "update staff_members set status = case when password_set then 'active' else 'invited' end, updated_at = now() where user_id = $1",
      [id],
    );
    return Response.json({ ok: true });
  }

  if (action === "new_link") {
    const token = newToken();
    const expires = new Date(Date.now() + SETUP_DAYS * 24 * 60 * 60 * 1000).toISOString();
    await sql(
      "update staff_members set setup_token_hash = $2, setup_expires_at = $3, updated_at = now() where user_id = $1",
      [id, hashToken(token), expires],
    );
    return Response.json({ ok: true, setupToken: token, setupExpiresAt: expires });
  }

  return Response.json({ error: "Unknown action." }, { status: 400 });
}

/** Owner only: remove a staff member and their login. */
export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const access = await requireDesk("staff");
  if (isDeskResponse(access)) return access;
  const { id } = await context.params;
  if (!UUID.test(id)) return Response.json({ error: "Staff member not found." }, { status: 404 });
  const exists = await sql<{ id: string }>("select id from users where id = $1 and role = 'staff'", [id]);
  if (!exists[0]) return Response.json({ error: "Staff member not found." }, { status: 404 });
  const assigned = await sql<{ id: string }>("select id from jobs where mechanic_id = $1 or customer_id = $1 union all select id from reviews where mechanic_id = $1 limit 1", [id]);
  if (assigned[0]) {
    return Response.json({ error: "This staff member has jobs on record. Deactivate them instead to keep the job history." }, { status: 409 });
  }
  // Keep the booking history the staff member touched; just unlink them from it.
  await sql("update job_events set actor_id = null where actor_id = $1", [id]);
  const rows = await sql<{ id: string }>("delete from users where id = $1 and role = 'staff' returning id", [id]);
  if (!rows[0]) return Response.json({ error: "Staff member not found." }, { status: 404 });
  return Response.json({ ok: true });
}
