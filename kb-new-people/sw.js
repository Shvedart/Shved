// Service worker: оболочка приложения доступна офлайн, картинки партнёров кешируются по мере просмотра.
const VERSION = 'kb-np-v521';
const SHELL = [
  './',
  'src/ui/wideAds.js',
  'assets/img/wide-ads/chalet.webp',
  'assets/img/wide-ads/checkup-close.svg',
  'assets/img/wide-ads/checkup-mask.svg',
  'assets/img/wide-ads/checkup.webp',
  'assets/img/wide-ads/hotel-close.svg',
  'assets/img/wide-ads/hotel-mask.svg',
  'assets/img/wide-ads/hotel.webp',
  'assets/img/wide-ads/medsi-base.webp',
  'assets/img/wide-ads/medsi-close.svg',
  'assets/img/wide-ads/medsi-mask.svg',
  'assets/img/wide-ads/medsi.webp',
  'assets/img/wide-ads/pets-close.svg',
  'assets/img/wide-ads/pets-logo.svg',
  'assets/img/wide-ads/pets-mask.svg',
  'assets/img/wide-ads/pets.webp',
  'assets/img/wide-ads/ski-close.svg',
  'assets/img/wide-ads/ski-mask.svg',
  'assets/img/wide-ads/ski.webp',
  'assets/img/district/district-avatar-1.png',
  'assets/img/district/district-avatar-2.png',
  'assets/img/district/district-avatar-3.png',
  'assets/img/district/district-map.png',
  'assets/img/district/district-video.mp4',
  'assets/img/district/district-poster.jpg',
  'assets/img/district/district-city.mp4',
  'assets/img/district/district-city.jpg',
  'assets/img/district/pin-tail.svg',
  'assets/video/perekrestok-mandarins.mp4',
  'assets/video/perekrestok-mandarins.webp',
  'src/ui/offerVideo.js',
  'offer-feed-lab/styles/liquid.css',
  'offer-feed-lab/src/ui/liquidFill.js',
  'offer-feed-lab/src/ui/offerTexture.js',
  'offer-feed-lab/src/core/dom.js',
  'offer-feed-lab/assets/vendor/mount.js',
  'offer-feed-lab/assets/vendor/mount.css',
  'offer-feed-lab/assets/img/fuel-nozzle.webp',
  'offer-feed-lab/assets/img/fuel.svg',
  'assets/icons/tooltip-hint.svg',
  'assets/img/city/supermarket.mp4',
  'assets/img/city/grocery-poster.png',
  'assets/img/city/order-brand.png',
  'assets/img/city/nutella.png',
  'assets/icons/city-service-fuel.svg',
  'assets/icons/city-service-first.svg',
  'assets/icons/city-service-second.svg',
  'assets/icons/city-service-auto.svg',
  'assets/img/city/electronics.mp4',
  'assets/img/city/electronics.png',
  'assets/img/city/brand-first.png',
  'assets/img/city/brand-second.png',
  'assets/icons/city-flash.svg',
  'styles/city.css',
  'src/screens/city.js',
  'assets/icons/city-beauty.svg',
  'assets/icons/city-clothes.svg',
  'assets/img/city/fuel-logo.svg',
  'assets/icons/city-fun.svg',
  'assets/img/city/grocery.png',
  'assets/icons/city-heart.svg',
  'assets/img/city/hero-front.png',
  'assets/icons/city-home.svg',
  'assets/icons/city-hotels.svg',
  'assets/img/city/pet-ad.png',
  'assets/icons/city-search.svg',
  'assets/icons/city-shield.svg',
  'assets/img/auto/lada-vesta.webp',
  'assets/img/auto/lada-logo.svg',
  'assets/img/auto/jetour-x90-plus.webp',
  'assets/img/auto/belgee-x70.webp',
  'index.html',
  'manifest.webmanifest',
  'cashback-web.json',
  'data/overrides.json',
  'data/products.json',
  'data/discounts.json',
  'data/grocery.json',
  'data/samokat.json',
  'data/vkusvill.json',
  'data/avia-hot.json',
  'assets/img/avia/crown.svg',
  'assets/icons/avia-crown.svg',
  'assets/icons/shop-verified.svg',
  'data/tovarka.json',
  'data/tovarka-moderated.json',
  'data/banners.json',
  'data/kits.json',
  'assets/img/benefit/product.png',
  'assets/img/benefit/heart.svg',
  'assets/img/benefit/samokat.svg',
  'assets/img/benefit/category-complete.png',
  'assets/icons/hot-flame.svg',
  'styles/tokens.css',
  'styles/base.css',
  'styles/components.css',
  'styles/screens.css',
  'styles/shelves.css',
  'src/main.js',
  'src/app.js',
  'src/core/dom.js',
  'src/core/motion.js',
  'src/core/haptics.js',
  'src/core/store.js',
  'src/core/router.js',
  'src/data/repository.js',
  'src/domain/catalog.js',
  'src/ui/appbar.js',
  'src/ui/toast.js',
  'src/ui/components.js',
  'src/ui/goodsChange.js',
  'assets/img/benefit/star.svg',
  'assets/img/benefit/dot-active.svg',
  'assets/img/benefit/dot.svg',
  'src/ui/favcard.js',
  'src/ui/sheet.js',
  'src/ui/scratch.js',
  'src/ui/shelves.js',
  'src/ui/confetti.js',
  'assets/vendor/lottie_light.min.js',
  'assets/lottie/confetti.json',
  'src/screens/feed.js',
  'src/screens/hub.js',
  'src/screens/bank.js',
  'src/screens/onboarding.js',
  'src/screens/main.js',
  'src/screens/tour.js',
  'src/screens/pk.js',
  'src/screens/offer.js',
  'src/screens/favorites.js',
  'src/screens/brands.js',
  'src/screens/setup.js',
  'src/domain/feedSetup.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  // Своё: сначала сеть (чтобы правки сразу были видны), офлайн — из кеша.
  if (url.origin === self.location.origin) {
    e.respondWith(fetch(request).then((res) => {
      const copy = res.clone();
      caches.open(VERSION).then((c) => c.put(request, copy));
      return res;
    }).catch(() => caches.match(request, { ignoreSearch: true })));
    return;
  }
  // Картинки партнёров: из кеша, обновляя в фоне.
  if (request.destination === 'image') {
    e.respondWith(caches.open(VERSION).then(async (c) => {
      const cached = await c.match(request);
      const network = fetch(request).then((res) => { c.put(request, res.clone()); return res; }).catch(() => cached);
      return cached || network;
    }));
  }
});
