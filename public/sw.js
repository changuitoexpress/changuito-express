/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
const CACHE = 'changuito-v8';
const PRECACHE = ['/', '/brand/changuito-384.webp', '/brand/changuito-512.webp', '/brand/changuito-cara.webp', '/fonts/archivo.woff2', '/fonts/dm-sans.woff2'];
const ESCENA = ['volcanes-dia', 'volcanes-tarde', 'volcanes-noche', 'autopista-dia', 'autopista-tarde', 'autopista-noche', 'autopista-flores'];

// La escena de arranque sale primero del telefono y se actualiza por detras:
// asi aparece al instante aunque la red este lenta.
const ARRANQUE = /^\/(arte\/((volcanes|autopista)-(dia|tarde|noche|flores)\.(avif|webp)|estrellas\.svg)|brand\/changuito-(256|384|512)\.webp)$/;

self.addEventListener('install', function(e) {
  e.waitUntil(
    caches.open(CACHE).then(function(c) {
      // De la escena se guarda lo que el telefono ya bajo al abrir, sin pedir nada mas a la red.
      const yaBajadas = ESCENA.map(function(n) { return '/arte/' + n + '.avif'; }).concat(ESCENA.map(function(n) { return '/arte/' + n + '.webp'; }), '/arte/estrellas.svg?v=2');
      return c.addAll(PRECACHE).then(function() {
        return Promise.all(yaBajadas.map(function(u) {
          return fetch(u, { cache: 'only-if-cached', mode: 'same-origin' }).then(function(r) {
            return r.status === 200 ? c.put(u, r) : undefined;
          }).catch(function() {});
        }));
      });
    })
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

// Al tocar el aviso de pedido nuevo se abre la app (o se trae al frente si ya estaba).
self.addEventListener('notificationclick', function(e) {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function(ventanas) {
      return ventanas.length > 0 ? ventanas[0].focus() : self.clients.openWindow('/');
    })
  );
});
