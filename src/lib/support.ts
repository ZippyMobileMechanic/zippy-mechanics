import { createHash } from "node:crypto";
import { sql } from "./db";
import { SUPPORT_EMAIL, SUPPORT_TOPICS, type SupportTopic } from "./support-copy";

export { SERVICE_EMAIL, SUPPORT_CONFIRMATION, SUPPORT_EMAIL, SUPPORT_TOPICS, type SupportTopic } from "./support-copy";

export type SupportInput = { name: string; email: string; phone: string; topic: SupportTopic; message: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.replace(/\r\n?/g, "\n").trim().slice(0, max + 1) : "";
}

/** Validate a support form submission. Returns the cleaned input or an error message. */
export function validateSupport(body: Record<string, unknown>): { ok: true; value: SupportInput } | { ok: false; error: string } {
  const name = clean(body.name, 80);
  if (name.length < 2) return { ok: false, error: "Enter your name." };
  if (name.length > 80) return { ok: false, error: "Your name is too long (80 characters max)." };
  const email = clean(body.email, 160).toLowerCase();
  if (!EMAIL_RE.test(email) || email.length > 160) return { ok: false, error: "Enter a valid email address so we can reply." };
  const phone = clean(body.phone, 30);
  if (phone && (phone.length > 30 || phone.replace(/\D/g, "").length < 7 || !/^[+()\d\s.\-]+$/.test(phone))) {
    return { ok: false, error: "Enter a valid phone number, or leave it blank." };
  }
  const topic = clean(body.topic, 40);
  if (!(SUPPORT_TOPICS as readonly string[]).includes(topic)) return { ok: false, error: "Choose a topic." };
  const message = clean(body.message, 4000);
  if (message.length < 10) return { ok: false, error: "Tell us a little more (at least 10 characters)." };
  if (message.length > 4000) return { ok: false, error: "Your message is too long (4,000 characters max)." };
  return { ok: true, value: { name, email, phone, topic: topic as SupportTopic, message } };
}

export function hashIp(ip: string): string {
  return createHash("sha256").update("zippy-support:" + ip).digest("hex").slice(0, 32);
}

export function clientIp(headers: Headers): string {
  const fwd = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return fwd || headers.get("x-real-ip")?.trim() || "unknown";
}

// In-memory burst limit per server instance (the database count below is the lasting limit).
const bursts = new Map<string, number[]>();
export function burstLimited(key: string, max = 3, windowMs = 60_000): boolean {
  const now = Date.now();
  const list = (bursts.get(key) ?? []).filter((t) => now - t < windowMs);
  if (list.length >= max) {
    bursts.set(key, list);
    return true;
  }
  list.push(now);
  bursts.set(key, list);
  if (bursts.size > 5000) bursts.clear();
  return false;
}

/** Tickets from this IP in the last hour. */
export async function recentFromIp(ipHash: string): Promise<number> {
  const rows = await sql<{ n: number }>(
    "select count(*)::int as n from support_tickets where ip_hash = $1 and created_at > now() - interval '1 hour'",
    [ipHash],
  );
  return rows[0]?.n ?? 0;
}
