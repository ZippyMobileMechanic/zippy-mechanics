import { burstLimited, clientIp, hashIp, recentFromIp, SUPPORT_CONFIRMATION, validateSupport } from "@/lib/support";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

const HOURLY_LIMIT = 5;

/** Public support ticket form. No account needed. */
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
    if (wantsHtml && payload.ok) return Response.redirect(new URL("/support?sent=1", request.url), 303);
    return Response.json(payload, { status });
  };
  if (!body) return reply(400, { error: "Missing ticket details." });

  // Honeypot: a field hidden from people. Bots that fill it get a normal-looking answer, but nothing is saved.
  const trap = typeof body.website === "string" ? body.website.trim() : "";
  if (trap) return reply(200, { ok: true, message: SUPPORT_CONFIRMATION });

  const ipHash = hashIp(clientIp(request.headers));
  if (burstLimited(ipHash, 12)) return reply(429, { error: "Too many tickets in a short time. Please wait a minute and try again." });

  const checked = validateSupport(body);
  if (!checked.ok) return reply(400, { error: checked.error });

  if ((await recentFromIp(ipHash)) >= HOURLY_LIMIT) {
    return reply(429, { error: "Too many tickets from this connection. Please try again later or email " + SUPPORT_CONFIRMATION.split("from ")[1] + "." });
  }

  const v = checked.value;
  await sql(
    "insert into support_tickets (name, email, phone, topic, message, ip_hash) values ($1, $2, $3, $4, $5, $6)",
    [v.name, v.email, v.phone, v.topic, v.message, ipHash],
  );
  return reply(201, { ok: true, message: SUPPORT_CONFIRMATION });
}
