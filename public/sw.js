/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
const CACHE = 'changuito-v6';
const PRECACHE = ['/', '/brand/changuito-256.webp', '/brand/changuito-512.webp', '/brand/changuito-768.webp', '/arte/volcanes-dia.webp', '/arte/autopista-dia.webp', '/arte/autopista-flores.webp', '/arte/volcanes-noche.webp', '/arte/autopista-noche.webp', '/arte/estrellas.svg', '/brand/changuito-cara.webp', '/fonts/archivo.woff2', '/fonts/dm-sans.woff2'];

// La escena de arranque sale primero del telefono y se actualiza por detras:
// asi aparece al instante aunque la red este lenta.
const ARRANQUE = /^\/(arte\/((volcanes|autopista)-(dia|noche|flores)\.webp|estrellas\.svg)|brand\/changuito-(256|512|768)\.webp)$/;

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
  const url = new URL(e.request.url);
  if (url.origin === self.location.origin && ARRANQUE.test(url.pathname)) {
    e.respondWith(caches.open(CACHE).then(function(c) {
      return c.match(e.request).then(function(guardada) {
        const red = fetch(e.request).then(function(r) {
          if (r.status !== 200) return r;
          return c.put(e.request, r.clone()).then(function() { return r; }, function() { return r; });
        });
        if (!guardada) return red;
        e.waitUntil(red.catch(function() {}));
        return guardada;
      });
    }));
    return;
  }
  e.respondWith(
    fetch(e.request).catch(function() {
      return caches.match(e.request);
    })
  );
});
