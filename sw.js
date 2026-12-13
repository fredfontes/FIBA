const CACHE_NAME = 'fiba-pwa-v1';
const CORE_ASSETS = [
  './',
  './index.html',
  './studio.html',
  './manifest.webmanifest',
  './assets/fiba-logo.svg',
  './assets/fiba-logo.png',
  './game/app.js',
  './game/storage.js',
  './game/sound.js',
  './game/shields.js',
  './game/tactics.js',
  './game/tournament.js',
  './game/courts.js',
  './game/matchEngine.js',
  './studio/app.js',
  './studio/styles.css',
  './studio/data/clubs.js',
  './studio/engine/playerModel.js',
  './studio/engine/animations.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(event.request, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});
