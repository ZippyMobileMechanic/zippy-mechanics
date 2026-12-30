"use client";

import Link from "next/link";
import { ReactNode, useEffect, useRef, useState } from "react";
import { trackEngagement } from "@/lib/engagement-client";
import { InstallWindow, notifyInstallChange, saveDismissal, useInstallState } from "@/lib/pwa";

type IconName = "phone" | "android" | "safari" | "share" | "plus" | "check" | "menu" | "download";

export function DownloadIcon({ name, size = 28 }: { name: IconName; size?: number }) {
  const paths: Record<IconName, ReactNode> = {
    phone: <><rect x="6" y="2" width="12" height="20" rx="3" /><path d="M10.5 5h3M11 19h2" /></>,
    android: <><path d="m7 4 2.5 3M17 4l-2.5 3M4 12a8 8 0 0 1 16 0v6H4zM8 12v.1M16 12v.1M8 18v3M16 18v3" /></>,
    safari: <><circle cx="12" cy="12" r="10" /><path d="m16.5 7.5-3 6-6 3 3-6z" /></>,
    share: <><path d="M12 15V3m-4 4 4-4 4 4M8 10H5v11h14V10h-3" /></>,
    plus: <><rect x="3" y="3" width="18" height="18" rx="4" /><path d="M12 8v8m-4-4h8" /></>,
    check: <><circle cx="12" cy="12" r="10" /><path d="m7.5 12 3 3 6-6" /></>,
    menu: <><circle cx="12" cy="12" r="10" /><path d="M12 7h.01M12 12h.01M12 17h.01" strokeWidth="3.5" /></>,
    download: <><path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4" /></>,
  };
  return (
    <svg className="zdl-icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

export function WavingZippy({ size, animated = false }: { size: number; animated?: boolean }) {
  const pic = (
    <picture className="zapp-pic">
      <source type="image/webp" srcSet="/mascot/zippy-waving-128.webp 128w, /mascot/zippy-waving-256.webp 256w, /mascot/zippy-waving-512.webp 512w" sizes={size + "px"} />
      <img src="/mascot/zippy-waving.png" width={size} height={size} alt="" decoding="async" />
    </picture>
  );
  if (!animated) return <span className="zapp-avatar" style={{ width: size, height: size }}>{pic}</span>;
  return (
    <span className="zapp-avatar" style={{ width: size, height: size }}>
      <span className="zapp-dance"><span className="zapp-wave">{pic}</span></span>
    </span>
  );
}

export function DownloadChoices() {
  const { platform } = useInstallState();
  return (
    <div className="zdl-choices">
      {([
        { href: "/download/apple", label: "Download for Apple", icon: "phone" as const, match: platform === "ios" },
        { href: "/download/android", label: "Download for Android", icon: "android" as const, match: platform === "android" },
      ]).map((item) => (
        <Link key={item.href} href={item.href} className={"zdl-choice" + (item.match ? " zdl-match" : "")}>
          <DownloadIcon name={item.icon} size={34} />
          <span className="zdl-choice-text">
            <span>{item.label}</span>
            {item.match ? <small>For this device</small> : null}
          </span>
          <span className="zdl-arrow" aria-hidden="true">›</span>
        </Link>
      ))}
    </div>
  );
}

function Steps({ steps }: { steps: { icon: IconName; text: ReactNode }[] }) {
  return (
    <ol className="zdl-steps">
      {steps.map((step, i) => (
        <li key={i}>
          <span className="zdl-number" aria-hidden="true">{i + 1}</span>
          <span className="zdl-step-text">{step.text}</span>
          <DownloadIcon name={step.icon} />
        </li>
      ))}
    </ol>
  );
}

export function AppleInstructions() {
  const { ready, platform, safari } = useInstallState();
  const counted = useRef(false);
  useEffect(() => {
    if (counted.current) return;
    counted.current = true;
    trackEngagement("ios_instructions");
  }, []);
  return (
    <>
      {ready && safari ? null : ready && platform === "ios" ? (
        <p className="zdl-note"><strong>Open zippymobilemechanic.com in Safari first.</strong> Then follow the steps below to add Zippy to your home screen.</p>
      ) : (
        <p className="zdl-note">If you're using another browser, open zippymobilemechanic.com in Safari first.</p>
      )}
      <Steps steps={[
        { icon: "safari", text: <>Open Zippy in <strong>Safari</strong> on your iPhone.</> },
        { icon: "share", text: <>Tap the <strong>Share</strong> button. On some iPhones, tap the <strong>⋯</strong> menu first to find it.</> },
        { icon: "plus", text: <>Scroll down and tap <strong>Add to Home Screen</strong>.</> },
        { icon: "check", text: <>Tap <strong>Add</strong>. Zippy will appear on your home screen.</> },
      ]} />
    </>
  );
}

export function AndroidInstructions() {
  const { deferred, installed, platform } = useInstallState();
  const [busy, setBusy] = useState(false);

  async function install() {
    if (!deferred || busy) return;
    setBusy(true);
    (window as InstallWindow).__zippyInstallPrompt = null;
    try {
      await deferred.prompt();
      const choice = await deferred.userChoice;
      if (choice.outcome === "accepted") trackEngagement("install_accepted");
      else if (choice.outcome === "dismissed") trackEngagement("install_dismissed");
      if (choice.outcome === "dismissed") saveDismissal();
    } catch {
      // Manual instructions remain available.
    } finally {
      setBusy(false);
      notifyInstallChange();
    }
  }

  return (
    <>
      {installed ? <p className="zdl-note">Zippy is already installed on this device.</p> : null}
      {!installed && deferred ? (
        <button type="button" className="zdl-install" onClick={() => void install()} disabled={busy}>
          <DownloadIcon name="download" size={24} /> Install Zippy
        </button>
      ) : null}
      {platform !== "android" && !installed ? (
        <p className="zdl-note">Open zippymobilemechanic.com on your Android phone.</p>
      ) : null}
      <h2 className="zdl-subtitle">{deferred && !installed ? "Or install from your browser menu" : "Install from your browser"}</h2>
      <Steps steps={[
        { icon: "menu", text: <>Tap the <strong>⋮</strong> menu in your browser.</> },
        { icon: "plus", text: <>Tap <strong>Add to Home screen</strong> or <strong>Install app</strong>.</> },
        { icon: "download", text: <>Tap <strong>Install</strong>. Zippy will appear on your home screen.</> },
      ]} />
    </>
  );
}
