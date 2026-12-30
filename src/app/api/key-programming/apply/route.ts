import { normalizeEmail } from "@/lib/auth";
import { sql } from "@/lib/db";
import { resolveIllinoisPlace } from "@/lib/place";
import { readContact, TOW_EQUIPMENT } from "@/lib/specialty";
import { clientIp, hashIp, burstLimited } from "@/lib/support";
import { notifyOwnerMechanicApplication } from "@/lib/notify-email";

export const dynamic = "force-dynamic";

const str = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

/** Public application: key programming technician. Stored for the owner; no ASE test is required for this role. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return Response.json({ error: "Missing application details." }, { status: 400 });
  if (typeof body.website === "string" && body.website.trim()) return Response.json({ ok: true });
  if (burstLimited(hashIp(clientIp(request.headers)), 12)) return Response.json({ error: "Too many tries. Please wait a minute and try again." }, { status: 429 });
  const contact = readContact(body);
  if (typeof contact === "string") return Response.json({ error: contact }, { status: 400 });
  const area = str(body.serviceArea, 120);
  if (!area) return Response.json({ error: "Enter your ZIP or service area." }, { status: 400 });
  const place = await resolveIllinoisPlace(area);
  if (body.agree1099 !== true) return Response.json({ error: "Please confirm that working as a 1099 independent contractor is OK." }, { status: 400 });
  const notes = str(body.notes, 600);
  const ipHash = hashIp(clientIp(request.headers));
  const email = normalizeEmail(contact.email);

  const dup = await sql("select id from key_programming_applications where lower(email) = $1 and status = 'pending'", [email]);
  if (dup[0]) return Response.json({ error: "We already have your application. Zippy will contact you." }, { status: 409 });

    const years = Number(body.yearsExperience);
  if (!Number.isInteger(years) || years < 0 || years > 70) return Response.json({ error: "Enter your years of experience." }, { status: 400 });
  const tools = str(body.tools, 300);
  if (tools.length < 2) return Response.json({ error: "List the tools or equipment you own (for example Autel, Xtool, Smart Pro)." }, { status: 400 });
  const makes = str(body.makes, 300);
  if (makes.length < 2) return Response.json({ error: "Enter the makes you can program." }, { status: 400 });
  await sql(
    "insert into key_programming_applications (name, phone, email, service_area, lat, lng, years_experience, tools, makes, agree_1099, notes, ip_hash) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,true,$10,$11)",
    [contact.name, contact.phone, email, area, place?.lat ?? null, place?.lng ?? null, years, tools, makes, notes, ipHash],
  );
  notifyOwnerMechanicApplication({ kind: "key programming technician application", name: contact.name, area });
  return Response.json({ ok: true });
}
