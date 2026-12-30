import { apiBaseUrl } from "@/lib/client";

export function trackEngagement(
  event: "download_click" | "get_app_click" | "install_accepted" | "install_dismissed" | "ios_instructions",
) {
  try {
    void fetch(apiBaseUrl() + "/api/track/engagement", {
      method: "POST",
      credentials: "include",
      keepalive: true,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ event }),
    }).catch(() => undefined);
  } catch {
    // Tracking must not interrupt the visitor.
  }
}
