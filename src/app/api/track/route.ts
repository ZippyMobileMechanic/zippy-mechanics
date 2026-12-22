import { cookies, headers } from "next/headers";
import {
  VISITOR_COOKIE,
  VISITOR_MAX_AGE,
  areaForUrl,
  currentRequestIsAdmin,
  isAreaKey,
  isBotUserAgent,
  recordVisit,
  validVisitorId,
  type AreaKey,
} from "@/lib/visits";

export const dynamic = "force-dynamic";

/**
 * Client beacon for in-app (client-side) page changes and home-page section views.
 * Body: { path?: string, search?: string, hash?: string, area?: string }
 */
export async function POST(request: Request) {
  const h = await headers();
  if (isBotUserAgent(h.get("user-agent"))) return new Response(null, { status: 204 });
  const body = (await request.json().catch(() => null)) as
    | { path?: unknown; search?: unknown; hash?: unknown; area?: unknown }
    | null;
  if (!body) return new Response(null, { status: 204 });
  const path = typeof body.path === "string" ? body.path : "/";
  if (!path.startsWith("/") || path.startsWith("//")) return new Response(null, { status: 204 });
  const search = typeof body.search === "string" ? body.search : "";
  const hash = typeof body.hash === "string" ? body.hash : "";
  let area: AreaKey | null = areaForUrl(path, search, hash);
  // Section views on the home page (the visitor scrolled a section into view).
  if (area && path === "/" && isAreaKey(body.area) && body.area !== "home") area = body.area;
  if (!area) return new Response(null, { status: 204 });
  if (await currentRequestIsAdmin()) return new Response(null, { status: 204 });

  const jar = await cookies();
  let visitor = jar.get(VISITOR_COOKIE)?.value;
  if (!validVisitorId(visitor)) {
    visitor = crypto.randomUUID();
    const proto = h.get("x-forwarded-proto") ?? "";
    jar.set(VISITOR_COOKIE, visitor, {
      httpOnly: true,
      sameSite: "lax",
      secure: proto === "https",
      path: "/",
      maxAge: VISITOR_MAX_AGE,
    });
  }
  try {
    await recordVisit(visitor, area, path + search + hash);
  } catch {
    // Never surface tracking errors to visitors.
  }
  return new Response(null, { status: 204 });
}
