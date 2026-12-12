// The production build writes the asset list. Never cache API calls or personal data.
importScripts('/offline-assets.js')
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(self.version).then((cache) => cache.addAll(self.assets)).then(() => self.skipWaiting()))
})
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith('glas-shell-') && key !== self.version) await caches.delete(key)
      await self.clients.claim()
    })(),
  )
})
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url)
  if (
    event.request.method !== 'GET' ||
    url.origin !== location.origin ||
    !self.assets.includes(url.pathname)
  )
    return
  event.respondWith(
    caches
      .open(self.version)
      .then(async (cache) => (await cache.match(url.pathname)) || fetch(event.request)),
  )
})
