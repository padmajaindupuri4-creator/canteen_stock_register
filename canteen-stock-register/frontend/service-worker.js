const CACHE_NAME = 'canteen-stock-register-v10';
const ASSETS_TO_CACHE = [
  '/',
  '/index.html',
  '/dashboard.html',
  '/stock.html',
  '/sales.html',
  '/predictions.html',
  '/logs.html',
  '/css/style.css',
  '/js/api.js',
  '/js/app.js',
  '/js/voice.js',
  '/images/full_logo.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(ASSETS_TO_CACHE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.filter(name => name !== CACHE_NAME).map(name => caches.delete(name))
      );
    })
  );
});

self.addEventListener('fetch', event => {
  // We only want to cache GET requests for static assets to allow offline layout loading.
  // API requests should always go to network first or fail gracefully.
  if (event.request.method !== 'GET') return;
  
  const isApi = event.request.url.includes('/api/');

  if (isApi) {
    // Network first for API calls, no cache fallback needed as live data is required
    event.respondWith(fetch(event.request));
  } else {
    // Stale-while-revalidate for static assets
    event.respondWith(
      caches.match(event.request).then(cachedResponse => {
        const fetchPromise = fetch(event.request).then(networkResponse => {
          caches.open(CACHE_NAME).then(cache => {
            cache.put(event.request, networkResponse.clone());
          });
          return networkResponse;
        }).catch(() => {});
        return cachedResponse || fetchPromise;
      })
    );
  }
});
