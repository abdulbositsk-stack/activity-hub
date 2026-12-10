// Minimal service worker so phones can add Smart Quiz to the home screen.
// Network first; the join page is cached only as an offline fallback.
const CACHE = "smart-quiz-v1";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || !u.pathname.endsWith("/join.html")) return;
  e.respondWith(fetch(e.request).then((r) => { const c = r.clone(); caches.open(CACHE).then((x) => x.put("join.html", c)); return r; }).catch(() => caches.match("join.html")));
});
