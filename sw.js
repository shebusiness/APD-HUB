/* APD Track — service worker: cangkang aplikasi tersedia offline & cepat; API (POST/lintas-origin) tidak pernah di-cache. */
const VERSI = 'apdtrack-v1.1.0';
const CANGKANG = ['./', 'index.html', 'css/style.css', 'js/config.js', 'js/ikon.js', 'js/charts.js', 'js/berkas.js', 'js/core.js', 'js/landing.js', 'js/auth.js', 'js/halaman1.js', 'js/halaman2.js', 'js/main.js', 'manifest.json', 'icons/icon-192.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSI).then(c => c.addAll(CANGKANG)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== VERSI).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;           // API GAS & font: langsung ke jaringan
  e.respondWith(caches.open(VERSI).then(async c => {
    const hit = await c.match(r, { ignoreSearch: true });
    const ambil = fetch(r).then(res => { if (res.ok) c.put(r, res.clone()); return res; }).catch(() => hit);
    return hit || ambil;                                                      // stale-while-revalidate
  }));
});
