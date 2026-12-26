const CACHE_NAME = 'athr-v1';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './Gemini_Generated_Image.jpeg'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
});

self.addEventListener('fetch', (e) => {
  e.respondWith(
    caches.match(e.request).then((res) => res || fetch(e.request))
  );
});
