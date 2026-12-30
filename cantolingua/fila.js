'use strict';
/* Playlist do YouTube: entra música por música, na fila. Primeiro acha as letras, depois traduz e colore.
   A fila fica salva: se o app fechar, continua de onde parou. O que não der certo fica de fora. */
function linkPlaylist(t){const m=t.match(/https?:\/\/[^\s]+/);if(!m)return null;let u;try{u=new URL(m[0])}catch{return null}
 if(!/(^|\.)(youtube\.com|youtu\.be)$/.test(u.hostname))return null;const l=u.searchParams.get('list');return l&&/^[\w-]{2,64}$/.test(l)?{lista:l,so:!Texto.youtube(u.href)}:null}
const Fila=(()=>{
 let rodando=false,parar=false,trava=null,agora='';
 const f=()=>D.fila,falta=x=>x.s==='espera'||x.s==='traduz',pendentes=()=>f()?f().itens.filter(falta).length:0;
 const mostra=()=>{if(location.hash==='#/fila'&&!folha.open)pinta?.()};let pinta=null;
 const api=async x=>pegar('https://www.googleapis.com/youtube/v3/'+x+'&key='+encodeURIComponent(D.op.yt),12000);
 // Player escondido, só para ler nome, duração e a lista. Nunca toca.
 async function espiar(cfg,ler){await Promise.race([carregarApi(),new Promise((_,n)=>setTimeout(()=>n(Error('yt')),12000))]);
  const alvo=h('div'),caixa=h('div',{style:'position:fixed;left:-400px;top:0;width:200px;height:200px','aria-hidden':'true'},alvo);document.body.append(caixa);let p;
  try{return await new Promise(ok=>{const t0=Date.now();let t=0;const fim=x=>{clearInterval(t);ok(x)};
   p=new YT.Player(alvo,{width:200,height:200,...cfg,events:{onReady(){t=setInterval(()=>{let r=null;try{r=ler(p)}catch{}if(r||Date.now()-t0>12000)fim(r)},200)}}});setTimeout(()=>fim(null),14000)})}
  finally{try{p?.destroy()}catch{}caixa.remove()}}
 async function videosDa(lista){
  if(D.op.yt)try{const r=[];let pag='';do{const x=await api('playlistItems?part=contentDetails&maxResults=50&playlistId='+lista+(pag&&'&pageToken='+pag));r.push(...x.items.map(i=>i.contentDetails.videoId));pag=x.nextPageToken||''}while(pag&&r.length<500);if(r.length)return r}catch{}
  return await espiar({playerVars:{listType:'playlist',list:lista,origin:location.origin}},p=>{const l=p.getPlaylist?.();return l?.length?[...l]:null})||[]}
 async function nomeDaLista(lista){try{const r=await pegar('https://noembed.com/embed?url='+encodeURIComponent('https://www.youtube.com/playlist?list='+lista),8000);return r.title||''}catch{return''}}
 async function dados(v){
  if(D.op.yt)try{const x=(await api('videos?part=contentDetails,snippet&id='+v)).items?.[0];if(x)return{title:x.snippet.title,author:x.snippet.channelTitle,dur:segundosIso(x.contentDetails.duration)}}catch{}
  const[n,p]=await Promise.all([nomeDoVideo(v),espiar({videoId:v,playerVars:{origin:location.origin}},p=>{const d=p.getDuration?.();return d?{dur:d,...p.getVideoData?.()}:null}).catch(()=>null)]);
  return n||p?.title?{title:n?.title||p.title,author:n?.author||p?.author||'',dur:p?.dur||0}:null}
 function naPlaylist(id){let p=D.playlists.find(x=>x.id===f().pl);if(!p){p={id:novoId(),nome:f().nome,ids:[]};D.playlists.push(p);f().pl=p.id}if(!p.ids.includes(id))p.ids.push(id)}
 // Uma música: devolve o motivo se não der certo.
 async function letra(x){
  const ja=D.musicas.find(m=>m.fonte.tipo==='youtube'&&m.fonte.ref===x.v);if(ja){x.nome=ja.titulo;x.m=ja.id;naPlaylist(ja.id);x.s=ja.linhas.some(l=>!l.t)?'traduz':'ok';return}
  const d=await dados(x.v);if(!d)return'o vídeo não abre';x.nome=limparTitulo(d.title)||d.title;mostra();
  const r=await buscarLetras(d.title,d.dur,d.author),boa=melhorCerta(r,{nomes:[d.title],canal:d.author,dur:d.dur,link:''});if(!boa)return'não achei a letra certa';
  const l=linhasDaLetra(boa),idioma=acharIdioma(l.map(y=>y.o).join('\n'));if(!l.length||!idioma)return'não reconheci a língua';if(outraGravacao(boa,d.dur))l.forEach(y=>{y.inicio=y.fim=null});
  const m={id:novoId(),titulo:boa.trackName,artista:boa.artistName,idioma,fonte:{tipo:'youtube',ref:x.v,nome:''},linhas:l,dur:d.dur||boa.duration||0,conf:2,video:d.title};
  if(!f()?.itens.includes(x))return;classificar(m);colorirMusica(m);D.musicas.push(m);naPlaylist(m.id);x.m=m.id;x.nome=m.titulo;x.s='traduz'}
 async function rodar(){
  if(rodando||!pendentes()||!navigator.onLine)return;rodando=true;parar=false;f().parada=false;try{trava=await navigator.wakeLock?.request('screen')}catch{}
  const segue=()=>!parar&&navigator.onLine&&f();let seguidas=0;
  try{
   for(const x of[...f().itens]){if(!segue())break;if(x.s!=='espera')continue;agora=x.v;mostra();
    try{const erro=await letra(x);if(erro){x.s='fora';x.por=erro}seguidas=0}
    catch{x.n=(x.n||0)+1;if(!navigator.onLine)break;if(x.n>1){x.s='fora';x.por='o serviço de letras não respondeu'}if(++seguidas>=4)break}
    await salvar();mostra()}
   for(const x of[...f()?.itens||[]]){if(!segue())break;if(x.s!=='traduz')continue;const m=musica(x.m);if(!m){x.s='fora';x.por='apagada';continue}
    if(noLimite()&&!D.op.claude)break;agora=x.v;mostra();while(traduzindo.has(m.id))await new Promise(r=>setTimeout(r,500));
    await traduzirMusica(m).catch(()=>{});
    if(!m.linhas.some(l=>!l.t))x.s='ok';else if(!noLimite()&&navigator.onLine&&(x.t=(x.t||0)+1)>2){x.s='ok';x.por='algumas frases sem tradução'}
    await salvar();mostra()}
  }finally{rodando=false;agora='';trava?.release?.().catch(()=>{});trava=null;await salvar();mostra();if(!location.hash.replace(/^#\/?/,'')&&!folha.open)desenhar()}
  if(f()&&!pendentes())avisar('Playlist pronta: '+f().itens.filter(x=>x.s==='ok').length+' músicas.')}
 async function comecar(lista){
  if(pendentes())return confirmar('Já há uma playlist sendo preparada. Trocar por esta? As músicas prontas continuam no app.','Trocar',()=>{parar=true;D.fila=null;comecar(lista)});
  ir('fila');D.fila={lista,nome:'Playlist do YouTube',itens:[],lendo:true};const eu=D.fila;mostra();
  let v=[],nome='';try{[v,nome]=await Promise.all([videosDa(lista),nomeDaLista(lista)])}catch{}
  if(D.fila!==eu)return;eu.lendo=false;if(nome)eu.nome=nome;eu.itens=[...new Set(v)].map(x=>({v:x,s:'espera'}));
  while(rodando)await new Promise(r=>setTimeout(r,200));await salvar();mostra();rodar()}
 TELAS.fila=function(){
  const area=h('div',{className:'rolar'});tela.append(topo('Playlist',''),area);
  const nomes={espera:'na fila',traduz:'falta traduzir',ok:'✓ pronta'};
  pinta=()=>{const q=f(),pos=area.scrollTop;if(!q){area.replaceChildren(h('p',{className:'vazio'},'Nenhuma playlist na fila. Toque em + Nova e cole o link da playlist.'));return}
   if(q.lendo){area.replaceChildren(h('p',{className:'vazio'},'Lendo a playlist…'));return}
   if(!q.itens.length){area.replaceChildren(h('p',{className:'vazio'},'Não consegui ler esta playlist. No YouTube, ela precisa estar como Pública ou Não listada.'));return}
   const n=s=>q.itens.filter(x=>x.s===s).length,resta=pendentes(),lim=noLimite()&&!D.op.claude&&n('traduz')>0&&!rodando;
   area.replaceChildren(...[h('h2',{},q.nome),h('p',{role:'status',style:'font-size:22px;font-weight:700'},n('ok')+' de '+q.itens.length+' prontas'),h('progress',{max:q.itens.length*2,value:n('ok')*2+n('fora')*2+n('traduz'),style:'width:100%'}),
    lim?h('p',{className:'alerta'},'O tradutor grátis parou por hoje. Abra o app amanhã, e ele continua sozinho.'):resta>0&&h('p',{className:'fraco'},rodando?'Deixe o app aberto com a tela ligada. Se fechar, ele continua quando você abrir.':'Parada. Toque em Continuar.'),
    resta>0&&(rodando?bt('Parar',()=>{parar=true;f().parada=true;salvar();avisar('Paro no fim desta música.')},'largo'):bt('Continuar',()=>{if(lim)D.op.limite='';rodar();mostra()},'largo forte')),
    q.pl&&bt('Abrir a playlist',()=>ir('p/'+q.pl),'largo'),
    resta>0&&!D.op.email&&!D.op.claude&&h('div',{className:'carta'},h('b',{},'Para traduzir mais músicas por dia'),campoEmail(()=>{rodar();mostra()})),
    h('br'),...q.itens.map((x,i)=>h('div',{className:'item'},bt([h('b',{},x.nome||'Vídeo '+(i+1)),h('small',{},x.v===agora&&rodando?(x.s==='espera'?'procurando a letra…':'traduzindo…'):x.s==='fora'?'ficou de fora: '+x.por:nomes[x.s]+(x.por?', '+x.por:''))],()=>{if(musica(x.m))abrirMusica(x.m,q.itens.map(y=>y.m).filter(musica))},'abrir'))),
    bt('Tirar esta lista daqui',()=>confirmar('As músicas prontas continuam no app. As que faltam não serão buscadas.','Tirar',()=>{parar=true;D.fila=null;salvar();ir('')}),'largo perigo')].filter(Boolean));area.scrollTop=pos};
  pinta();return()=>{pinta=null}};
 const cartao=()=>{const q=f();if(!q||!q.itens.length||!pendentes())return'';return h('div',{className:'item'},bt([h('b',{},'Preparando: '+q.nome),h('small',{},q.itens.filter(x=>x.s==='ok').length+' de '+q.itens.length+' prontas')],()=>ir('fila'),'abrir'))};
 const retomar=()=>{if(f()&&!f().parada&&!f().lendo)rodar()};
 addEventListener('online',retomar);document.addEventListener('visibilitychange',()=>{if(!document.hidden)retomar()});
 return{comecar,retomar,cartao,pendentes}})();
