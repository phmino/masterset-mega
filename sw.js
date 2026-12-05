// Service worker: app funciona offline e guarda as imagens das cartas já vistas.
const VERSION = 'v8';
const DATA_VERSION = '8c77d9e249'; // trocado automaticamente por scripts/update-data.mjs
const SHELL = `shell-${VERSION}-${DATA_VERSION}`;
const IMAGES = 'card-images-v1';
const FILES = ['./', 'index.html', 'css/app.css', 'js/app.js', 'data/cards.js', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'js/cloud.js', 'js/firebase-config.js'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('shell-') && k !== SHELL).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Imagens das cartas, fontes e a biblioteca do Firebase (versão fixa): cache primeiro.
  if (url.hostname === 'assets.tcgdex.net' || url.hostname === 'fonts.gstatic.com' || url.hostname === 'fonts.googleapis.com' || (url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/'))) {
    e.respondWith(caches.open(IMAGES).then(async (c) => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok || res.type === 'opaque') c.put(req, res.clone());
      return res;
    }));
    return;
  }
  // Arquivos do app: rede primeiro (pega atualizações), cache se estiver offline.
  if (url.origin === location.origin) {
    // no-cache: sempre confere com o servidor (ETag), para não ficar preso numa versão antiga.
    e.respondWith(fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }).then((res) => {
      if (res.ok) caches.open(SHELL).then((c) => c.put(req, res.clone()));
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match('index.html'))));
  }
});
