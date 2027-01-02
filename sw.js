/**
 * @file Gun-Smith Studio Offline PWA Service Worker.
 *
 * Three-tier GET caching strategy (same-origin `/api/` is always bypassed):
 * - Tier 1 (Cache-First): Pinned CDN libraries and `?v=` versioned ES modules.
 * - Tier 2 (Stale-While-Revalidate): Static `data/`, `assets/`, and `css/` payloads.
 * - Tier 3 (Network-First): HTML navigations with offline fallback to `./index.html`.
 *
 * Note: The deployment workflow rewrites `CACHE_NAME` to `gss-cache-<sha>` so
 * old caches are purged automatically on activate.
 */
const CACHE_NAME = 'gss-cache-v146';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './assets/icon.svg',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './css/tailwind.min.css',
  './css/studio.css',
  './src/app.js?v=146',
  './data/index.json',
  './data/stock_silhouettes.json',
  './data/footprints.json'
];
const CDN_PRECACHE_ASSETS = [
  'https://cdn.jsdelivr.net/npm/three@0.168.0/build/three.module.js',
  'https://cdn.jsdelivr.net/npm/three@0.168.0/examples/jsm/loaders/GLTFLoader.js',
  'https://cdn.jsdelivr.net/npm/lucide@0.460.0/dist/umd/lucide.min.js'
];
const CACHEABLE_CDN_ORIGINS = [
  'https://cdn.jsdelivr.net',
  'https://unpkg.com',
  'https://fonts.googleapis.com',
  'https://fonts.gstatic.com'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((c) =>
      Promise.allSettled([
        c.addAll(CORE_ASSETS),
        ...CDN_PRECACHE_ASSETS.map((u) => fetch(u, { mode: 'cors' }).then((r) => (r.ok ? c.put(u, r) : null)))
      ])
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function putIfCacheable(req, res) {
  if (res && (res.ok || res.type === 'opaque')) {
    const copy = res.clone();
    caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
  }
  return res;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const isSameOrigin = url.origin === self.location.origin;
  const isAllowedCdn = !isSameOrigin && CACHEABLE_CDN_ORIGINS.some((o) => req.url.startsWith(o));
  if (!isSameOrigin && !isAllowedCdn) return;
  if (isSameOrigin && url.pathname.includes('/api/')) return;

  // Tier 1: Cache-First for pinned CDN libraries & ?v= versioned same-origin ES modules
  if (isAllowedCdn || (isSameOrigin && url.searchParams.has('v'))) {
    e.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => putIfCacheable(req, res));
      })
    );
    return;
  }

  // Tier 2: Stale-While-Revalidate for static data, GLB/icon assets, and stylesheets
  if (isSameOrigin && /\/(data|assets|css)\//.test(url.pathname)) {
    e.respondWith(
      caches.match(req).then((cached) => {
        const netPromise = fetch(req).then((res) => putIfCacheable(req, res)).catch(() => cached || Response.error());
        return cached || netPromise;
      })
    );
    return;
  }

  // Tier 3: Network-First for HTML navigations and unversioned same-origin documents
  e.respondWith(
    fetch(req)
      .then((res) => putIfCacheable(req, res))
      .catch(() => caches.match(req, { ignoreSearch: isSameOrigin }).then((m) => m || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error())))
  );
});
