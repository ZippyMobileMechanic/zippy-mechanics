import { SERVICES } from "./catalog";
import { query, sql, type TxQuery } from "./db";

const ACTIVE_TEAM = "(u.role = 'admin' or (u.role = 'staff' and exists (select 1 from staff_members sm where sm.user_id = u.id and sm.status = 'active' and sm.staff_role in ('admin','account_manager','sales_manager'))))";

/** Ensure the owner or an active staff member has an approved mechanic profile linked to the same login. */
async function ensureWith(run: TxQuery, ownerId: string): Promise<void> {
  const name = await run<{ name: string }>("select u.name from users u where u.id = $1 and " + ACTIVE_TEAM, [ownerId]);
  if (!name[0]) return;
  const display = name[0].name.trim() || "Zippy Mobile Mechanic";
  const existing = await run<{ display_name: string; is_owner: boolean; is_staff: boolean }>(
    "select display_name, is_owner, is_staff from mechanic_profiles where user_id = $1",
    [ownerId],
  );
  if (existing[0]) {
    if ((existing[0].is_owner || existing[0].is_staff) && existing[0].display_name !== display) {
      await run("update mechanic_profiles set display_name = $2, updated_at = now() where user_id = $1 and (is_owner or is_staff)", [ownerId, display]);
    }
    return;
  }
  await run(
    "insert into mechanic_profiles (user_id, display_name, status, skills, service_radius_miles, payout_percent, payout_percent_override, is_owner, is_staff, covers_all_illinois) " +
    "select u.id, $2, 'approved', $3::jsonb, 1000, 0, true, u.role = 'admin', u.role = 'staff', true from users u where u.id = $1 and " + ACTIVE_TEAM +
    " on conflict (user_id) do nothing",
    [ownerId, display, JSON.stringify(SERVICES.map((s) => s.id))],
  );
}

export async function ensureOwnerMechanic(ownerId: string): Promise<void> {
  await ensureWith(sql, ownerId);
}

/** Used by startup seeding, before the database is marked ready. */
export async function ensureOwnerMechanicAtStartup(ownerId: string): Promise<void> {
  await ensureWith(query, ownerId);
}

/** Whether this account belongs to the owner or Zippy staff rather than a contractor mechanic. */
export async function isOwnerMechanic(id: string | null | undefined): Promise<boolean> {
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return false;
  const rows = await sql<{ id: string }>("select id from users where id = $1 and role in ('admin', 'staff')", [id]);
  return Boolean(rows[0]);
}
