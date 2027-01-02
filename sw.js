// Keeps Plated Up working with no signal. The page is fetched fresh when online, so updates arrive by themselves.
const CACHE = 'plate-up-v6';
const FILES = ['./', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-mask-512.png'];
const FONTS = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('plate-up-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// a weak gym signal should not hold the app up: after 3 seconds use the saved copy
async function page(req) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match('./');
  const fresh = fetch(req.url, { cache: 'no-store' }).then(r => { if (r.ok) cache.put('./', r.clone()); return r; });
  if (!saved) return fresh;
  const slow = new Promise(r => setTimeout(r, 3000, saved));
  return Promise.race([fresh.then(r => r.ok ? r : saved).catch(() => saved), slow]);
}

async function cacheFirst(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req);
  if (hit) return hit;
  const r = await fetch(req);
  if (r.ok) cache.put(req, r.clone());
  return r;
}

self.addEventListener('fetch', e => {
  const { request } = e;
  if (request.method !== 'GET') return;
  if (request.url.includes('?build=')) return;
  if (new URL(request.url).pathname.startsWith('/75-hard/')) return; // a separate app on the same address
  if (request.mode === 'navigate') e.respondWith(page(request));
  else if (FONTS.test(request.url) || request.url.startsWith(self.registration.scope)) e.respondWith(cacheFirst(request));
});