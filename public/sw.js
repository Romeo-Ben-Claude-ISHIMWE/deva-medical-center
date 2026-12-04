/* Deva Medical Center — service worker (app install + offline support).
   Pages: network first, falls back to the last copy, then to offline.html.
   Styles, scripts and images: served from cache instantly and refreshed in the background.
   API calls, uploads and the WhatsApp webhook are never cached. */
const VERSION = 'deva-v1';
const SHELL = ['./', 'offline.html', 'css/site.css', 'js/site.js', 'js/icons.js', 'img/deva-logo.png', 'img/deva-logo-light.png', 'img/deva-mark.png', 'icons/icon-192.png', 'manifest.webmanifest'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (/^\/(api|webhook|uploads|health)(\/|$)/.test(url.pathname) || /\.(mp4|webm)$/.test(url.pathname)) return;

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then((res) => { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); return res; })
        .catch(() => caches.match(req).then((r) => r || caches.match('offline.html')))
    );
    return;
  }
  if (/\.(css|js|png|jpg|jpeg|webp|svg|woff2?|webmanifest)$/.test(url.pathname)) {
    e.respondWith(caches.open(VERSION).then(async (c) => {
      const cached = await c.match(req);
      const fresh = fetch(req).then((res) => { if (res.ok) c.put(req, res.clone()); return res; }).catch(() => cached);
      return cached || fresh;
    }));
  }
});
