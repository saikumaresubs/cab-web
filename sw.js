// Offline shell: serve the page from cache when there is no network; always try network first.
// Pictures (map tiles, Wikimedia images): cache-first, so anything already seen also works offline.
const C = "cab-shell-v39", IMG = "cab-img-v2", IMG_MAX = 400;
const IMG_HOSTS = /^server\.arcgisonline\.com$|^tile\.openstreetmap\.org$|^upload\.wikimedia\.org$/;
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(["./", "index.html", "manifest.json", "pyq.html", "pyq-core.js", "nav.js", "weather.js"]))); });
self.addEventListener("activate", e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== C && k !== IMG).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method === "GET" && IMG_HOSTS.test(u.hostname)) {
    e.respondWith(caches.open(IMG).then(c => c.match(e.request).then(hit => hit || fetch(e.request).then(r => {
      if (r.ok || r.type === "opaque") { c.put(e.request, r.clone()); trim(c); }
      return r;
    }))));
    return;
  }
  if (u.origin !== location.origin) return;            // CSV, Wikipedia API and other sites: let the page handle it
  e.respondWith(fetch(e.request, {cache: "no-cache"}).then(r => { const copy = r.clone(); caches.open(C).then(c => c.put(e.request, copy)); return r; })
    .catch(() => caches.match(e.request).then(r => r || caches.match("index.html"))));
});
let trimming = false;
function trim(c) {
  if (trimming) return; trimming = true;
  c.keys().then(ks => Promise.all(ks.slice(0, Math.max(0, ks.length - IMG_MAX)).map(k => c.delete(k)))).finally(() => { trimming = false; });
}
