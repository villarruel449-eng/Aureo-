const CACHE_NAME = 'aureo-cache-v8';
const ASSETS = [
  './index.html',
  './admin.html',
  './historial.html',
  './seguimiento.html',
  './repartidor.html',
  './firebase-config.js',
  './delivery.html',
  './franquicias.html',
  './manifest.json',
  './icon-72.png',
  './icon-96.png',
  './icon-128.png',
  './icon-144.png',
  './icon-152.png',
  './icon-192.png',
  './icon-384.png',
  './icon-512.png',
  './icon-maskable-192.png',
  './icon-maskable-512.png'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(key => key !== CACHE_NAME)
            .map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const host = new URL(e.request.url).hostname;
  // En vivo: Firestore, geocodificación y mapas siempre van a la red
  if (host.includes('googleapis.com') && host.startsWith('firestore')) return;
  if (host.includes('nominatim') || host.endsWith('tile.openstreetmap.org') || host.includes('google.com') || host.includes('googleapis.com') || host.includes('gstatic.com')) return;
  e.respondWith(
    caches.match(e.request).then(response => {
      if (response) return response;
      return fetch(e.request).then(networkResponse => {
        return caches.open(CACHE_NAME).then(cache => {
          if (e.request.url.startsWith('http')) {
            cache.put(e.request, networkResponse.clone());
          }
          return networkResponse;
        });
      }).catch(() => caches.match('./index.html'));
    })
  );
});
