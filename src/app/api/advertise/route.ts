import { burstLimited, clientIp, hashIp } from "@/lib/support";
import { recentSponsorFromIp, validateSponsor } from "@/lib/sponsor";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

const HOURLY_LIMIT = 5;
const CONFIRMATION = "Thanks! Your advertising inquiry was received. We'll get back to you by email.";

/** Public advertising inquiry form on /advertise. No account needed. */
export async function POST(request: Request) {
  const type = request.headers.get("content-type") ?? "";
  let body: Record<string, unknown> | null = null;
  let wantsHtml = false;
  if (type.includes("application/json")) {
    body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  } else if (type.includes("application/x-www-form-urlencoded") || type.includes("multipart/form-data")) {
    wantsHtml = true;
    const form = await request.formData().catch(() => null);
    if (form) body = Object.fromEntries([...form.entries()].map(([k, v]) => [k, typeof v === "string" ? v : ""]));
  }
  const reply = (status: number, payload: { ok?: boolean; error?: string; message?: string }) => {
    if (wantsHtml && payload.ok) return Response.redirect(new URL("/advertise?sent=1", request.url), 303);
    return Response.json(payload, { status });
  };
  if (!body) return reply(400, { error: "Missing inquiry details." });

  // Honeypot: bots that fill the hidden field get a normal-looking answer, but nothing is saved.
  const trap = typeof body.website === "string" ? body.website.trim() : "";
  if (trap) return reply(200, { ok: true, message: CONFIRMATION });

  const ipHash = hashIp(clientIp(request.headers));
  if (burstLimited("sponsor:" + ipHash, 12)) return reply(429, { error: "Too many inquiries in a short time. Please wait a minute and try again." });

  const checked = validateSponsor(body);
  if (!checked.ok) return reply(400, { error: checked.error });

  if ((await recentSponsorFromIp(ipHash)) >= HOURLY_LIMIT) {
    return reply(429, { error: "Too many inquiries from this connection. Please try again later." });
  }

  const v = checked.value;
  await sql(
    "insert into sponsor_inquiries (company, contact_name, email, phone, message, ip_hash) values ($1, $2, $3, $4, $5, $6)",
    [v.company, v.contactName, v.email, v.phone, v.message, ipHash],
  );
  return reply(201, { ok: true, message: CONFIRMATION });
}
