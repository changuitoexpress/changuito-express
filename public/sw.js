/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
const CACHE = 'changuito-v4';
const PRECACHE = ['/', '/brand/changuito-256.webp', '/brand/changuito-512.webp', '/brand/changuito-cara.webp', '/fonts/lilita-one.woff2', '/fonts/dm-sans.woff2'];

self.addEventListener('install', function(e) {
  e.waitUntil(
    caches.open(CACHE).then(function(c) { return c.addAll(PRECACHE); })
  );
  self.skipWaiting();
});

self.addEventListener('activate', function(e) {
  e.waitUntil(
    caches.keys().then(function(keys) {
      return Promise.all(
        keys.filter(function(k) { return k !== CACHE; })
            .map(function(k) { return caches.delete(k); })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', function(e) {
  if (e.request.method !== 'GET') return;
  if (e.request.url.includes('supabase.co')) return;
  e.respondWith(
    fetch(e.request).catch(function() {
      return caches.match(e.request);
    })
  );
});
