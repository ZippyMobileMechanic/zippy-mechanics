import { sql } from "@/lib/db";
import { hashPassword, hashToken, newToken } from "@/lib/password";
import { isDeskResponse, isStaffRole, normalizePhone, requireDesk, staffEmail, type StaffRole } from "@/lib/staff";

export const SETUP_DAYS = 7;

type StaffRow = {
  user_id: string;
  name: string;
  phone: string;
  staff_role: StaffRole;
  status: string;
  setup_expires_at: string | null;
  has_setup_link: boolean;
  created_at: string;
  updated_at: string;
};

const SELECT = `select s.user_id, s.name, s.phone, s.staff_role, s.status, s.setup_expires_at,
  (s.setup_token_hash is not null and s.setup_expires_at > now()) as has_setup_link, s.created_at, s.updated_at
  from staff_members s`;

/** Owner only: list staff. */
export async function GET() {
  const access = await requireDesk("staff");
  if (isDeskResponse(access)) return access;
  const staff = await sql<StaffRow>(`${SELECT} order by s.created_at desc`);
  return Response.json({ staff });
}

/** Owner only: add a staff member by name, phone and role. Returns a one-time setup link valid for 7 days. */
export async function POST(request: Request) {
  const access = await requireDesk("staff");
  if (isDeskResponse(access)) return access;
  const body = ((await request.json().catch(() => null)) ?? {}) as { name?: string; phone?: string; role?: string };
  const name = String(body.name ?? "").trim().slice(0, 80);
  const phone = normalizePhone(String(body.phone ?? ""));
  const role = body.role;
  if (name.length < 2) return Response.json({ error: "Enter the staff member's name." }, { status: 400 });
  if (!phone) return Response.json({ error: "Enter a valid 10-digit US phone number." }, { status: 400 });
  if (!isStaffRole(role)) return Response.json({ error: "Choose Account Manager, Sales Manager or Admin." }, { status: 400 });
  const existing = await sql<{ user_id: string }>("select user_id from staff_members where phone = $1", [phone]);
  if (existing[0]) return Response.json({ error: "A staff member with that phone number already exists." }, { status: 409 });

  const userId = crypto.randomUUID();
  const token = newToken();
  const expires = new Date(Date.now() + SETUP_DAYS * 24 * 60 * 60 * 1000).toISOString();
  // No usable password until the staff member sets one from the setup link.
  const placeholder = await hashPassword(newToken());
  try {
    await sql(
      "insert into users (id, email, password_hash, name, role, phone) values ($1, $2, $3, $4, 'staff', $5)",
      [userId, staffEmail(phone), placeholder, name, phone],
    );
    await sql(
      `insert into staff_members (user_id, name, phone, staff_role, status, setup_token_hash, setup_expires_at, created_by)
       values ($1, $2, $3, $4, 'invited', $5, $6, $7)`,
      [userId, name, phone, role, hashToken(token), expires, access.user.id],
    );
  } catch (error) {
    await sql("delete from users where id = $1 and role = 'staff'", [userId]).catch(() => undefined);
    if ((error as { code?: string }).code === "23505") {
      return Response.json({ error: "A staff member with that phone number already exists." }, { status: 409 });
    }
    throw error;
  }
  const staff = await sql<StaffRow>(`${SELECT} where s.user_id = $1`, [userId]);
  return Response.json({ ok: true, staff: staff[0], setupToken: token, setupExpiresAt: expires });
}
