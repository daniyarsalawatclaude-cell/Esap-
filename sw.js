/* Keeps the app's own files on the phone so that it opens with no internet. It never sees the entries. */
const V = 'esap-2bfaa897e5', FILES = ["./", "app.css", "app.js", "fonts/montserrat-cyr.woff2", "fonts/montserrat.woff2", "fonts/unbounded.woff2", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-mask-512.png", "manifest.webmanifest"];
addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => skipWaiting())); });
addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('esap-') && n !== V).map(n => caches.delete(n)))).then(() => clients.claim())); });
addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(registration.scope)) return;
  e.respondWith(caches.open(V).then(c => c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
