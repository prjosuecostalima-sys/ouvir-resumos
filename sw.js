const SHELL = 'shell-v23';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'manifest.webmanifest', 'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png', 'books/index.json'];
self.addEventListener('install', e => { e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES.map(f => new Request(f, {cache:'reload'})))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('shell-') && k !== SHELL).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// isola a página (COOP/COEP) para a Bella ao vivo poder usar vários núcleos do processador
const iso = r => { if (!r || r.type === 'opaque' || !r.ok) return r; const h = new Headers(r.headers);
  h.set('Cross-Origin-Opener-Policy', 'same-origin'); h.set('Cross-Origin-Embedder-Policy', 'require-corp'); h.set('Cross-Origin-Resource-Policy', 'same-origin');
  return new Response(r.body, {status: r.status, statusText: r.statusText, headers: h}); };
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method === 'GET' && u.hostname === 'cdn.jsdelivr.net') {
    // motor da voz Bella ao vivo: guardado para usar sem internet
    e.respondWith(caches.open('tts-lib').then(async c => (await c.match(e.request)) || fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; })));
    return;
  }
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/audio/')) return;
  if (/\/books\/[^/]+\.json$/.test(u.pathname) && u.search.startsWith('?v=')) {
    // livros: guardados para sempre (a versão muda no endereço)
    e.respondWith(caches.open('books').then(async c => (await c.match(e.request)) || fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; })));
    return;
  }
  // app e índice: rede primeiro, cópia guardada quando offline
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const cl = r.clone(); caches.open(SHELL).then(c => c.put(e.request, cl)); } return iso(r); })
    .catch(() => caches.match(e.request, {ignoreSearch: true}).then(r => iso(r) || caches.match('index.html').then(iso))));
});

