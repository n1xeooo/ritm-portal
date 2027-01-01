// Офлайн-копія сайту: спершу мережа, без неї — збережене. Дані (/api, графіки) сюди не потрапляють.
const CACHE = 'ritm-61';
const SHELL = ['./', 'tsiny.html', 'afisha.html', 'svitlo.html', 'transport.html', 'novyny.html', 'ukryttia.html', 'css/app.css', 'js/app.js', 'js/en.js', 'js/data.js', 'js/config.js', 'js/tips.js', 'js/games.js', 'js/map.js', 'js/portal.js', 'js/weather.js', 'js/hero.js', 'js/venues.js', 'js/prices.js', 'js/history.js', 'js/basket.js', 'js/board.js', 'js/city.js', 'js/search.js', 'js/words.js', 'fonts/FixelText-Regular.woff2', 'fonts/FixelText-SemiBold.woff2', 'fonts/FixelDisplay-Bold.woff2', 'img/icon.svg', 'img/season-winter.svg', 'img/season-spring.svg', 'img/season-summer.svg', 'img/season-autumn.svg', 'manifest.webmanifest', 'vendor/leaflet.js', 'vendor/leaflet.css', 'data/shelters.json', 'data/places.json', 'data/venues.json'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/api/')) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy))); }
    return r;
  }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || Response.error()));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(l => (l[0] ? l[0].focus() : self.clients.openWindow('./'))));
});
