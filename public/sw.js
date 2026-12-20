const CACHE_NAME = 'radiotedu-togg-shell-v1';
const STATIC_ASSETS = [
  '/',
  '/manifest.webmanifest',
  '/assets/logo-radiotedu.png',
  '/assets/hero-brand.png',
  '/assets/stations/radiotedu.png',
  '/assets/stations/classic.png',
  '/assets/stations/jazz.png',
  '/assets/stations/lofi.png',
  '/assets/stations/energize.png',
  '/assets/stations/rock.png',
  '/assets/stations/maincharacter.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS)).catch(() => undefined),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))),
    ),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // Never cache live audio streams, RSS proxy, or external media
  if (
    url.origin !== self.location.origin ||
    url.pathname.startsWith('/api/')
  ) {
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request)
        .then((response) => {
          if (response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => undefined);
          }
          return response;
        })
        .catch(() => caches.match('/'));
    }),
  );
});
