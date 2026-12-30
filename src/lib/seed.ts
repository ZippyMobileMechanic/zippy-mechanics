import { query } from "./db";
import { hashPassword } from "./password";

const ADMIN_ID = "33333333-3333-4333-8333-333333333301";

/**
 * Startup bootstrap. Only the owner admin account is ensured here.
 * Demo accounts are no longer seeded; migration 022 removes any that exist.
 */
export async function seedIfNeeded(): Promise<void> {
  await ensureAdmin();
  const { ensureOwnerMechanicAtStartup } = await import("./owner-mechanic");
  await ensureOwnerMechanicAtStartup(ADMIN_ID);
}

const DEFAULT_ADMIN_EMAIL = "zippymobilemechanicowner@gmail.com";

async function ensureAdmin(): Promise<void> {
  const email = (process.env.ADMIN_EMAIL?.trim() || DEFAULT_ADMIN_EMAIL).toLowerCase();
  const password = process.env.ADMIN_PASSWORD?.trim() ?? "";
  if (password && (password.length < 8 || password.length > 128)) {
    console.warn("Zippy Mechanics: ADMIN_PASSWORD must be 8 to 128 characters. The owner password was not changed.");
  }
  const usablePassword = password.length >= 8 && password.length <= 128 ? password : "";

  const owner = await query<{ id: string; email: string }>("select id, email from users where id = $1", [ADMIN_ID]);
  const taken = await query<{ id: string }>("select id from users where email = $1", [email]);
  if (taken[0] && taken[0].id !== ADMIN_ID) {
    console.warn("Zippy Mechanics: ADMIN_EMAIL is already used by another account. The owner email was not changed.");
    return;
  }

  if (!owner[0]) {
    if (!usablePassword) {
      console.warn("Zippy Mechanics: ADMIN_PASSWORD is not set, so the owner admin account was not created.");
      return;
    }
    const hash = await hashPassword(usablePassword);
    await query(
      `insert into users (id, email, password_hash, name, role, phone)
       values ($1, $2, $3, $4, 'admin', '')`,
      [ADMIN_ID, email, hash, "Michael"],
    );
    return;
  }

  if (owner[0].email !== email) {
    await query("update users set email = $1, role = 'admin', name = 'Michael' where id = $2", [email, ADMIN_ID]);
  }
  if (usablePassword) {
    const hash = await hashPassword(usablePassword);
    await query("update users set password_hash = $1, role = 'admin', name = 'Michael' where id = $2", [hash, ADMIN_ID]);
  }
}

