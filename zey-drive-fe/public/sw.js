/* Zey Drive service worker: network-first pages with an offline fallback, cache-first static assets. */
const CACHE_NAME = "zeydrive-v6";
const OFFLINE_FALLBACK_PAGE = "/offline.html";
const PRECACHE = [OFFLINE_FALLBACK_PAGE, "/icon-192.png", "/icon-512.png", "/apple-touch-icon.png", "/logo.svg?v=2"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE)));
  self.skipWaiting();
});

// Drop caches from older versions (habeshadrive-v1/v2, earlier zeydrive builds).
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  // Only same-origin requests; never cache API calls, payment pages or auth.
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(() => caches.match(OFFLINE_FALLBACK_PAGE)));
    return;
  }

  const isStatic =
    url.pathname.startsWith("/_next/static/") ||
    ["style", "script", "font", "image"].includes(request.destination);

  if (isStatic) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            if (response.ok && response.type === "basic") {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return response;
          })
      )
    );
  }
});
