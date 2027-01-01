const CACHE = 'libreta-v1'
const BASE = new URL(self.registration.scope)

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE)
    const home = new URL('./', BASE)
    const index = await fetch(home)
    if (!index.ok) throw new Error(`No se pudo guardar la aplicación para uso sin conexión (${index.status}).`)
    await cache.put(home, index.clone())
    const html = await index.text()
    const files = [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
      .map((match) => new URL(match[1], BASE))
      .filter((url) => url.origin === self.location.origin)
    const resources = new Set([
      ...files.map((url) => url.href),
      new URL('manifest.webmanifest', BASE).href,
      new URL('apple-touch-icon.svg', BASE).href,
    ])
    await cache.addAll([...resources])
  })())
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(
    keys.filter((key) => key.startsWith('libreta-') && key !== CACHE).map((key) => caches.delete(key)),
  )))
  self.clients.claim()
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then((response) => {
      const copy = response.clone()
      caches.open(CACHE).then((cache) => cache.put(request, copy))
      return response
    }).catch(async () => (await caches.match(request)) || (await caches.match(new URL('./', BASE))))
    )
    return
  }

  event.respondWith(caches.match(request).then((cached) => cached || fetch(request).then((response) => {
    if (response.ok) {
      const copy = response.clone()
      caches.open(CACHE).then((cache) => cache.put(request, copy))
    }
    return response
  })))
})
