/* فاصل — service worker: the shell only. The game itself is live over the socket. */
var CACHE = 'fasel-v5';
var SHELL = [
  '/play.html',
  '/display.html',
  '/css/style.css',
  '/css/fonts.css',
  '/js/i18n.js',
  '/js/sfx.js',
  '/js/render.js',
  '/js/play.js',
  '/js/ios-install.js',
  '/vendor/qrcode.js',
  '/fonts/BalooBhaijaan2-400-800-arabic.woff2',
  '/fonts/BalooBhaijaan2-400-800-latin.woff2',
  '/fonts/Cairo-300-900-arabic.woff2',
  '/fonts/Cairo-300-900-latin.woff2',
  '/manifest.webmanifest',
  '/display-manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(SHELL.map(function (u) {
      return c.add(new Request(u, { cache: 'reload' })).catch(function () {});
    }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.indexOf('/ws') === 0 || url.pathname.indexOf('/api/') === 0) return;

  /* pages: network first so a deploy lands, cached shell as the offline fallback */
  var isPage = req.mode === 'navigate' ||
    url.pathname === '/' ||
    url.pathname.indexOf('/r/') === 0 ||
    url.pathname.indexOf('/play') === 0 ||
    url.pathname.indexOf('/display') === 0 ||
    url.pathname.indexOf('/host') === 0;

  if (isPage) {
    e.respondWith(fetch(req).then(function (res) {
      var copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put(req, copy); });
      return res;
    }).catch(function () {
      return caches.match(req).then(function (hit) {
        if (hit) return hit;
        var fallback = url.pathname.indexOf('/display') === 0 ? '/display.html' : '/play.html';
        return caches.match(fallback).then(function (f) { return f || fetch(req); });
      });
    }));
    return;
  }

  e.respondWith(fetch(req).then(function (res) {
    if (res && res.status === 200 && res.type === 'basic') {
      var copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put(req, copy); });
    }
    return res;
  }).catch(function () {
    return caches.match(req);
  }));
});
