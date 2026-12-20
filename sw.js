const CACHE_NAME = 'aureo-cache-v10';
const ASSETS = [
  './index.html',
  './admin.html',
  './historial.html',
  './seguimiento.html',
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
  // Los scripts propios se consultan primero en red para propagar cambios sin reinstalar la app.
  if (new URL(e.request.url).origin === self.location.origin && /\\.js$/.test(new URL(e.request.url).pathname)) {
    e.respondWith(fetch(e.request, { cache: 'no-store' }).then(response => {
      if (response && response.ok) caches.open(CACHE_NAME).then(cache => cache.put(e.request, response.clone()));
      return response;
    }).catch(() => caches.match(e.request)));
    return;
  }
  // Las navegaciones HTML siempre priorizan la versión publicada más reciente.
  if (e.request.mode === 'navigate') {
    e.respondWith(
      fetch(e.request, { cache: 'no-store' })
        .then(networkResponse => {
          const copy = networkResponse.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(e.request, copy));
          return networkResponse;
        })
        .catch(() => caches.match(e.request).then(cached => cached || caches.match('./index.html')))
    );
    return;
  }
  e.respondWith(
    caches.match(e.request).then(response => {
      if (response) return response;
      return fetch(e.request).then(networkResponse => {
        if (networkResponse && networkResponse.ok) {
          caches.open(CACHE_NAME).then(cache => cache.put(e.request, networkResponse.clone()));
        }
        return networkResponse;
      }).catch(() => caches.match('./index.html'));
    })
  );
});
