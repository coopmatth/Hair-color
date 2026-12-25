// Keeps the app working with no signal. App files refresh from the network first;
// the big label-reading files are cached the first time they are used.
const CACHE = 'hair-color-v2';
const SHELL = ['./', 'index.html', 'css/app.css', 'js/app.js', 'js/color.js', 'js/shades.js', 'js/engine.js', 'js/lines.js', 'js/photo.js', 'js/ocr.js',
  'vendor/fonts/sofia-sans.woff2', 'vendor/fonts/sofia-sans-xc.woff2', 'manifest.webmanifest', 'icons/icon-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('hair-color') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const store = r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; };
  if (url.pathname.includes('/vendor/')) e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(store)));
  else e.respondWith(fetch(e.request).then(store).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
