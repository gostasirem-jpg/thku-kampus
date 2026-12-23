/* Basit service worker: önce ağ, ağ yoksa son görülen kopya.
   İnternet varken her zaman sunucudaki güncel dosya gelir, önbellek yalnızca yedektir. */
const CACHE = 'thku-kampus-v1';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    // Yalnızca bu uygulamanın eski önbelleklerini sil
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('thku-kampus-') && k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  // Yazı tipi, ikon gibi dış kaynaklara ve GET dışındaki isteklere karışma
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;

  event.respondWith((async () => {
    try {
      const res = await fetch(req, { cache: 'no-cache' }); // sunucuya "değişti mi?" diye sorar
      if (res.ok) {
        const copy = res.clone();
        event.waitUntil(caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {}));
      }
      return res;
    } catch (err) {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(req, { ignoreSearch: true })
        || (req.mode === 'navigate' && await cache.match('./', { ignoreSearch: true }));
      if (hit) return hit;
      throw err;
    }
  })());
});
