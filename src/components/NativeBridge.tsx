"use client";

import { useEffect } from "react";
import { api } from "@/lib/client";
import { isNativeApp } from "@/lib/native";

export function NativeBridge() {
  useEffect(() => {
    if (!isNativeApp()) return;
    let cancelled = false;

    void (async () => {
      const { SplashScreen } = await import("@capacitor/splash-screen");
      const { StatusBar, Style } = await import("@capacitor/status-bar");
      await StatusBar.setStyle({ style: Style.Light }).catch(() => undefined);
      await StatusBar.setBackgroundColor({ color: "#0a0a0a" }).catch(() => undefined);
      await SplashScreen.hide().catch(() => undefined);

      const me = await api<{ user: { id: string } | null }>("/api/me").catch(() => ({ user: null }));
      if (!me.user || cancelled) return;

      const { PushNotifications } = await import("@capacitor/push-notifications");
      const permission = await PushNotifications.requestPermissions();
      if (permission.receive !== "granted") return;
      await PushNotifications.addListener("registration", (token) => {
        const platform = /iphone|ipad|ipod/i.test(navigator.userAgent) ? "ios" : "android";
        void api("/api/push/native", {
          method: "POST",
          body: JSON.stringify({ token: token.value, platform }),
        }).catch(() => undefined);
      });
      await PushNotifications.addListener("pushNotificationActionPerformed", (event) => {
        const url = event.notification.data?.url;
        if (typeof url === "string" && url.startsWith("/")) window.location.assign(url);
      });
      await PushNotifications.register();
    })().catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, []);

  return null;
}
