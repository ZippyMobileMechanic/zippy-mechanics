import { cookies } from "next/headers";
import { sql } from "./db";
import { hashToken } from "./password";
import { SESSION_COOKIE } from "./auth";

/** Random first-party visitor ID cookie. Not tied to any account. */
export const VISITOR_COOKIE = "zippy_vid";
export const VISITOR_MAX_AGE = 60 * 60 * 24 * 365;

export const AREAS = [
  { key: "home", label: "Home" },
  { key: "customers", label: "For customers" },
  { key: "mechanics", label: "For mechanics/apply" },
  { key: "mechanic_test", label: "Mechanic test" },
  { key: "dealerships", label: "For dealerships" },
  { key: "fleet", label: "Fleet" },
  { key: "insurance", label: "Insurance" },
  { key: "roadside", label: "Roadside" },
  { key: "book", label: "Book a service" },
  { key: "join_free", label: "Join for free" },
  { key: "rewards", label: "Rewards" },
  { key: "auth", label: "Login/Signup" },
  { key: "other", label: "Other" },
] as const;

export type AreaKey = (typeof AREAS)[number]["key"];

const AREA_KEYS = new Set<string>(AREAS.map((a) => a.key));

export function isAreaKey(value: unknown): value is AreaKey {
  return typeof value === "string" && AREA_KEYS.has(value);
}

/** Pages that are never counted (the owner's own admin pages). */
export function isExcludedPath(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

const HOME_HASH_AREAS: Record<string, AreaKey> = {
  "for-customers": "customers",
  "join-for-free": "join_free",
  "for-dealerships": "dealerships",
  "for-mechanics": "mechanics",
  "for-dealership-techs": "mechanics",
  "customer-rewards-note": "rewards",
  "zippy-rewards": "rewards",
};

/** Map a site URL (path, query, hash) to one of the owner-facing areas. Returns null when it must not be counted. */
export function areaForUrl(pathname: string, search = "", hash = ""): AreaKey | null {
  let path = pathname || "/";
  if (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
  if (isExcludedPath(path)) return null;
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const anchor = (hash.startsWith("#") ? hash.slice(1) : hash).toLowerCase();

  if (path === "/") {
    if (anchor && HOME_HASH_AREAS[anchor]) return HOME_HASH_AREAS[anchor];
    return "home";
  }
  if (path === "/signup") {
    if (params.get("intent") === "future") return "join_free";
    const role = params.get("role");
    if (role === "customer") return "customers";
    if (role === "mechanic") return "mechanics";
    if (role === "dealership") return "dealerships";
    if (role === "fleet") return "fleet";
    if (role === "insurer") return "insurance";
    return "auth";
  }
  if (path === "/login") return "auth";
  if (path === "/dealership-tech") return "mechanics";
  if (path === "/mechanic/test") return "mechanic_test";
  if (path === "/mechanic" || path.startsWith("/mechanic/")) return "mechanics";
  if (path === "/dealership" || path.startsWith("/dealership/")) return "dealerships";
  if (path === "/fleet" || path.startsWith("/fleet/")) return "fleet";
  if (path === "/insurer" || path.startsWith("/insurer/")) return "insurance";
  if (path === "/roadside" || path.startsWith("/roadside/")) return "roadside";
  if (path === "/customer/book") return params.get("reward") ? "rewards" : "book";
  if (path === "/customer/membership") return "rewards";
  if (path === "/customer" || path.startsWith("/customer/")) return anchor === "zippy-rewards" ? "rewards" : "customers";
  return "other";
}

const BOT_PATTERN =
  /bot\b|bot\/|bot;|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|embedly|scrapy|phantom|monitor|uptime|pingdom|statuscake|healthcheck|render\/|python|go-http|okhttp|java\/|libwww|httpclient|wget|axios|node-fetch|undici|curl\//i;

/**
 * Link-preview fetchers, search-tool fetchers and SEO crawlers whose user agents do not say "bot".
 * They are not people, and each fetch arrives without the visitor cookie, so each one counted as a new visitor.
 */
const PREVIEW_AND_TOOL_PATTERN =
  /whatsapp|googleother|google-inspectiontool|google-read-aloud|mediapartners-google|feedfetcher-google|apis-google|storebot-google|facebookcatalog|meta-external|slack-imgproxy|iframely|snapchat\/|^snapchat$|ptst\/|dataprovider|hubspot-link|linkexpanding|vkshare|outbrain|skypeuripreview|yahoo.*slurp|duckduckgo-favicons|validator|w3c_|feedburner|feedly|newsblur|flipboard|pocket\/|prerender|screaming frog|sitebulb|seokicks|sistrix|majestic|blex|dotbot|petalbot|bytespider|amazonbot|applebot|yandex|baiduspider|sogou|exabot|archive\.org|ia_archiver|ccbot|gptbot|claudebot|anthropic|perplexity|youbot|cohere|diffbot|proximic|admantx|qwantify|mojeek|seekport|barkrowler|imagesift|tiktokspider|zoominfobot|dataforseo|serpstat|awario|netcraft|censys|zgrab|masscan|nmap|nuclei|expanse|palo alto|internetmeasurement|leakix/i;

/** Real browsers send a user agent that starts with "Mozilla/". Anything else is a script, fetcher or health check. */
function looksLikeBrowser(ua: string): boolean {
  return /^mozilla\//i.test(ua);
}

/** Obvious bots, crawlers, scripts and health checks. A normal browser user-agent passes. */
export function isBotUserAgent(ua: string | null | undefined): boolean {
  const value = (ua ?? "").trim();
  if (value === "") return true;
  if (!looksLikeBrowser(value)) return true;
  return BOT_PATTERN.test(value) || PREVIEW_AND_TOOL_PATTERN.test(value);
}

export function validVisitorId(value: string | undefined | null): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

/** True when the session token belongs to a logged-in admin (owner). */
export async function isAdminSession(sessionToken: string | undefined): Promise<boolean> {
  if (!sessionToken) return false;
  const rows = await sql<{ role: string }>(
    "select u.role from sessions s join users u on u.id = s.user_id where s.token_hash = $1 and s.expires_at > now()",
    [hashToken(sessionToken)],
  );
  return rows[0]?.role === "admin";
}

export async function currentRequestIsAdmin(): Promise<boolean> {
  const jar = await cookies();
  return isAdminSession(jar.get(SESSION_COOKIE)?.value);
}

/**
 * Store one visit. The same visitor viewing the same area again within 60 seconds
 * (a refresh, or a page load plus its beacon) is not counted twice.
 */
export async function recordVisit(visitorId: string, area: AreaKey, path: string): Promise<boolean> {
  const rows = await sql<{ id: string }>(
    `insert into page_visits (visitor_id, area, path)
     select $1::text, $2::text, $3::text
     where not exists (
       select 1 from page_visits
       where visitor_id = $1::text and area = $2::text and created_at > now() - interval '60 seconds'
     )
     returning id`,
    [visitorId, area, path.slice(0, 200)],
  );
  return rows.length > 0;
}
