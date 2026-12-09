const CACHE_NAME = "sana-language-v1.4.0-alpha.10-lens-r17";
const APP_SHELL = [
  "./",
  "./index.html",
  "./lens/",
  "./lens/index.html",
  "./lens/lens.webmanifest",
  "./lens/optics.js?v=15",
  "./lens/live-worker.js?v=15",
  "./sana-numerals.js",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/apple-touch-icon.png",
  "./icons/favicon-32.png"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key.startsWith("sana-language-") && key !== CACHE_NAME).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", event => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request, { cache: "no-store" })
        .then(response => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(async () => { const cached = await caches.match(event.request, {ignoreSearch:true}); if (cached) return cached; const relative = url.pathname.replace(new URL(self.registration.scope).pathname, ""); if (relative === "" || relative === "index.html") return (await caches.match("./index.html")) || Response.error(); if (relative === "lens" || relative === "lens/" || relative === "lens/index.html") return (await caches.match("./lens/index.html")) || Response.error(); return Response.error(); })
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;
      return fetch(event.request).then(response => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy));
        }
        return response;
      });
    })
  );
});
