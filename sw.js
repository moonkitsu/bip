const CACHE = 'bip-v72';
const FILES = ['./', './index.html', './app.js', './scene.js', './art.js', './story.js', './city.js', './tasks.js', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png',
  './sounds/horn-small.mp3', './sounds/horn-classic.mp3', './sounds/horn-double.mp3', './sounds/horn-truck.mp3', './sounds/electric-car.wav',
  './sounds/star.mp3', './sounds/sparkle.mp3', './sounds/crunch.mp3', './sounds/dog.mp3',
  './sounds/bird-melodic.mp3', './sounds/mouse.mp3', './sounds/animal-sneeze.wav', './sounds/animal-owl.wav',
  './sounds/animal-hop.wav', './sounds/animal-rustle.wav', './sounds/animal-splash.wav',
  './sounds/page-forward.mp3', './sounds/page-back.mp3', './sounds/click.mp3',
  './sounds/whoosh.mp3', './sounds/paper.mp3', './sounds/siren.wav', './sounds/birthday.m4a'];
const urls = new Set(FILES.map(file => new URL(file, self.registration.scope).href));
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(cache => cache.addAll([...urls].map(url => new Request(url, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => /^bip-v\d+$/.test(k) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// Сначала сеть, чтобы новые главы приходили; без сети — из кэша.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin === self.location.origin) url.search = '';
  if (urls.has(url.href)) e.respondWith(networkFirst(e.request, url.href));
});
async function networkFirst(request, key) {
  const cache = await caches.open(CACHE).catch(() => null);
  const response = await fetch(request, { cache: 'no-cache' }).catch(() => null);
  if (response?.ok) { await cache?.put(key, response.clone()).catch(() => {}); return response; }
  return (await cache?.match(key)) || response || Response.error();
}
