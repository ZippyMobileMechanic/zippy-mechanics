import { createSession, normalizeEmail } from "@/lib/auth";
import { sql } from "@/lib/db";
import { verifyPassword } from "@/lib/password";
import { normalizePhone } from "@/lib/staff";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { email?: string; phone?: string; password?: string } | null;
  const password = body?.password ?? "";

  // Staff sign in with their phone number and password.
  if (body?.phone !== undefined && String(body.phone).trim() !== "") {
    const phone = normalizePhone(String(body.phone));
    const rows = phone
      ? await sql<{ id: string; password_hash: string; status: string; password_set: boolean }>(
          `select u.id, u.password_hash, s.status, s.password_set
           from staff_members s join users u on u.id = s.user_id
           where s.phone = $1 and u.role = 'staff'`,
          [phone],
        )
      : [];
    const staff = rows[0];
    const ok = staff && staff.password_set ? await verifyPassword(password, staff.password_hash) : false;
    if (!staff || !ok) return Response.json({ error: "Phone number or password is incorrect." }, { status: 401 });
    if (staff.status !== "active") {
      return Response.json({ error: "This staff account is deactivated. Contact the owner." }, { status: 403 });
    }
    await createSession(staff.id);
    return Response.json({ ok: true, role: "staff" });
  }

  const email = normalizeEmail(body?.email ?? "");
  const rows = await sql<{ id: string; password_hash: string; role: string }>(
    "select id, password_hash, role from users where email = $1",
    [email],
  );
  const user = rows[0];
  const ok = user && user.role !== "staff" ? await verifyPassword(password, user.password_hash) : false;
  if (!user || !ok) return Response.json({ error: "Email or password is incorrect." }, { status: 401 });
  await createSession(user.id);
  return Response.json({ ok: true, role: user.role });
}
