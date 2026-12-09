// Pooja Decor service worker.
// Pages: always the network first, so every visit gets the newest version (the cache is only a fallback offline).
// Scripts and styles carry a ?v= stamp, so a new stamp is a new file.
// Images, video, fonts and frames: served from the cache instantly and refreshed in the background.
const CACHE = 'pd-202612091624';

self.addEventListener('install', (e) => { self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  const isPage = req.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('/');
  const isCode = /\.(js|css)$/.test(url.pathname);
  if (isPage || isCode) {
    e.respondWith((async () => {
      try {
        const fresh = await fetch(req, { cache: 'no-cache' });
        if (fresh.ok) { const c = await caches.open(CACHE); c.put(req, fresh.clone()); }
        return fresh;
      } catch (_) {
        const hit = await caches.match(req);
        return hit || Response.error();
      }
    })());
    return;
  }
  if (/\.(webp|jpg|jpeg|png|woff2|mp4|svg)$/.test(url.pathname) && !req.headers.has('range')) {
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      const hit = await c.match(req);
      const net = fetch(req).then((r) => { if (r.ok && r.status === 200) c.put(req, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    })());
  }
});
