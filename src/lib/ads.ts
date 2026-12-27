import { sql } from "./db";
import { AD_PLANS, adPlanLabel, adPriceCents, isAdBilling, isAdPlan, type AdBilling, type AdPlan } from "./ad-plans";

export { AD_PLANS, adPriceCents, adPlanLabel, isAdBilling, isAdPlan, YEARLY_DISCOUNT_PERCENT } from "./ad-plans";
export type { AdBilling, AdPlan } from "./ad-plans";

export const MAX_LOGO_BYTES = 2 * 1024 * 1024;

const ORDER_NUMBER_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function newAdOrderNumber(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  let out = "";
  for (const b of bytes) out += ORDER_NUMBER_ALPHABET[b % ORDER_NUMBER_ALPHABET.length];
  return "ZA-" + out;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, max + 1) : "";
}

export type AdCheckoutInput = {
  plan: AdPlan;
  billing: AdBilling;
  company: string;
  contactName: string;
  email: string;
  phone: string;
};

export function validateAdCheckout(body: Record<string, unknown>): { ok: true; value: AdCheckoutInput } | { ok: false; error: string } {
  if (!isAdPlan(body.plan)) return { ok: false, error: "Choose a plan." };
  if (!isAdBilling(body.billing)) return { ok: false, error: "Choose monthly or yearly." };
  const company = clean(body.company, 120);
  if (company.length < 2) return { ok: false, error: "Enter your company name." };
  if (company.length > 120) return { ok: false, error: "The company name is too long (120 characters max)." };
  const contactName = clean(body.contactName, 80);
  if (contactName.length < 2) return { ok: false, error: "Enter a contact name." };
  if (contactName.length > 80) return { ok: false, error: "The contact name is too long (80 characters max)." };
  const email = clean(body.email, 160).toLowerCase();
  if (!EMAIL_RE.test(email) || email.length > 160) return { ok: false, error: "Enter a valid email address." };
  const phone = clean(body.phone, 30);
  if (!phone) return { ok: false, error: "Enter a phone number." };
  if (phone.length > 30 || phone.replace(/\D/g, "").length < 7 || !/^[+()\d\s.\-]+$/.test(phone)) {
    return { ok: false, error: "Enter a valid phone number." };
  }
  return { ok: true, value: { plan: body.plan, billing: body.billing, company, contactName, email, phone } };
}

/** Normalize and validate a website URL. Adds https:// if no scheme is given. Returns null if invalid. */
export function normalizeWebsite(value: unknown): string | null {
  let raw = typeof value === "string" ? value.trim() : "";
  if (!raw || raw.length > 500) return null;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(raw)) raw = "https://" + raw;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (!url.hostname.includes(".") || /\s/.test(url.hostname)) return null;
  if (url.username || url.password) return null;
  return url.toString();
}

/** Detect the logo type from its bytes. Returns the MIME type or null. */
export function detectLogoType(bytes: Uint8Array): string | null {
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (
    bytes.length >= 12 &&
    String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
  ) return "image/webp";
  const head = new TextDecoder("utf-8", { fatal: false }).decode(bytes.slice(0, 4096)).replace(/^\uFEFF/, "").trimStart();
  if (/^(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*(<!DOCTYPE\s+svg[^>]*>\s*)?<svg[\s>]/i.test(head)) return "image/svg+xml";
  return null;
}

export type AdOrderRow = {
  id: string;
  order_number: string;
  plan: AdPlan;
  billing: AdBilling;
  amount_cents: number;
  company: string;
  contact_name: string;
  email: string;
  phone: string;
  status: "awaiting_payment" | "paid" | "taken_down";
  website_url: string;
  logo_mime: string;
  logo_bytes: number;
  logo_updated_at: string | null;
  paid_at: string | null;
  expires_at: string | null;
  taken_down_at: string | null;
  created_at: string;
};

const ORDER_COLUMNS =
  "id, order_number, plan, billing, amount_cents, company, contact_name, email, phone, status, website_url, logo_mime, logo_bytes, " +
  "logo_updated_at, paid_at, expires_at, taken_down_at, created_at";

export async function createAdOrder(input: AdCheckoutInput, ipHash: string): Promise<AdOrderRow> {
  const amount = adPriceCents(input.plan, input.billing);
  for (let attempt = 0; attempt < 6; attempt++) {
    const number = newAdOrderNumber();
    const taken = await sql<{ id: string }>("select id from ad_orders where order_number = $1", [number]);
    if (taken.length > 0) continue;
    const rows = await sql<AdOrderRow>(
      "insert into ad_orders (order_number, plan, billing, amount_cents, company, contact_name, email, phone, ip_hash) " +
        "values ($1, $2, $3, $4, $5, $6, $7, $8, $9) returning " + ORDER_COLUMNS,
      [number, input.plan, input.billing, amount, input.company, input.contactName, input.email, input.phone, ipHash],
    );
    return rows[0];
  }
  throw new Error("Could not create an order number.");
}

export async function getAdOrder(id: string): Promise<AdOrderRow | null> {
  if (!isUuid(id)) return null;
  const rows = await sql<AdOrderRow>("select " + ORDER_COLUMNS + " from ad_orders where id = $1", [id]);
  return rows[0] ?? null;
}

export async function recentAdOrdersFromIp(ipHash: string): Promise<number> {
  const rows = await sql<{ n: number }>(
    "select count(*)::int as n from ad_orders where ip_hash = $1 and created_at > now() - interval '1 hour'",
    [ipHash],
  );
  return rows[0]?.n ?? 0;
}

export type PublicAdOrder = {
  id: string;
  orderNumber: string;
  plan: AdPlan;
  planLabel: string;
  billing: AdBilling;
  amountCents: number;
  company: string;
  status: AdOrderRow["status"];
  websiteUrl: string;
  hasLogo: boolean;
  logoVersion: string;
  paidAt: string | null;
  expiresAt: string | null;
  expired: boolean;
};

export function publicAdOrder(o: AdOrderRow): PublicAdOrder {
  return {
    id: o.id,
    orderNumber: o.order_number,
    plan: o.plan,
    planLabel: adPlanLabel(o.plan),
    billing: o.billing,
    amountCents: o.amount_cents,
    company: o.company,
    status: o.status,
    websiteUrl: o.website_url,
    hasLogo: o.logo_bytes > 0,
    logoVersion: o.logo_updated_at ? String(new Date(o.logo_updated_at).getTime()) : "",
    paidAt: o.paid_at,
    expiresAt: o.expires_at,
    expired: o.status === "paid" && !!o.expires_at && new Date(o.expires_at).getTime() <= Date.now(),
  };
}

export type LiveAd = { id: string; company: string; websiteUrl: string; logoVersion: string };

/** Paid ads that are live right now: paid, not taken down, not expired, with a logo and website. Oldest first. */
export async function liveAds(): Promise<LiveAd[]> {
  try {
    const rows = await sql<{ id: string; company: string; website_url: string; logo_updated_at: string | null }>(
      "select id, company, website_url, logo_updated_at from ad_orders " +
        "where status = 'paid' and expires_at > now() and logo_data is not null and website_url <> '' " +
        "order by paid_at asc, created_at asc limit 24",
    );
    return rows.map((r) => ({
      id: r.id,
      company: r.company,
      websiteUrl: r.website_url,
      logoVersion: r.logo_updated_at ? String(new Date(r.logo_updated_at).getTime()) : "",
    }));
  } catch {
    return [];
  }
}
