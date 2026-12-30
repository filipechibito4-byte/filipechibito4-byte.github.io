// Guarda a app inteira no telemóvel para funcionar sem internet. Mudar VERSAO sempre que algum ficheiro mude.
const VERSAO = 'trevo-1'
const FICHEIROS = ['./', 'style.css', 'app.js', 'trevo.js', 'dados.js', 'manifest.webmanifest', 'icone-180.png', 'icone-512.png']
self.addEventListener('install', (e) => e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(FICHEIROS.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())))
// O site também tem outras apps: só se apagam as caches desta.
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('trevo-') && k !== VERSAO).map((k) => caches.delete(k)))).then(() => self.clients.claim())))
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return
  e.respondWith(caches.open(VERSAO).then((c) => c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })).then((r) => r || fetch(e.request)))
})
