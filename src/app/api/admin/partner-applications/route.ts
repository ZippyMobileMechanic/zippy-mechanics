import { isDeskResponse, requireDesk } from "@/lib/staff";
import { sql } from "@/lib/db";
import { hashPassword, hashToken, newToken } from "@/lib/password";
import { DEFAULT_AVAILABILITY } from "@/lib/catalog";
import { sendAgreementEmail, siteOrigin } from "@/lib/agreement";

export const dynamic = "force-dynamic";

const SETUP_DAYS = 14;

type Kind = "key" | "tow";
const TABLE: Record<Kind, string> = { key: "key_programming_applications", tow: "tow_partner_applications" };

/** Owner desk: list key programming technician and tow / transport partner applications. */
export async function GET() {
  const desk = await requireDesk("mechanics");
  if (isDeskResponse(desk)) return desk;
  const key = await sql("select a.*, (a.setup_token_hash is not null and a.setup_expires_at > now()) as setup_active from key_programming_applications a order by a.created_at desc");
  const tow = await sql("select a.*, (a.setup_token_hash is not null and a.setup_expires_at > now()) as setup_active from tow_partner_applications a order by a.created_at desc");
  return Response.json({ key, tow });
}

/**
 * Approve or reject an application. Approving creates an approved mechanic account marked
 * "Key programming tech" or "Tow / transport partner" (no ASE test needed) and returns a one-time
 * setup link the owner can send so the technician can set a password and sign in.
 */
export async function POST(request: Request) {
  const desk = await requireDesk("mechanics");
  if (isDeskResponse(desk)) return desk;
  const body = ((await request.json().catch(() => null)) ?? {}) as { id?: string; kind?: string; action?: string };
  const kind = body.kind === "tow" ? "tow" : body.kind === "key" ? "key" : null;
  if (!kind || !body.id) return Response.json({ error: "Missing application." }, { status: 400 });
  const table = TABLE[kind];
  const rows = await sql<Record<string, unknown>>("select * from " + table + " where id = $1", [body.id]);
  const app = rows[0];
  if (!app) return Response.json({ error: "Application not found." }, { status: 404 });

  if (body.action === "reject") {
    await sql("update " + table + " set status = 'rejected', setup_token_hash = null, setup_expires_at = null, updated_at = now() where id = $1", [body.id]);
    if (app.mechanic_user_id) await sql("update mechanic_profiles set status = 'rejected', updated_at = now() where user_id = $1", [app.mechanic_user_id]);
    return Response.json({ ok: true });
  }
  if (body.action !== "approve" && body.action !== "setup_link") return Response.json({ error: "Unknown action." }, { status: 400 });

  let userId = (app.mechanic_user_id as string | null) ?? null;
  if (body.action === "setup_link" && (!userId || app.status !== "approved")) return Response.json({ error: "Approve the application first." }, { status: 400 });

  if (!userId) {
    const email = String(app.email).toLowerCase();
    const existing = await sql<{ id: string; role: string }>("select id, role from users where lower(email) = $1", [email]);
    if (existing[0]) {
      if (existing[0].role !== "mechanic") return Response.json({ error: "That email already belongs to a non-mechanic account." }, { status: 409 });
      userId = existing[0].id;
      await sql(
        "update mechanic_profiles set status = 'approved', skills = (select coalesce(jsonb_agg(distinct s), '[]'::jsonb) from jsonb_array_elements(skills || $2::jsonb) s), " +
          (kind === "key" ? "is_key_programming_tech = true" : "is_tow_partner = true") + ", updated_at = now() where user_id = $1",
        [userId, JSON.stringify([kind === "key" ? "key_programming" : "towing"])],
      );
    } else {
      userId = crypto.randomUUID();
      const name = String(app.name);
      await sql(
        "insert into users (id, email, password_hash, name, role, phone) values ($1, $2, $3, $4, 'mechanic', $5)",
        [userId, email, await hashPassword(newToken() + newToken()), name, String(app.phone)],
      );
      const lat = app.lat === null || app.lat === undefined ? 41.8781 : Number(app.lat);
      const lng = app.lng === null || app.lng === undefined ? -87.6298 : Number(app.lng);
      const skill = kind === "key" ? "key_programming" : "towing";
      const bio = kind === "key"
        ? "Key programming technician. Tools: " + String(app.tools ?? "") + ". Makes: " + String(app.makes ?? "") + "."
        : "Tow / transport partner. Equipment: " + String(app.equipment ?? "") + ". Max vehicle: " + String(app.max_weight ?? "") + ".";
      await sql(
        "insert into mechanic_profiles (user_id, display_name, bio, city, lat, lng, service_radius_miles, hourly_rate_cents, skills, tools, availability, status, contractor_ack, " +
          (kind === "key" ? "is_key_programming_tech" : "is_tow_partner") + ", years_experience) " +
          "values ($1,$2,$3,$4,$5,$6,25,9000,$7::jsonb,$8,$9::jsonb,'approved',true,true,$10)",
        [userId, name, bio, String(app.service_area ?? ""), lat, lng, JSON.stringify([skill]), kind === "key" ? String(app.tools ?? "") : String(app.equipment ?? ""), JSON.stringify(DEFAULT_AVAILABILITY), kind === "key" ? Number(app.years_experience ?? 0) : 0],
      );
    }
  }

  const token = newToken();
  const expires = new Date(Date.now() + SETUP_DAYS * 24 * 60 * 60 * 1000).toISOString();
  await sql(
    "update " + table + " set status = 'approved', mechanic_user_id = $2, setup_token_hash = $3, setup_expires_at = $4, updated_at = now() where id = $1",
    [body.id, userId, hashToken(token), expires],
  );
  // Email the contractor agreement on approval (not when only a new setup link is made).
  const agreementEmail = body.action === "approve" && userId ? await sendAgreementEmail(userId, siteOrigin(request), "approved") : null;
  return Response.json({ ok: true, setupPath: "/partner/setup?token=" + token, expiresAt: expires, agreementEmail });
}
