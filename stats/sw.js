// Guarda só os ficheiros da app, para abrir sem internet. Os pedidos ao Google nunca passam por aqui.
const C = 'stats-b72a15f4dd63', FILES = ["./","app.js","style.css","iphone.css","privacidade.html","ligacao.js","comum.js","manifest.webmanifest","fonts/baloo-2-latin-800-normal.woff2","fonts/nunito-sans-latin-400-normal.woff2","fonts/nunito-sans-latin-700-normal.woff2","icone-180.png","icone-512.png"];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('stats-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(C).then(async c => await c.match(e.request, { ignoreSearch: true }) || fetch(e.request)));
});
