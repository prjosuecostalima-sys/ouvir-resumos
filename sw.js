const SHELL = 'shell-v24';
const FILES = ['./','index.html','style.css','app.js','manifest.webmanifest','icons/apple-touch-icon.png','icons/icon-192.png','icons/icon-512.png','books/index.json','offline-audio.json'];
const root = new URL(self.registration.scope);
self.addEventListener('install',e=>e.waitUntil((async()=>{const c=await caches.open(SHELL);await c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})));await self.skipWaiting();})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{await self.clients.claim();})()));
const iso = r => { if(!r || r.type==='opaque' || !r.ok)return r; const h=new Headers(r.headers);
  h.set('Cross-Origin-Opener-Policy','same-origin');h.set('Cross-Origin-Embedder-Policy','require-corp');h.set('Cross-Origin-Resource-Policy','same-origin');
  return new Response(r.body,{status:r.status,statusText:r.statusText,headers:h}); };
self.addEventListener('fetch',e=>{
  const q=e.request,u=new URL(q.url);if(q.method!=='GET'||q.headers.get('X-Offline-Download'))return;
  if(u.hostname==='cdn.jsdelivr.net'){
    e.respondWith((async()=>{const c=await caches.open('tts-lib');const hit=await c.match(q);if(hit)return hit;const r=await fetch(q);if(r.ok)try{await c.put(q,r.clone());}catch{}return r;})());return;
  }
  if(u.origin!==root.origin||!u.pathname.startsWith(root.pathname)||u.pathname.includes('/audio/'))return;
  const path=u.pathname.slice(root.pathname.length);
  e.respondWith((async()=>{
    const shell=await caches.open(SHELL);
    if(/^books\/[^/]+\.json$/.test(path)&&u.search.startsWith('?v=')){
      const c=await caches.open('books'),hit=await c.match(q);if(hit)return hit;
      try{const r=await fetch(q);if(r.ok)try{await c.put(q,r.clone());}catch{}return r;}catch{return Response.error();}
    }
    if(q.mode==='navigate'){
      try{const r=await fetch(q,{cache:'no-cache'});if(r.ok)return iso(r);}catch{}
      return iso(await shell.match('index.html'))||Response.error();
    }
    try{const r=await fetch(q,{cache:'no-cache'});if(r.ok){try{await shell.put(q,r.clone());}catch{}return iso(r);}}catch{}
    return iso(await shell.match(q)||await shell.match(q,{ignoreSearch:true})||await(await caches.open('shell-v23')).match(q,{ignoreSearch:true}))||Response.error();
  })());
});
