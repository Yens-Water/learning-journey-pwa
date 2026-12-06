const scope = new URL(self.registration.scope);
const cachePrefix = `learning-journey:${scope.pathname}:`;
const cacheName = `${cachePrefix}2`;
const shell = scope.href;
const assets = new Set([
  './journey-calendar.mjs', './journey-clips.mjs', './google-calendar-config.json',
  './manifest.webmanifest', './icon-192.png', './icon-512.png'
].map(path => new URL(path, scope).href));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll([shell, ...assets].map(url => new Request(url, {cache:'reload'})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(cachePrefix) && key !== cacheName)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const {request} = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const appNavigation = request.mode === 'navigate' && url.origin === scope.origin &&
    [scope.pathname, new URL('index.html', scope).pathname].includes(url.pathname);
  if (!appNavigation && !assets.has(url.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const key = appNavigation ? shell : url.href;
    let response;
    try {
      response = await fetch(request);
    } catch {
      return await cache.match(key) || Response.error();
    }
    if (response.ok) {
      await cache.put(key, response.clone()).catch(() => {});
      return response;
    }
    return response.status >= 500 ? await cache.match(key) || response : response;
  })());
});
