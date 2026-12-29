// Guarda só os ficheiros da app, para abrir sem internet. Os dados das contas não passam por aqui.
const C = 'contas-7a3381c4b411', FILES = ["./", "style.css", "app.js", "manifest.webmanifest", "icone-180.png", "icone-512.png"];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('contas-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(C).then(async c => await c.match(e.request, { ignoreSearch: true }) || fetch(e.request)));
});
