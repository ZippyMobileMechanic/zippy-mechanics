// Minimal service worker for installing Zippy. Nothing is cached:
// every request, including account, payment and API requests, goes to the network.
self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || request.mode !== "navigate") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;
  event.respondWith(
    fetch(request).catch(() =>
      new Response(
        "<!doctype html><html lang=\"en\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>Zippy is offline</title><body style=\"background:#000;color:#f5c542;font-family:sans-serif;text-align:center;padding:40px 20px\"><h1>You're offline</h1><p>Connect to the internet and try again.</p><p><a style=\"color:#f5c542\" href=\"/\">Try again</a></p></body></html>",
        { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } },
      ),
    ),
  );
});
