// Przewodnik po remoncie: osobna pamięć, żeby jego 2 MB nie opóźniały aktualizacji aplikacji z planem.
// Instalacja bierze stronę świeżo pobraną przez przeglądarkę, żeby przy słabym zasięgu nie ściągać jej drugi raz.
// Otwiera się od razu z pamięci, a nowszą wersję pobiera w tle i pokazuje przy następnym otwarciu.
const C = 'remont-v1';
const PLIKI = ['./', './manifest.webmanifest', './ikona-180.png', './ikona-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(PLIKI)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('remont-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== self.location.origin) return;
  const nav = r.mode === 'navigate';
  e.respondWith(caches.open(C).then(async c => (await c.match(nav ? './' : r, { ignoreSearch: true })) || fetch(r)));
  if (nav) e.waitUntil(fetch('./', { cache: 'no-cache' }).then(async s => { if (s.ok) await (await caches.open(C)).put('./', s); }).catch(() => {}));
});
