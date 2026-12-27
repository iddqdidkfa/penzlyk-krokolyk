// Офлайн-кеш. Після будь-якої зміни файлів збільшуйте VERSION.
const PREFIX = 'penzlyk-krokolyk-';
const VERSION = `${PREFIX}v13`;

const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/style.css',
  'js/app.js',
  'js/art.js',
  'js/board.js',
  'js/confetti.js',
  'js/creator.js',
  'js/editor.js',
  'js/engine.js',
  'js/jokes.js',
  'js/levels.js',
  'js/program.js',
  'js/solver.js',
  'js/solver-worker.js',
  'js/sound.js',
  'js/storage.js',
  'js/task.js',
  'icons/logo.svg',
  'icons/icon-192-v2.png',
  'icons/icon-512-v2.png',
  'icons/icon-maskable-512-v2.png',
  'icons/apple-touch-icon-v2.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION).then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' })))),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'skip-waiting') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  event.respondWith(
    caches.open(VERSION).then(async (cache) => {
      const cached = await cache.match(request, { ignoreSearch: true });
      if (cached) return cached;
      try {
        return await fetch(request);
      } catch (error) {
        if (request.mode === 'navigate') return cache.match('index.html');
        throw error;
      }
    }),
  );
});
