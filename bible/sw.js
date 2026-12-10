/* 말씀·찬송가 통독방 — Service Worker
   목적: 한 번 열어 둔 화면은 인터넷이 없어도 열리게 하고, 내용을 고치면 다음 방문에 바로 반영되게 한다.
   전략: network-first (항상 최신을 먼저 시도하고, 실패하면 캐시로 대신한다) */

var CACHE = 'bible-pwa-v1';
var PRECACHE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-192.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png',
  './favicon.ico',
  './favicon.svg',
  './favicon-32.png',
  './favicon-16.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil((async function () {
    var cache = await caches.open(CACHE);
    await Promise.all(PRECACHE.map(function (url) {
      return cache.add(new Request(url, { cache: 'reload' })).catch(function () { /* 개별 파일 실패는 무시 */ });
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', function (event) {
  event.waitUntil((async function () {
    var keys = await caches.keys();
    await Promise.all(keys.map(function (key) {
      if (key.indexOf('bible-pwa-') === 0 && key !== CACHE) return caches.delete(key);
      return undefined;
    }));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;

  var url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  var scopePath = new URL(self.registration.scope).pathname;
  if (url.pathname.indexOf(scopePath) !== 0) return;

  event.respondWith((async function () {
    try {
      var response = await fetch(request, { cache: 'no-cache' });
      if (response && response.status === 200 && response.type === 'basic') {
        var cache = await caches.open(CACHE);
        cache.put(request, response.clone());
      }
      return response;
    } catch (error) {
      var cached = await caches.match(request, { ignoreSearch: true });
      if (cached) return cached;
      if (request.mode === 'navigate') {
        var shell = await caches.match('./index.html');
        if (shell) return shell;
      }
      throw error;
    }
  })());
});
