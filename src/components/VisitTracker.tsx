"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { apiBaseUrl } from "@/lib/client";

const THROTTLE_MS = 30 * 60 * 1000;

const HOME_SECTIONS: Record<string, string> = {
  "for-customers": "customers",
  "join-for-free": "join_free",
  "for-dealerships": "dealerships",
  "for-mechanics": "mechanics",
  "for-dealership-techs": "mechanics",
};

/** Per-tab throttle so refreshes and repeat views of the same area don't inflate counts. */
function throttled(key: string): boolean {
  try {
    const now = Date.now();
    const last = Number(sessionStorage.getItem("zippy_track_" + key) ?? "0");
    if (last && now - last < THROTTLE_MS) return true;
    sessionStorage.setItem("zippy_track_" + key, String(now));
  } catch {
    // sessionStorage unavailable: still send, the server de-duplicates within 60 seconds.
  }
  return false;
}

function send(payload: { path: string; search: string; hash: string; area?: string }) {
  try {
    void fetch(apiBaseUrl() + "/api/track", {
      method: "POST",
      credentials: "include",
      keepalive: true,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    }).catch(() => undefined);
  } catch {
    // ignore
  }
}

/**
 * Sends page views for client-side navigation (full page loads are counted on the server)
 * and section views for the sections of the home page.
 */
export function VisitTracker() {
  const pathname = usePathname();
  const firstLoad = useRef(true);

  useEffect(() => {
    if (!pathname || pathname === "/admin" || pathname.startsWith("/admin/")) {
      firstLoad.current = false;
      return;
    }
    const initial = firstLoad.current;
    firstLoad.current = false;
    const search = window.location.search;
    const hash = window.location.hash;
    const routeKey = "route:" + pathname + search + hash;
    if (initial) {
      // The server already counted this page load; just remember it for the throttle.
      try {
        sessionStorage.setItem("zippy_track_" + routeKey, String(Date.now()));
      } catch {
        // ignore
      }
    } else if (!throttled(routeKey)) {
      send({ path: pathname, search, hash });
    }

    if (pathname !== "/" || typeof IntersectionObserver === "undefined") return;
    const seen = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const area = HOME_SECTIONS[entry.target.id];
          if (!area || seen.has(area)) continue;
          seen.add(area);
          observer.unobserve(entry.target);
          if (!throttled("section:" + area)) send({ path: "/", search: "", hash: "", area });
        }
      },
      { threshold: 0.5 },
    );
    for (const id of Object.keys(HOME_SECTIONS)) {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [pathname]);

  return null;
}
