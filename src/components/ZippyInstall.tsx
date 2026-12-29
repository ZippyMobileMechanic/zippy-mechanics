"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CSSProperties, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { DownloadChoices, WavingZippy } from "@/components/DownloadApp";
import { excluded, saveDismissal, useInstallController, useInstallState } from "@/lib/pwa";

export function GetAppLink() {
  const pathname = usePathname() || "/";
  if (excluded(pathname)) return null;
  return <Link href="/download" className="zapp-link">Get the app</Link>;
}

export function ZippyInstall() {
  useInstallController();
  const pathname = usePathname() || "/";
  const state = useInstallState();
  const [openPath, setOpenPath] = useState<string | null>(null);
  const fabRef = useRef<HTMLButtonElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  const visible =
    state.ready &&
    !excluded(pathname) &&
    pathname !== "/download" && !pathname.startsWith("/download/") &&
    !state.installed &&
    ((state.platform === "ios" && state.safari) || state.platform === "android");
  const open = visible && openPath === pathname;

  useEffect(() => {
    setOpenPath(null);
  }, [pathname]);

  const close = useCallback(() => {
    setOpenPath(null);
    saveDismissal();
    fabRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    const onChat = (e: Event) => {
      if (e.target instanceof Element && e.target.closest(".zchat-fab")) setOpenPath(null);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("click", onChat);
    closeRef.current?.focus({ preventScroll: true });
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("click", onChat);
    };
  }, [open, close]);


  // Center the app circle just above Ask Zippy, including above bottom navigation.
  const [position, setPosition] = useState<{ bottom: number; right: number; size: number } | null>(null);
  useLayoutEffect(() => {
    if (!visible) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const chat = document.querySelector<HTMLElement>(".zchat-fab");
      let next = { bottom: 16, right: 14, size: 60 };
      if (chat) {
        const rect = chat.getBoundingClientRect();
        const size = Math.round(rect.height) || 60;
        const right = Math.round(window.innerWidth - (rect.left + rect.right + size) / 2);
        next = {
          bottom: Math.round(window.innerHeight - rect.top + 10),
          right: Math.max(8, Math.min(right, window.innerWidth - size - 8)),
          size,
        };
      }
      setPosition((prev) =>
        prev && prev.bottom === next.bottom && prev.right === next.right && prev.size === next.size ? prev : next,
      );
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(measure);
    };
    measure();
    const chatRoot = document.querySelector(".zchat-root");
    const mutations = new MutationObserver(schedule);
    if (chatRoot) mutations.observe(chatRoot, { attributes: true, subtree: true, attributeFilter: ["class"], childList: true });
    mutations.observe(document.body, { childList: true });
    const resize = new ResizeObserver(schedule);
    if (chatRoot) resize.observe(chatRoot);
    window.addEventListener("resize", schedule);
    window.addEventListener("orientationchange", schedule);
    window.visualViewport?.addEventListener("resize", schedule);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      mutations.disconnect();
      resize.disconnect();
      window.removeEventListener("resize", schedule);
      window.removeEventListener("orientationchange", schedule);
      window.visualViewport?.removeEventListener("resize", schedule);
    };
  }, [visible, pathname]);

  if (!visible || !position) return null;

  return (
    <div className="zapp-root" style={{ bottom: position.bottom, right: position.right, width: position.size, "--zapp-bottom": position.bottom + "px" } as CSSProperties}>
      {open ? (
        <section id="zippy-install-sheet" className="zapp-sheet" role="dialog" aria-modal="false" aria-labelledby="zippy-install-title">
          <button ref={closeRef} type="button" className="zapp-close" aria-label="Close app choices" onClick={close}>
            <span aria-hidden="true">✕</span>
          </button>
          <div className="zapp-head">
            <WavingZippy size={54} animated />
            <div>
              <h2 id="zippy-install-title">Get the Zippy app</h2>
              <p>Choose your phone to add Zippy to your home screen.</p>
            </div>
          </div>
          <div onClick={(e) => {
            if (e.target instanceof Element && e.target.closest("a")) setOpenPath(null);
          }}>
            <DownloadChoices />
          </div>
        </section>
      ) : null}
      <button
        ref={fabRef}
        type="button"
        className="zapp-fab"
        aria-label="Get the Zippy app"
        title="Get the Zippy app"
        aria-expanded={open}
        aria-controls={open ? "zippy-install-sheet" : undefined}
        onClick={() => {
          if (open) close();
          else {
            document.querySelector<HTMLButtonElement>(".zchat-panel .zchat-close")?.click();
            setOpenPath(pathname);
          }
        }}
      >
        <WavingZippy size={position.size - 4} animated />
        <span className="zapp-label" aria-hidden="true">App</span>
      </button>
    </div>
  );
}
