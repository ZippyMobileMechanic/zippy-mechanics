import { createSession, normalizeEmail, validEmail, validPassword } from "@/lib/auth";
import { findTown } from "@/lib/catalog";
import { sql } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { sendWelcomeEmail, type WelcomeKind } from "@/lib/notify-email";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as
    | { name?: string; email?: string; password?: string; role?: string; phone?: string; dealershipName?: string; city?: string; companyName?: string; fleetSize?: number; insurerCompany?: string; intent?: string; next?: string }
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
  if (role !== "customer" && role !== "mechanic" && role !== "dealership" && role !== "fleet" && role !== "insurer") {
    return Response.json({ error: "Choose driver, dealership, fleet owner, insurance company, or mechanic." }, { status: 400 });
  }
  const companyName = body?.companyName?.trim().slice(0, 80) ?? "";
  const fleetSize = Number(body?.fleetSize);
  if (role === "fleet" && companyName.length < 2) {
    return Response.json({ error: "Enter the company name." }, { status: 400 });
  }
  if (role === "fleet" && (!Number.isInteger(fleetSize) || fleetSize < 1 || fleetSize > 100000)) {
    return Response.json({ error: "Enter how many vehicles are in the fleet." }, { status: 400 });
  }
  const dealershipName = body?.dealershipName?.trim() ?? "";
  const city = body?.city?.trim() ?? "";
  if (role === "dealership" && dealershipName.length < 2) {
    return Response.json({ error: "Enter the dealership name." }, { status: 400 });
  }
  const town = role === "dealership" || role === "fleet" ? findTown(city) : undefined;
  if ((role === "dealership" || role === "fleet") && !town) {
    return Response.json({ error: "Choose an Illinois town for the lot." }, { status: 400 });
  }

  const existing = await sql("select id from users where email = $1", [email]);
  if (existing[0]) return Response.json({ error: "That email already has an account. Log in instead." }, { status: 409 });

  const insurerCompany = body?.insurerCompany?.trim().slice(0, 80) ?? "";
  if (role === "insurer" && insurerCompany.length < 2) {
    return Response.json({ error: "Enter the insurance company name." }, { status: 400 });
  }

  const id = crypto.randomUUID();
  await sql(
    "insert into users (id, email, password_hash, name, role, phone) values ($1, $2, $3, $4, $5, $6)",
    [id, email, await hashPassword(password), name, role, phone],
  );
  if (role === "customer" && body?.intent === "future") {
    await sql("update users set joined_for_future = true where id = $1", [id]);
  }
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
  if (role === "fleet" && town) {
    await sql(
      "insert into fleet_profiles (user_id, company_name, contact_name, fleet_size, city, lat, lng) values ($1, $2, $3, $4, $5, $6, $7)",
      [id, companyName, name, fleetSize, town.name, town.lat, town.lng],
    );
  }
  if (role === "insurer") {
    await sql(
      "insert into insurer_profiles (user_id, company_name, adjuster_name, phone) values ($1, $2, $3, $4)",
      [id, insurerCompany, name, phone],
    );
  }
  await createSession(id);
  const scanner = role === "customer" && (body?.intent === "future" || body?.next === "/scanner");
  sendWelcomeEmail({ email, name, kind: scanner ? "scanner" : (role as WelcomeKind) });
  return Response.json({ ok: true, role });
}
