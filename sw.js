// Claus' daglige – service worker
// Tæl versionen op ved hver ny udgave (cb-v1-0 -> cb-v1-1 ...), så opdateringer slår igennem.
const CACHE = 'cb-v1-0';
const PREFIX = 'cb-';
const FILES = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

// Slet kun denne apps gamle cacher – andre apps på samme GitHub-domæne (fx golf) får lov at være.
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Network-first: hent altid den nyeste version, når der er net. Uden net (eller efter 4 sek.) bruges cachen.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  const net = fetch(req).then(res => {
    if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  });
  e.respondWith((async () => {
    try {
      return await Promise.race([net, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 4000))]);
    } catch (err) {
      const hit = await caches.match(req, { ignoreSearch: true })
        || (req.mode === 'navigate' ? await caches.match('./index.html') || await caches.match('./') : null);
      if (hit) return hit;
      try { return await net; } catch (e2) { return Response.error(); }
    }
  })());
});
