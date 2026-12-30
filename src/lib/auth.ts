import { cookies, headers } from "next/headers";
import { sql } from "./db";
import { hashToken, newToken } from "./password";

export const SESSION_COOKIE = "zippy_session";
const SESSION_DAYS = 14;

export type Role = "customer" | "mechanic" | "admin" | "dealership" | "fleet" | "insurer" | "staff";

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  role: Role;
  phone: string;
  joined_for_future?: boolean;
};

export async function createSession(userId: string): Promise<string> {
  const token = newToken();
  const expires = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await sql(
    "insert into sessions (id, user_id, token_hash, expires_at) values ($1, $2, $3, $4)",
    [crypto.randomUUID(), userId, hashToken(token), expires.toISOString()],
  );
  const jar = await cookies();
  const headerStore = await headers();
  const proto = headerStore.get("x-forwarded-proto") ?? "";
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: proto === "https",
    path: "/",
    expires,
  });
  return token;
}

export async function clearSession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    await sql("delete from sessions where token_hash = $1", [hashToken(token)]);
  }
  jar.set(SESSION_COOKIE, "", { httpOnly: true, sameSite: "lax", path: "/", expires: new Date(0) });
}

export async function currentUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const rows = await sql<SessionUser>(
    `select u.id, u.email, u.name, u.role, u.phone, u.joined_for_future
     from sessions s
     join users u on u.id = s.user_id
     where s.token_hash = $1 and s.expires_at > now()
       and (u.role <> 'staff' or exists (select 1 from staff_members sm where sm.user_id = u.id and sm.status = 'active'))`,
    [hashToken(token)],
  );
  return rows[0] ?? null;
}

export async function requireUser(roles?: Role[]): Promise<SessionUser | Response> {
  const user = await currentUser();
  if (!user) {
    return Response.json({ error: "Sign in to continue." }, { status: 401 });
  }
  if (roles && !roles.includes(user.role)) {
    return Response.json({ error: "You do not have access to that." }, { status: 403 });
  }
  return user;
}

export function isResponse(value: SessionUser | Response): value is Response {
  return value instanceof Response;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function validEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function validPassword(password: string): boolean {
  return password.length >= 8 && password.length <= 128;
}

/** Mechanic, owner, or active staff: may work jobs assigned to this same account. */
export async function requireJobWorker(extra: Role[] = []): Promise<SessionUser | Response> {
  const user = await requireUser(["mechanic", "admin", "staff", ...extra]);
  if (isResponse(user)) return user;
  if (user.role === "staff") {
    const rows = await sql<{ user_id: string }>(
      "select user_id from staff_members where user_id = $1 and status = 'active' and staff_role in ('admin', 'account_manager', 'sales_manager')",
      [user.id],
    );
    if (!rows[0]) return Response.json({ error: "You do not have access to that." }, { status: 403 });
  }
  return user;
}
