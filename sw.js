// Ağ varsa güncel dosya, yoksa önbellekteki kopya. Kitaplık ve yazı tipi sürümü sabit olduğundan önce önbellekten.
const KASA = 'peron-2';
const LEAFLET = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min';
const DOSYALAR = ['./', 'style.css', 'app.js', 'data.js', 'manifest.webmanifest', 'icon.svg', LEAFLET + '.css', LEAFLET + '.js'];
const DIS = ['cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(KASA).then(k => k.addAll(DOSYALAR))) });
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const ad of await caches.keys()) if (ad !== KASA) await caches.delete(ad);
  await self.clients.claim();
})()));
const agdan = async istek => { const y = await fetch(istek); if (y.ok || y.type === 'opaque') (await caches.open(KASA)).put(istek, y.clone()); return y };
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (u.origin === location.origin) e.respondWith(agdan(e.request).catch(async () => await caches.match(e.request, { ignoreSearch: true }) || Response.error()));
  else if (DIS.includes(u.hostname)) e.respondWith(caches.match(e.request).then(k => k || agdan(e.request)));
});
