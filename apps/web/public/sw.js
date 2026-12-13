const cacheName = 'bimasa-static-v2'
// Payloads carry no messages or private invitation credentials.
self.addEventListener('push', event => {
  event.waitUntil((async () => {
    let payload
    try { payload = event.data?.json() } catch { return }
    if (payload?.title !== 'BiMasa' || typeof payload.tag !== 'string' || payload.tag.length > 160) return
    const existing = await self.registration.getNotifications({tag:payload.tag})
    if (existing.length) return
    await self.registration.showNotification('BiMasa', {
      body:payload.body === 'Yeni bir takip bildirimin var.' ? payload.body : 'Arkadaşlarından masaya bir davet var.',
      tag:payload.tag, icon:'/icons/bimasa-192.png', badge:'/icons/bimasa-192.png',
      data:{url:'/?social=1'},
    })
  })())
})
self.addEventListener('notificationclick', event => {
  event.notification.close()
  event.waitUntil((async () => {
    const url = new URL('/?social=1',self.location.origin).href
    const windows = await self.clients.matchAll({type:'window',includeUncontrolled:true})
    const client = windows.find(client => new URL(client.url).origin === self.location.origin)
    if (client) { await client.navigate(url); await client.focus() }
    else await self.clients.openWindow(url)
  })())
})
// Offline page revision 3. Changing this worker refreshes the fallback on install.
const offlinePage = '/offline.html'
const maxStaticEntries = 65
const versionedAsset = /^\/assets\/[\w-]+-[\w-]{8,}\.(?:js|css|woff2)$/
const assetTypes = { script: /javascript/, style: /text\/css/, font: /font|octet-stream/ }

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache =>
    cache.add(new Request(offlinePage, { cache:'reload', credentials:'omit' }))))
})

self.addEventListener('activate', event => {
  event.waitUntil(Promise.all([
    self.registration.navigationPreload?.enable().catch(() => {}),
    caches.keys().then(keys => Promise.all(keys
      .filter(key => key.startsWith('bimasa-static-') && key !== cacheName)
      .map(key => caches.delete(key)))),
  ]))
})

async function loadStatic(request) {
  let cache
  try {
    cache = await caches.open(cacheName)
    const cached = await cache.match(request)
    if (cached) return cached
  } catch { /* Cache storage is optional. */ }
  const response = await fetch(request)
  if (cache && response.ok && !response.redirected && response.type === 'basic' &&
      /\bimmutable\b/.test(response.headers.get('Cache-Control') ?? '') &&
      assetTypes[request.destination].test(response.headers.get('Content-Type') ?? '')) {
    try {
      await cache.put(request, response.clone())
      const entries = (await cache.keys()).filter(entry => new URL(entry.url).pathname !== offlinePage)
      await Promise.all(entries.slice(0, Math.max(0, entries.length - maxStaticEntries)).map(entry => cache.delete(entry)))
    } catch { /* A full or unavailable cache cannot prevent a game from opening. */ }
  }
  return response
}

self.addEventListener('fetch', event => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  if (request.mode === 'navigate' && (url.pathname === '/' || url.pathname === '/masa')) {
    event.respondWith((async () => {
      try {
        return await event.preloadResponse ?? await fetch(request)
      } catch {
        return (await caches.match(offlinePage, { cacheName })) ?? Response.error()
      }
    })())
  } else if (!url.search && assetTypes[request.destination] && versionedAsset.test(url.pathname)) {
    event.respondWith(loadStatic(request))
  }
})
