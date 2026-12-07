// PG Manager — High Performance Service Worker
const CACHE_NAME = "pg-manager-v2";
const STATIC_ASSETS = [
  "/",
  "/index.html",
  "/manifest.json",
  "/favicon.svg",
  "/pwa-192x192.png",
  "/pwa-512x512.png",
  "/apple-touch-icon.png",
];

// Install: Cache critical shell assets
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .then(() => self.skipWaiting())
      .catch((err) => {
        console.warn("[SW] Cache addAll skipped during install:", err);
      })
  );
});

// Activate: Purge old cache generations
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.map((key) => {
            if (key !== CACHE_NAME) {
              return caches.delete(key);
            }
          })
        )
      )
      .then(() => self.clients.claim())
  );
});

// Fetch: Strategy based on request type
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip cross-origin or non-GET requests (e.g. POST /api/...)
  if (request.method !== "GET" || url.origin !== self.location.origin) {
    return;
  }

  // Bypass API requests from offline shell caching
  if (url.pathname.startsWith("/api/")) {
    return;
  }

  // Bypass Vite internal dev requests
  if (
    url.pathname.startsWith("/@vite/") ||
    url.pathname.startsWith("/@fs/") ||
    url.pathname.startsWith("/@id/") ||
    url.pathname.includes("vite") ||
    url.pathname.includes("hot-update")
  ) {
    return;
  }

  // HTML Navigation or SPA Route requests (e.g. /owner/dashboard, /customer/home)
  const isHtmlNavigation =
    request.mode === "navigate" ||
    request.destination === "document" ||
    (request.headers.get("accept") && request.headers.get("accept").includes("text/html")) ||
    (!url.pathname.includes(".") && !url.pathname.startsWith("/api/"));

  if (isHtmlNavigation) {
    event.respondWith(
      fetch(request).catch(async () => {
        const cachedShell = await caches.match("/index.html");
        if (cachedShell) return cachedShell;
        const cachedRoot = await caches.match("/");
        if (cachedRoot) return cachedRoot;
        return new Response(
          `<!DOCTYPE html><html><head><meta charset="utf-8"><title>PG Manager</title><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;background:#0f172a;color:#fff;"><div style="text-align:center;padding:24px;"><h1 style="font-size:22px;margin-bottom:8px;">Network Disconnected</h1><p style="color:#94a3b8;font-size:14px;margin-bottom:16px;">PG Manager server is currently unreachable. Please verify that your server is running.</p><button onclick="window.location.reload()" style="background:#6366f1;color:#fff;border:none;padding:10px 20px;border-radius:12px;cursor:pointer;font-weight:600;">Retry</button></div></body></html>`,
          { headers: { "Content-Type": "text/html; charset=utf-8" } }
        );
      })
    );
    return;
  }

  // Static Assets (Scripts, CSS, Fonts, Images)
  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      if (cachedResponse) {
        // Fetch background update for cache (Stale-While-Revalidate)
        fetch(request)
          .then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
              caches.open(CACHE_NAME).then((cache) => cache.put(request, networkResponse));
            }
          })
          .catch(() => {});
        return cachedResponse;
      }

      return fetch(request)
        .then((networkResponse) => {
          if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== "basic") {
            return networkResponse;
          }
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, responseToCache));
          return networkResponse;
        })
        .catch(() => {
          // Graceful offline fallback for assets: return 504 rather than an uncaught promise rejection
          return new Response("", { status: 504, statusText: "Offline Asset Not Found" });
        });
    })
  );
});
