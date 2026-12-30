"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { DownloadChoices, WavingZippy } from "@/components/DownloadApp";
import { trackEngagement } from "@/lib/engagement-client";
import { excluded, saveDismissal, useInstallController, useInstallState } from "@/lib/pwa";

export function GetAppLink() {
  const pathname = usePathname() || "/";
  if (excluded(pathname)) return null;
  return (
    <Link
      href="/download"
      className="zapp-link"
      onClick={() => trackEngagement("get_app_click")}
      onAuxClick={(e) => { if (e.button === 1) trackEngagement("get_app_click"); }}
    >
      Get the app
    </Link>
  );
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
    !state.running &&
    state.mobile;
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


  if (!visible) return null;

  return (
    <div className="zapp-root">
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
        aria-label="Download App"
        title="Download App"
        aria-expanded={open}
        aria-controls={open ? "zippy-install-sheet" : undefined}
        onClick={() => {
          if (open) close();
          else {
            trackEngagement("download_click");
            document.querySelector<HTMLButtonElement>(".zchat-panel .zchat-close")?.click();
            setOpenPath(pathname);
          }
        }}
      >
        <span className="zapp-circle">
          <WavingZippy size={56} animated />
        </span>
        <span className="zapp-label" aria-hidden="true">Download App</span>
      </button>
    </div>
  );
}
