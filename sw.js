const CACHE_NAME = 'study-quest-v19';
const URLS_TO_CACHE = [
  './',
  './index.html',
  './css/base.css',
  './css/buttons.css',
  './css/header.css',
  './css/layout.css',
  './css/tasks.css',
  './css/modals.css',
  './css/reward.css',
  './css/home.css',
  './css/log-modal.css',
  './css/celebration.css',
  './css/subject.css',
  './css/streak.css',
  './js/config.js',
  './js/utils.js',
  './js/motion.js',
  './js/icons.js',
  './js/storage.js',
  './js/audio.js',
  './js/fx.js',
  './js/scenes.js',
  './js/markdown.js',
  './js/tasks.js',
  './js/streak.js',
  './js/render.js',
  './js/home.js',
  './js/subject.js',
  './js/log-modal.js',
  './js/reward.js',
  './js/celebration.js',
  './js/header.js',
  './js/modals.js',
  './js/main.js',
  './goals.md',
  './manifest.json'
];
const OPTIONAL_URLS_TO_CACHE = [
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await cache.addAll(URLS_TO_CACHE);
      await Promise.allSettled(
        OPTIONAL_URLS_TO_CACHE.map((url) => cache.add(url).catch(() => {}))
      );
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.ok) {
          const resClone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, resClone));
        }
        return response;
      })
      .catch(() => caches.match(event.request, { ignoreSearch: true }))
  );
});