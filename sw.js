// Service worker simples: guarda a "casca" do app para abrir rápido e funcionar como app instalado.
const CACHE = 'orelha-v1'
self.addEventListener('install', (e) => { self.skipWaiting() })
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return
  // rede primeiro (sempre a versão mais nova); cache se estiver sem internet
  e.respondWith(
    fetch(e.request).then((r) => {
      const copia = r.clone()
      caches.open(CACHE).then((c) => c.put(e.request, copia))
      return r
    }).catch(() => caches.match(e.request).then((r) => r || caches.match('./')))
  )
})
