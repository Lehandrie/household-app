// Keeps a copy of the app's own files so it opens with no signal.
// Household data never passes through here: requests to GitHub are left alone.
const CACHE = 'home-8e7092fd6d', FILES = ["./","app.css","merge.js","lib.js","store.js","sync.js","slips.js","demo.js","app.js","manifest.webmanifest","fonts/caprasimo.woff2","fonts/nunito.woff2","icons/icon-180.png","icons/icon-192.png","icons/icon-512.png"];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('home-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  if (e.request.url.startsWith(self.registration.scope + 'ocr/')) { // slip reader: large, so fetched on first use, then kept
    e.respondWith(caches.open('ocr-1').then(async c => { const hit = await c.match(e.request.url); if (hit) return hit; const r = await fetch(e.request); if (r.ok) await c.put(e.request.url, r.clone()).catch(() => {}); return r; }));
    return;
  }
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
