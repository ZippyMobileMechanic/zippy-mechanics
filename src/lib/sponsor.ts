import { sql } from "./db";

export type SponsorInput = { company: string; contactName: string; email: string; phone: string; message: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.replace(/\r\n?/g, "\n").trim().slice(0, max + 1) : "";
}

/** Validate an advertising inquiry. Returns the cleaned input or an error message. */
export function validateSponsor(body: Record<string, unknown>): { ok: true; value: SponsorInput } | { ok: false; error: string } {
  const company = clean(body.company, 120);
  if (company.length < 2) return { ok: false, error: "Enter your company name." };
  if (company.length > 120) return { ok: false, error: "The company name is too long (120 characters max)." };
  const contactName = clean(body.contactName ?? body.contact_name, 80);
  if (contactName.length < 2) return { ok: false, error: "Enter a contact name." };
  if (contactName.length > 80) return { ok: false, error: "The contact name is too long (80 characters max)." };
  const email = clean(body.email, 160).toLowerCase();
  if (!EMAIL_RE.test(email) || email.length > 160) return { ok: false, error: "Enter a valid email address so we can reply." };
  const phone = clean(body.phone, 30);
  if (phone && (phone.length > 30 || phone.replace(/\D/g, "").length < 7 || !/^[+()\d\s.\-]+$/.test(phone))) {
    return { ok: false, error: "Enter a valid phone number, or leave it blank." };
  }
  const message = clean(body.message, 4000);
  if (message.length < 10) return { ok: false, error: "Tell us a little about what you'd like to advertise (at least 10 characters)." };
  if (message.length > 4000) return { ok: false, error: "Your message is too long (4,000 characters max)." };
  return { ok: true, value: { company, contactName, email, phone, message } };
}

/** Inquiries from this IP in the last hour. */
export async function recentSponsorFromIp(ipHash: string): Promise<number> {
  const rows = await sql<{ n: number }>(
    "select count(*)::int as n from sponsor_inquiries where ip_hash = $1 and created_at > now() - interval '1 hour'",
    [ipHash],
  );
  return rows[0]?.n ?? 0;
}
