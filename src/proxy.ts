import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth";
import { engagementIdentity, markInternalVisitor } from "@/lib/engagement";
import {
  VISITOR_COOKIE,
  VISITOR_MAX_AGE,
  areaForUrl,
  isAdminSession,
  isBotUserAgent,
  recordVisit,
  validVisitorId,
} from "@/lib/visits";

/**
 * Server-side page-visit tracking. Counts real page loads only: GET requests for HTML pages.
 * Skips API routes, static assets, Next.js data/prefetch requests, bots, and the owner's admin session.
 */
export async function proxy(request: NextRequest) {
  const response = NextResponse.next();
  try {
    if (request.method !== "GET") return response;
    const { pathname, search } = request.nextUrl;
    if (pathname.startsWith("/api/") || pathname.startsWith("/_next/") || /\.[a-z0-9]+$/i.test(pathname)) return response;
    const h = request.headers;
    // Next.js removes the RSC/prefetch headers before Proxy runs, but keeps "next-url" on
    // client-side navigations and prefetches. Those are counted by the client beacon instead.
    if (h.has("next-url") || h.get("rsc") || h.get("next-router-prefetch") || h.get("next-router-segment-prefetch") || request.nextUrl.searchParams.has("_rsc")) return response;
    if ((h.get("purpose") ?? h.get("sec-purpose") ?? "").includes("prefetch")) return response;
    const dest = h.get("sec-fetch-dest");
    if (dest && dest !== "document") return response;
    const accept = h.get("accept") ?? "";
    if (accept !== "" && !accept.includes("text/html") && !accept.includes("*/*")) return response;
    if (isBotUserAgent(h.get("user-agent"))) return response;

    const area = areaForUrl(pathname, search);
    const session = request.cookies.get(SESSION_COOKIE)?.value;
    if (session) {
      try {
        const identity = await engagementIdentity(session);
        if (identity?.internal) {
          let internalVisitor = request.cookies.get(VISITOR_COOKIE)?.value;
          if (!validVisitorId(internalVisitor)) {
            internalVisitor = crypto.randomUUID();
            const proto = h.get("x-forwarded-proto") ?? request.nextUrl.protocol.replace(":", "");
            response.cookies.set(VISITOR_COOKIE, internalVisitor, {
              httpOnly: true,
              sameSite: "lax",
              secure: proto === "https",
              path: "/",
              maxAge: VISITOR_MAX_AGE,
            });
          }
          await markInternalVisitor(internalVisitor);
        }
      } catch {
        console.warn("internal browser marking skipped");
      }
    }
    if (!area) return response;
    if (await isAdminSession(session)) return response;

    let visitor = request.cookies.get(VISITOR_COOKIE)?.value;
    if (!validVisitorId(visitor)) {
      visitor = crypto.randomUUID();
      const proto = h.get("x-forwarded-proto") ?? request.nextUrl.protocol.replace(":", "");
      response.cookies.set(VISITOR_COOKIE, visitor, {
        httpOnly: true,
        sameSite: "lax",
        secure: proto === "https",
        path: "/",
        maxAge: VISITOR_MAX_AGE,
      });
    }
    await recordVisit(visitor, area, pathname + search);
  } catch (error) {
    // Tracking must never break a page.
    console.warn("visit tracking skipped:", error instanceof Error ? error.message : error);
  }
  return response;
}

export const config = {
  matcher: ["/((?!api/|_next/|.*\\..*).*)"],
};
