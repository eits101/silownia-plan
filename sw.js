// Cache-first: aplikacja startuje od razu z pamięci, także przy zawieszonym Wi-Fi w piwnicy.
// W tle sprawdzamy, czy na serwerze jest nowsza wersja; podmieniamy komplet plików naraz i dajemy znać stronie.
const CACHE = 'plan8-pwa-v32';
const ASSETS = [
  './',
  './index.html',
  './tv.html',
  './plan-core.js',
  './export.js',
  './voice-data.js',
  './fonts/anton-latin.woff2',
  './fonts/anton-pl.woff2',
  './fonts/cyfry.woff2',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png'
];
const FONT_TIMEOUT = 2500;

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('plan8-pwa-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const tag = res => res.headers.get('etag') || res.headers.get('last-modified') || '';
let refreshing = null;
function refreshAssets() {
  if (refreshing) return refreshing;
  const ac = new AbortController(), kill = setTimeout(() => ac.abort(), 20000); // zawieszona sieć nie może zablokować kolejnych prób
  refreshing = (async () => {
    const fresh = await Promise.all(ASSETS.map(u => fetch(u, { cache: 'no-cache', signal: ac.signal })));
    if (!fresh.every(r => r.ok)) return;
    const cache = await caches.open(CACHE);
    const old = await Promise.all(ASSETS.map(u => cache.match(u)));
    if (fresh.every((r, i) => old[i] && tag(r) && tag(r) === tag(old[i]))) return;
    await Promise.all(fresh.map((r, i) => cache.put(ASSETS[i], r)));
    for (const c of await self.clients.matchAll({ type: 'window' })) c.postMessage({ type: 'plan8-updated' });
  })().catch(() => {}).finally(() => { clearTimeout(kill); refreshing = null; });
  return refreshing;
}

// Strona prosi o sprawdzenie po starcie i po powrocie z tła (TV i PWA potrafią działać bez przeładowania całymi dniami)
self.addEventListener('message', event => {
  if (event.data && event.data.type === 'plan8-check') event.waitUntil(refreshAssets());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Synchronizacji z GitHubem nigdy nie trzymamy w pamięci
  if (url.hostname === 'api.github.com') return;

  if (url.origin === self.location.origin) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
      try {
        return await fetch(req);
      } catch (e) {
        if (req.mode === 'navigate') return (await cache.match('./index.html')) || Response.error();
        return Response.error();
      }
    })());
    return;
  }

  // Google Fonts: z pamięci, a bez niej najwyżej 2,5 s czekania (potem czcionka systemowa)
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith((async () => {
      const hit = await caches.match(req);
      if (hit) return hit;
      const net = fetch(req).then(res => {
        if (res && (res.ok || res.type === 'opaque')) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
        }
        return res;
      });
      net.catch(() => {});
      const late = new Promise(r => setTimeout(() => r(Response.error()), FONT_TIMEOUT));
      return Promise.race([net, late]).catch(() => Response.error());
    })());
  }
});
