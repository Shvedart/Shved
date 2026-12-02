const VERSION = 'kb-offer-feed-lab-v29';
const SHELL = [
  './', 'index.html', 'styles/tokens.css', 'styles/feed.css', 'styles/liquid.css',
  'src/main.js', 'src/core/dom.js', 'src/core/motion.js', 'src/domain/catalog.js',
  'src/ui/offerCard.js', 'src/ui/favorites.js',
  'src/ui/liquidFill.js', 'src/ui/waterOptics.js', 'src/ui/offerTexture.js',
  'assets/vendor/mount.js', 'assets/vendor/mount.css', 'assets/img/fuel.svg', 'assets/img/fuel-nozzle.webp',
  'cashback-web.json', 'data/overrides.json',
  'assets/icons/heart-outline.svg', 'assets/icons/heart-filled.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(
    keys.filter((key) => key.startsWith('kb-offer-feed-lab-') && key !== VERSION)
      .map((key) => caches.delete(key)),
  )).then(() => self.clients.claim()));
});

const shellUrls = new Set(SHELL.map((path) => new URL(path, self.registration.scope).href));

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || !shellUrls.has(event.request.url)) return;
  event.respondWith(fetch(event.request).catch(async () => {
    const cache = await caches.open(VERSION);
    return cache.match(event.request);
  }));
});
