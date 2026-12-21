import { createSession, normalizeEmail, validEmail, validPassword } from "@/lib/auth";
import { findTown } from "@/lib/catalog";
import { sql } from "@/lib/db";
import { hashPassword } from "@/lib/password";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as
    | { name?: string; email?: string; password?: string; role?: string; phone?: string; dealershipName?: string; city?: string }
    | null;
  const name = body?.name?.trim() ?? "";
  const email = normalizeEmail(body?.email ?? "");
  const password = body?.password ?? "";
  const role = body?.role;
  const phone = body?.phone?.trim() ?? "";

  if (name.length < 2) return Response.json({ error: "Enter your name." }, { status: 400 });
  if (!validEmail(email)) return Response.json({ error: "Enter a valid email." }, { status: 400 });
  if (!validPassword(password)) {
    return Response.json({ error: "Use a password with at least 8 characters." }, { status: 400 });
  }
  if (role !== "customer" && role !== "mechanic" && role !== "dealership") {
    return Response.json({ error: "Choose driver, dealership, or mechanic." }, { status: 400 });
  }
  const dealershipName = body?.dealershipName?.trim() ?? "";
  const city = body?.city?.trim() ?? "";
  if (role === "dealership" && dealershipName.length < 2) {
    return Response.json({ error: "Enter the dealership name." }, { status: 400 });
  }
  const town = role === "dealership" ? findTown(city) : undefined;
  if (role === "dealership" && !town) {
    return Response.json({ error: "Choose an Illinois town for the lot." }, { status: 400 });
  }

  const existing = await sql("select id from users where email = $1", [email]);
  if (existing[0]) return Response.json({ error: "That email already has an account. Log in instead." }, { status: 409 });

  const id = crypto.randomUUID();
  await sql(
    "insert into users (id, email, password_hash, name, role, phone) values ($1, $2, $3, $4, $5, $6)",
    [id, email, await hashPassword(password), name, role, phone],
  );
  if (role === "mechanic") {
    await sql(
      `insert into mechanic_profiles (user_id, display_name, status)
       values ($1, $2, 'draft')`,
      [id, name],
    );
  }
  if (role === "dealership" && town) {
    await sql(
      `insert into dealership_profiles (user_id, dealership_name, contact_name, city, lat, lng)
       values ($1, $2, $3, $4, $5, $6)`,
      [id, dealershipName, name, town.name, town.lat, town.lng],
    );
  }
  await createSession(id);
  return Response.json({ ok: true, role });
}
