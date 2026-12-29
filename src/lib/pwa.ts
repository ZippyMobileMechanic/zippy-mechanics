"use client";

import { useEffect, useState } from "react";
import { isNativeApp } from "@/lib/native";

export const INSTALL_CHANGE = "zippy:install-change";
export const DISMISS_KEY = "zippy-install-dismissed-until";
const INSTALLED_KEY = "zippy-install-completed";

export type Platform = "ios" | "android" | "other";

export interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export type InstallWindow = Window & { __zippyInstallPrompt?: InstallEvent | null };

export function excluded(path: string): boolean {
  return path === "/admin" || path.startsWith("/admin/") || /^\/mechanic\/jobs\/[^/]+\/service(?:\/|$)/.test(path);
}

function mediaMatches(query: string): boolean {
  try {
    return typeof window.matchMedia === "function" && window.matchMedia(query).matches === true;
  } catch {
    return false;
  }
}

export function isMobileDevice(): boolean {
  const ua = navigator.userAgent;
  return (
    detectPlatform() !== "other" ||
    /Mobile|Tablet|Silk|Kindle|BlackBerry|Windows Phone|CriOS|FxiOS|EdgiOS/i.test(ua) ||
    mediaMatches("(pointer: coarse)") ||
    mediaMatches("(any-pointer: coarse)") ||
    window.innerWidth <= 1024
  );
}

export function runningInstalled(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean };
  return Boolean(
    nav.standalone === true ||
    isNativeApp() ||
    mediaMatches("(display-mode: standalone)"),
  );
}

export function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  if (/Android/i.test(ua)) return "android";
  return "other";
}

export function isIOSSafari(): boolean {
  const ua = navigator.userAgent;
  return detectPlatform() === "ios" && /Safari/i.test(ua) &&
    !/CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|DuckDuckGo|Ddg\/|GSA\/|FBAN|FBAV|FB_IAB|Instagram|Line\/|Twitter|Snapchat|TikTok|musical_ly|LinkedInApp|Pinterest/i.test(ua);
}

function store(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Storage can be unavailable in private browsing.
  }
}

export function saveDismissal() {
  store(DISMISS_KEY, String(Date.now() + 14 * 24 * 60 * 60 * 1000));
}

function wasInstalled(): boolean {
  try {
    return localStorage.getItem(INSTALLED_KEY) === "1";
  } catch {
    return false;
  }
}

let installedThisSession = false;

export function notifyInstallChange() {
  window.dispatchEvent(new Event(INSTALL_CHANGE));
}

export function markInstalled() {
  installedThisSession = true;
  store(INSTALLED_KEY, "1");
  (window as InstallWindow).__zippyInstallPrompt = null;
  notifyInstallChange();
}

export function useInstallState() {
  const [state, setState] = useState({
    ready: false,
    platform: "other" as Platform,
    safari: false,
    installed: false,
    running: false,
    deferred: null as InstallEvent | null,
    mobile: false,
  });

  useEffect(() => {
    const update = () => {
      const running = runningInstalled();
      setState({
        ready: true,
        platform: detectPlatform(),
        safari: isIOSSafari(),
        installed: running || installedThisSession || wasInstalled(),
        running,
        deferred: (window as InstallWindow).__zippyInstallPrompt ?? null,
        mobile: isMobileDevice(),
      });
    };
    update();
    const modes = typeof window.matchMedia === "function" ? [window.matchMedia("(display-mode: standalone)")] : [];
    modes.forEach((m) => {
      if (m.addEventListener) m.addEventListener("change", update);
      else m.addListener(update);
    });
    window.addEventListener(INSTALL_CHANGE, update);
    window.addEventListener("pageshow", update);
    window.addEventListener("storage", update);
    window.addEventListener("resize", update);
    return () => {
      modes.forEach((m) => {
        if (m.removeEventListener) m.removeEventListener("change", update);
        else m.removeListener(update);
      });
      window.removeEventListener(INSTALL_CHANGE, update);
      window.removeEventListener("pageshow", update);
      window.removeEventListener("storage", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  return state;
}

export function useInstallController() {
  useEffect(() => {
    const w = window as InstallWindow;
    const onPrompt = (e: Event) => {
      if (detectPlatform() !== "android" || isNativeApp()) return;
      e.preventDefault();
      w.__zippyInstallPrompt = e as InstallEvent;
      // The browser offers installation again if a previously installed app was removed.
      installedThisSession = false;
      store(INSTALLED_KEY, null);
      notifyInstallChange();
    };
    const onInstalled = () => markInstalled();
    // An event captured before hydration means Android can install the app.
    if (w.__zippyInstallPrompt) {
      store(INSTALLED_KEY, null);
      notifyInstallChange();
    }
    // The head script captures events; also accept events if that script is unavailable.
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);

    if ("serviceWorker" in navigator && !isNativeApp() && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => undefined);
    }
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);
}
