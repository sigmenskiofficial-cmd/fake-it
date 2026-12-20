/* Fake It offline support for the web version (not used inside the Android app).
   Network first, so an online visit always gets the newest files; the cache is the fallback when offline. */
var CACHE = 'fakeit-v6';
var FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'js/data.js', 'js/bg.js', 'js/hints.js', 'js/modes-data.js', 'js/i18n.js', 'js/engine.js', 'js/app.js',
  'fonts/nunito-latin-wght-normal.woff2', 'fonts/nunito-cyrillic-wght-normal.woff2', 'fonts/rubik-latin-wght-normal.woff2', 'fonts/rubik-cyrillic-wght-normal.woff2', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) { return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(fetch(req).then(function (res) {
    if (res && res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
    return res;
  }).catch(function () {
    return caches.match(req, { ignoreSearch: true }).then(function (hit) { return hit || caches.match('index.html'); });
  }));
});
