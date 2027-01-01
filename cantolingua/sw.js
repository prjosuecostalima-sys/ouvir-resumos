// Guarda o app no aparelho para abrir sem internet. Os áudios ficam no IndexedDB, não aqui.
const CACHE='cantolingua-31';
const ARQUIVOS=['./','index.html','estilo.css','app.js','auto.js','claude.js','fotos.js','redes.js','som.js','letra.js','partes.js','fila.js','lote.js','voz.js','manifest.webmanifest','icone-180.png','icone-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ARQUIVOS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('cantolingua-')&&x!==CACHE).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
// Com internet usa a versão nova; sem internet (ou com rede lenta) usa a guardada.
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin)return;
  e.respondWith((async()=>{
    const c=await caches.open(CACHE),tem=await c.match(e.request,{ignoreSearch:true});
    const rede=fetch(e.request,{cache:'no-cache'}).then(r=>{if(r.ok)c.put(e.request,r.clone());return r});
    if(!tem)return rede;
    const espera=new Promise(ok=>setTimeout(()=>ok(tem),2500));
    return Promise.race([rede.catch(()=>tem),espera]);
  })());
});
