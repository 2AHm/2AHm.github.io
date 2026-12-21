/* PHYSICIST AHMED · service worker
   بيخزن ملفات التطبيق كلها عشان يفتح من غير نت. غيّر رقم النسخة مع كل تحديث. */
var CACHE = 'pa-v3';

var ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/app.css',
  './assets/app.js',
  './assets/guide.json',
  './assets/fonts/Ruqaa-400-ar.woff2',
  './assets/fonts/Ruqaa-400-lat.woff2',
  './assets/fonts/Ruqaa-700-ar.woff2',
  './assets/fonts/Ruqaa-700-lat.woff2',
  './assets/fonts/Alexandria-400-ar.woff2',
  './assets/fonts/Alexandria-400-lat.woff2',
  './assets/fonts/IBMPlexAr-500-ar.woff2',
  './assets/fonts/IBMPlexAr-500-lat.woff2',
  './assets/fonts/IBMPlexAr-700-ar.woff2',
  './assets/fonts/IBMPlexAr-700-lat.woff2',
  './assets/fonts/Sora-400-lat.woff2',
  './assets/fonts/Sora-600-lat.woff2',
  './assets/img/icon-192.png',
  './assets/img/icon-512.png',
  './assets/img/icon-maskable-512.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return c.addAll(ASSETS);
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) { if (k !== CACHE) return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== location.origin) return;

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put('./index.html', copy); });
        return res;
      }).catch(function () {
        return caches.match('./index.html').then(function (r) { return r || caches.match('./'); });
      })
    );
    return;
  }

  e.respondWith(
    caches.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.status === 200 && res.type === 'basic') {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      });
    })
  );
});
