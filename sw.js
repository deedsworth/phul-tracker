const CACHE_NAME = 'phul-plus-2set-v1';

const APP_SHELL = [
  './',
  './index.html'
];

// Scripts loaded with crossorigin="anonymous" in index.html
const CORS_CDNS = [
  'https://unpkg.com/react@18/umd/react.production.min.js',
  'https://unpkg.com/react-dom@18/umd/react-dom.production.min.js',
  'https://unpkg.com/@babel/standalone/babel.min.js',
  'https://unpkg.com/lucide@0.460.0/dist/umd/lucide.min.js'
];

// Scripts loaded without crossorigin attribute
const NOCORS_CDNS = [
  'https://cdn.tailwindcss.com'
];

// 1. INSTALL: Pre-cache app shell & CDN libraries
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      // Cache local app files first
      await cache.addAll(APP_SHELL);

      // Pre-cache CORS CDN scripts
      await Promise.allSettled(
        CORS_CDNS.map(async (url) => {
          const res = await fetch(new Request(url, { mode: 'cors', redirect: 'follow' }));
          if (res && res.ok) await cache.put(url, res);
        })
      );

      // Pre-cache non-CORS CDN scripts (Tailwind)
      await Promise.allSettled(
        NOCORS_CDNS.map(async (url) => {
          const res = await fetch(new Request(url, { mode: 'no-cors', redirect: 'follow' }));
          if (res) await cache.put(url, res);
        })
      );
    })
  );
  self.skipWaiting();
});

// 2. ACTIVATE: Clean up older cache versions
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

// 3. FETCH: Instant Cache-First / Stale-While-Revalidate
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(event.request);

      // Background network update (never blocks offline/weak-signal launch)
      const networkFetch = fetch(event.request)
        .then((response) => {
          if (response && (response.ok || response.type === 'opaque')) {
            cache.put(event.request, response.clone());
          }
          return response;
        })
        .catch(() => null);

      // Serve cached asset immediately if available
      if (cached) {
        event.waitUntil(networkFetch);
        return cached;
      }

      // First-time load fallback
      const networkResponse = await networkFetch;
      if (networkResponse) return networkResponse;

      // Offline navigation fallback
      if (event.request.mode === 'navigate') {
        return cache.match('./index.html');
      }
    })
  );
});
