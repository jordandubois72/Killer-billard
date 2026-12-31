/* Killer Darts hors ligne. Ne touche qu'à ses propres copies : le Killer et Kalos vivent sur la même adresse. */
const PRE = "kdarts-", CACHE = PRE + "44466541", ASSETS = ["./", "app.css", "fonts/barlow-400.woff2", "fonts/barlow-600.woff2", "fonts/barlow-condensed-600.woff2", "fonts/barlow-condensed-700.woff2", "fonts/rye.woff2", "fonts/sancreek.woff2", "game.js", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png", "img/1.jpg", "img/10.jpg", "img/2.jpg", "img/3.jpg", "img/4.jpg", "img/5.jpg", "img/6.jpg", "img/7.jpg", "img/8.jpg", "img/9.jpg", "img/papier.webp", "img/papier2.webp", "img/saloon.jpg", "index.html", "manifest.webmanifest", "three.js"];
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith(PRE) && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin || r.headers.has("range")) return;
  e.respondWith(caches.open(CACHE).then(c => c.match(r, { ignoreSearch: true }).then(hit => hit || fetch(r).then(res => { if (res.ok) c.put(r, res.clone()); return res; }).catch(() => r.mode === "navigate" ? c.match("index.html") : Response.error()))));
});
