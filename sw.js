const CACHE = 'moa-static-v73-quality20261209';
const FILES = ["./fonts.css?v=20261209", "./", "./index.html", "./style.css?v=20261209", "./table-overrides.css?v=39", "./app.js?v=20261108t", "./logic.js?v=20261108m", "./icon.svg", "./icon-192.png", "./icon-512.png", "./manifest.webmanifest", "./brands/netflix.svg", "./brands/youtube.svg", "./brands/google.svg", "./brands/kakao.svg", "./brands/kakaotalk.svg", "./brands/tving.svg", "./brands/coupang.svg", "./brands/netflix.png", "./brands/youtube.png", "./brands/tving.png", "./brands/melon.png", "./performance.css?v=20261209", "./fonts/DMSans-Variable.initial.woff2", "./fonts/NotoSansKR-Variable.initial.woff2"];
// Full faces are cached only when new user-entered glyphs need them.
const RUNTIME_FONTS = ["./fonts/DMSans-Variable.ttf", "./fonts/NotoSansKR-Variable.ttf"];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith('moa-static-') && key !== CACHE).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  url.hash = '';
  const allowed = [...FILES, ...RUNTIME_FONTS].map(file => new URL(file, self.registration.scope).href);
  if (event.request.method !== 'GET' || !allowed.includes(url.href)) return;
  event.respondWith(fetch(event.request).then((response) => {
    if (response.ok) { const copy = response.clone(); caches.open(CACHE).then((cache) => cache.put(url.href, copy)); }
    return response;
  }).catch(() => caches.match(url.href)));
});
