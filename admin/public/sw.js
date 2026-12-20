const CACHE_NAME = 'backrey-ops-v1';
const SHELL_ASSETS = [
  '/admin/',
  '/admin/index.html',
  '/admin/styles/admin.css',
  '/admin/js/admin.js',
  '/admin/manifest.json',
  '/admin/icon-192.png',
  '/admin/icon-512.png',
  '/admin/icon.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.pathname.startsWith('/api/')) {
    return;
  }

  // Network-first so admin updates appear immediately while keeping offline shell fallback
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res && res.status === 200 && url.pathname.startsWith('/admin/')) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});
