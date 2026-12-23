'use strict';
/* Vídeos de TikTok, Instagram, Facebook e YouTube, transcrição e listas automáticas. */
const REDES={tiktok:'TikTok',instagram:'Instagram',facebook:'Facebook',youtube:'YouTube',link:'Áudio da internet'};
function linkRede(t){
 const m=t.match(/https?:\/\/[^\s]+/);if(!m)return null;let u;try{u=new URL(m[0])}catch{return null}const d=u.hostname.replace(/^www\.|^m\./,'');
 if(/(^|\.)tiktok\.com$/.test(d))return{rede:'tiktok',url:u.href,id:u.pathname.match(/\/(?:video|photo|v1)\/(\d+)/)?.[1]||''};
 if(/(^|\.)instagram\.com$/.test(d))return{rede:'instagram',url:u.href};
 if(/(^|\.)facebook\.com$|^fb\.(watch|com)$/.test(d))return{rede:'facebook',url:u.href};
 if(/youtube\.com$/.test(d)&&/^\/shorts\//.test(u.pathname))return{rede:'youtube',url:u.href,id:Texto.youtube(u.href)};
 if(/\.(mp3|m4a|aac|wav|ogg|oga|opus|flac|mp4|webm)$/i.test(u.pathname))return{rede:'link',url:u.href};
 return null}

/* player oficial do TikTok, com os mesmos comandos do YouTube */
class TikTokPlayer{
 constructor(alvo,{videoId,events}){this.t=0;this.d=0;this.s=-1;
  this.f=h('iframe',{src:'https://www.tiktok.com/player/v1/'+videoId+'?rel=0&description=0&music_info=0&native_context_menu=0',allow:'autoplay; encrypted-media; fullscreen'});alvo.replaceWith(this.f);
  this.ouve=e=>{if(e.source!==this.f.contentWindow||!e.data||!e.data['x-tiktok-player'])return;const{type,value}=e.data;
   if(type==='onPlayerReady')events.onReady?.({target:this});else if(type==='onCurrentTime'){this.t=value?.currentTime??this.t;this.d=value?.duration||this.d}else if(type==='onStateChange')this.s=value;else if(type==='onPlayerError'||type==='onError')events.onError?.({data:0})};
  addEventListener('message',this.ouve)}
 manda(type,value){this.f.contentWindow?.postMessage({type,value,'x-tiktok-player':true},'https://www.tiktok.com')}
 playVideo(){this.manda('unMute');this.manda('play')}pauseVideo(){this.manda('pause')}seekTo(x){this.t=x;this.manda('seekTo',x)}
 getCurrentTime(){return this.t}getDuration(){return this.d}getPlayerState(){return this.s}setPlaybackRate(){}getVideoData(){return{}}destroy(){removeEventListener('message',this.ouve);this.f.remove()}}
async function idTikTok(x){if(x.id)return x.id;try{const r=await pegar('https://www.tiktok.com/oembed?url='+encodeURIComponent(x.url),12000);return String(r.embed_product_id||'').match(/^\d+$/)?.[0]||''}catch{return''}}

/* ----- transcrever ----- */
// Abre o som de um arquivo. Em vídeos, separa antes a faixa de áudio: o Safari não abre o .mov inteiro.
async function decodificar(b){const dados=await b.arrayBuffer(),A=window.AudioContext||window.webkitAudioContext;let c;try{c=new A({sampleRate:16000})}catch{c=new A()}
 try{const d=await new Promise((ok,no)=>{const p=c.decodeAudioData(dados,ok,e=>no(e||Error('decode')));p?.then?.(ok,no)}),n=d.numberOfChannels,m=new Float32Array(d.length);for(let k=0;k<n;k++){const x=d.getChannelData(k);for(let i=0;i<m.length;i++)m[i]+=x[i]/n}
  if(!m.length)throw Error('vazio');if(d.sampleRate===16000)return{som:m,dur:d.duration};
  const f=d.sampleRate/16000,r=new Float32Array(Math.floor(m.length/f));for(let i=0;i<r.length;i++){const a=Math.floor(i*f),z=Math.max(a+1,Math.min(m.length,Math.floor((i+1)*f)));let t=0;for(let k=a;k<z;k++)t+=m[k];r[i]=t/(z-a)}return{som:r,dur:d.duration}}finally{c.close?.()}}
async function somDoArquivo(b){
 let faixa=null;const erros=[];try{faixa=await Som.extrair(b)}catch(e){erros.push('faixa '+(e.name||e))}
 const m4a=faixa&&Som.m4a(faixa),op=[['m4a',m4a],['aac',faixa&&Som.adts(faixa)],['original',b.size<3e8?b:null]];
 for(const[n,x]of op)if(x)try{return{...await decodificar(x),leve:m4a||null}}catch(e){erros.push(n+' '+(e?.name||e))}
 throw Object.assign(Error('som'),{detalhe:erros.join(', ')+' · '+(b.type||'sem tipo')+' · '+(b.size/1048576).toFixed(1).replace('.',',')+' MB'})}
let ouvinte=null;
function transcrever(som,idioma,aviso){return new Promise((ok,no)=>{ouvinte?.terminate();const w=ouvinte=new Worker('voz.js',{type:'module'}),fim=()=>{w.terminate();if(ouvinte===w)ouvinte=null};
 w.onerror=e=>{fim();no(Error(e.message||'worker'))};
 w.onmessage=({data:d})=>{if(d.fase==='baixando')aviso('Preparando o ouvido do app: '+d.pct+'% de '+d.mb+' MB. Só na primeira vez.');else if(d.fase==='ouvindo')aviso('Ouvindo e escrevendo… '+d.pct+'%');else if(d.fase==='pronto'){fim();ok(d.saida)}else if(d.fase==='erro'){fim();no(Error(d.erro))}};
 w.postMessage({audio:som,idioma},[som.buffer])})}
// Frases curtas, com começo e fim: divide as longas na pontuação e junta os pedacinhos.
function frasesDaFala(saida){
 const r=[];for(const x of saida){let t=x.texto.replace(/[\[(*♪][^\])*♪]*[\])*♪]/g,' ').replace(/\s+/g,' ').trim();if(!/\p{L}/u.test(t))continue;
  const p=[];for(const y of t.match(/[^.!?…;:]+[.!?…;:]*["”»]?\s*/g)||[t]){const w=Texto.palavras(y);if(w.length<=13){p.push(y.trim());continue}
   const v=y.match(/[^,]+,?\s*/g)||[y];let a='';for(const z of v){if(a&&Texto.palavras(a+z).length>12){p.push(a.trim());a=''}a+=z}if(a.trim())p.push(a.trim())}
  const f=p.flatMap(y=>{const w=Texto.palavras(y);if(w.length<=16)return[y];const n=Math.ceil(w.length/11),k=Math.ceil(w.length/n);return Array.from({length:n},(_,i)=>w.slice(i*k,i*k+k).join(' ')).filter(Boolean)}).filter(y=>/\p{L}/u.test(y));
  const total=f.reduce((a,y)=>a+y.length,0)||1;let c=x.de;for(const y of f){const d=(x.ate-x.de)*y.length/total;r.push({o:y,de:c,ate:c+d});c+=d}}
 const j=[];for(const x of r){const a=j.at(-1);if(a&&(Texto.palavras(a.o).length<=2||Texto.palavras(x.o).length<=1)&&x.de-a.ate<.8&&Texto.palavras(a.o+' '+x.o).length<=12&&!/[.!?…]$/.test(a.o)){a.o+=' '+x.o;a.ate=x.ate}else if(j.length>=3&&j.slice(-3).every(y=>y.o===x.o))a.ate=x.ate;else j.push({...x})}
 return j.map(x=>({...novaLinha(x.o,''),inicio:+x.de.toFixed(2),fim:+x.ate.toFixed(2)}))}
// Texto colado com tempos ("0:05 Bonjour" ou o tempo numa linha e a frase na outra).
function linhasComTempo(texto){const l=Texto.linhas(texto),r=[];let t=null;for(const x of l){const m=x.match(/^\(?(?:(\d+):)?(\d{1,2}):(\d{2})\)?\s*(.*)$/);if(m){t=(+m[1]||0)*3600+ +m[2]*60+ +m[3];if(!m[4])continue}const o=m?m[4]:x;if(t==null)return null;r.push({...novaLinha(o,''),inicio:t});t=t+.01}return r.length?r:null}

/* ----- tela de vídeo ----- */
let arquivoPend=null;
const COMO={tiktok:'No TikTok, toque em Compartilhar e em Salvar vídeo.',instagram:'No Instagram, toque em Compartilhar e em Baixar. Alguns perfis não permitem.',facebook:'Se o Facebook permitir, toque nos três pontinhos do vídeo e em Salvar no aparelho.',youtube:'O YouTube não deixa salvar vídeos de outras pessoas. Se o vídeo é seu, escolha o arquivo. Senão, use as legendas, logo abaixo.',link:''};
TELAS.video=function(){
 T.fechar();const x=D.op.pendV||{rede:'link',url:''},nome=x.nome||'';let idioma=x.idioma||D.op.filtro||'',arquivo=arquivoPend,vivo=true,lendo=false,ref=x.id||'';arquivoPend=null;
 const estado=h('p',{role:'status'}),mais=h('div'),ti=h('input',{type:'text',value:nome,placeholder:'Nome para achar depois','aria-label':'Nome'});
 const langs=segmentos(Object.entries(IDIOMAS).map(([k,v])=>[k,v.nome]),idioma,v=>{idioma=v;x.idioma=v;if(arquivo&&!lendo)ouvir()});langs.className='chips quebra';
 const arq=h('input',{type:'file',accept:'video/*,audio/*,.mp3,.m4a,.mp4,.mov',hidden:true,onchange(){if(arq.files[0]){arquivo=arq.files[0];arq.value='';ouvir()}}});
 const temLingua=()=>idioma||(avisar('Escolha primeiro a língua do vídeo.'),false);
 async function guardar(linhas,dur){
  const semTempo=!linhas.some(l=>l.inicio!=null),musicaMesmo=x.rede==='musica',m={id:novoId(),titulo:ti.value.trim()||(Texto.palavras(linhas[0]?.o||'').slice(0,6).join(' ')||'Vídeo'),artista:x.artista||'',idioma,linhas,dur:dur||0};
  if(musicaMesmo)m.fonte={tipo:'arquivo',ref:'',nome:arquivo.name||''};else{m.rede=x.rede;if(x.url)m.link=x.url;m.fonte=arquivo?{tipo:'arquivo',ref:'',nome:REDES[x.rede]||'Vídeo'}:x.rede==='youtube'?{tipo:'youtube',ref,nome:''}:x.rede==='tiktok'&&ref?{tipo:'tiktok',ref,nome:''}:{tipo:'link',ref:'',nome:''}}
  if(arquivo)try{await gravar('audios',m.id,arquivo)}catch{return avisar('Não coube no aparelho. Libere espaço e tente de novo.')}
  classificar(m);D.musicas.push(m);D.op.pendV=null;await salvar();T.fila=[m.id];ir('m/'+m.id);if(m.linhas.some(l=>!l.t))traduzirMusica(m);else colorirMusica(m);if(semTempo)avisar('Passe as frases enquanto o vídeo toca: o app aprende o tempo.')}
 async function ouvir(){
  if(!temLingua()||lendo)return;lendo=true;acordado(true);const aviso=t=>{if(vivo)estado.textContent=t};
  try{aviso('Abrindo o som…');const s=await somDoArquivo(arquivo);
   if(s.dur>1200)throw Error('longo');const l=frasesDaFala(await transcrever(s.som,idioma,aviso));if(!vivo)return;if(!l.length)throw Error('vazio');if(s.leve){const nome=arquivo.name;arquivo=s.leve;arquivo.name=nome}await guardar(l,s.dur)
  }catch(e){aviso({som:'Não consegui abrir o som deste arquivo. Mande uma foto desta tela ao Claude. ('+e.detalhe+')',longo:'Este vídeo é longo demais. O limite é 20 minutos.',vazio:'Não ouvi nenhuma fala. Confira a língua ou use as legendas.'}[e.message]||(navigator.onLine?'Não consegui transcrever neste aparelho. Feche outros apps e tente de novo, ou use as legendas.':'Na primeira vez, o app precisa de internet para preparar o ouvido.'));console.warn('voz',e.message)}
  finally{lendo=false;acordado(false)}}
 const fotos=()=>mais.replaceChildren(leitorFotos({idioma,botao:'Usar este texto',aoTerminar:(l,i)=>{idioma=i;guardar(l.map(y=>novaLinha(y.o,y.t)))}}));
 const colar=async()=>{if(!temLingua())return;let t='';try{t=await navigator.clipboard.readText()}catch{}if(Texto.linhas(t).length<1||/^https?:\S+$/.test(t.trim()))return avisar('Copie primeiro o texto ou a transcrição do vídeo.');guardar(linhasComTempo(t)||separarColada(t))};
 tela.append(topo(x.rede==='musica'?'Transcrever música':x.rede==='link'?'Vídeo ou áudio falado':'Vídeo: '+(REDES[x.rede]||''),'nova'),h('div',{className:'rolar'},h('p',{},h('b',{},'Em que língua se fala?')),langs,
  h('div',{className:'carta'},h('b',{},'O app ouve e escreve'),COMO[x.rede]&&h('p',{className:'fraco'},COMO[x.rede]),x.url&&x.rede!=='link'&&h('a',{className:'botao',href:x.url,target:'_blank',rel:'noopener'},'Abrir no '+REDES[x.rede]),bt(arquivo?'Transcrever agora':'Escolher o vídeo salvo',()=>{if(!temLingua())return;arquivo?ouvir():arq.click()},'largo forte'),arq,estado,h('p',{className:'fraco',style:'font-size:14px'},'O vídeo não sai do iPhone. Na primeira vez, o app baixa cerca de 80 MB: prefira o Wi-Fi. Deixe a tela aberta enquanto ele ouve.')),
  h('label',{className:'campo'},h('span',{},'Nome (opcional)'),ti),
  h('div',{className:'carta'},h('b',{},'Sem salvar o vídeo'),h('p',{className:'fraco'},'Tire fotos das legendas que aparecem na tela, ou copie a transcrição.'),bt('Ler as legendas de fotos',fotos,'largo'),bt('Colar o texto copiado',colar,'largo')),mais));
 if(x.rede==='tiktok'&&!ref)idTikTok(x).then(i=>{ref=i;x.id=i});
 if(x.rede==='link'&&x.url&&!arquivo){estado.textContent='Baixando o áudio…';fetch(x.url,{referrerPolicy:'no-referrer'}).then(r=>{if(!r.ok)throw 0;return r.blob()}).then(b=>{if(!vivo)return;arquivo=b;if(!ti.value)ti.value=decodeURIComponent(x.url.split('/').pop().split('?')[0]).replace(/\.\w+$/,'').replace(/_/g,' ');estado.textContent=idioma?'':'Escolha a língua para começar.';if(idioma)ouvir()}).catch(()=>{if(vivo)estado.textContent='Este site não deixa o app baixar o áudio. Salve o arquivo e escolha-o aqui.'})}
 return()=>{vivo=false;if(lendo){ouvinte?.terminate();ouvinte=null}}};

/* ----- listas automáticas ----- */
const LISTAS=[['gospel','Gospel'],['outras','Outras músicas'],['tiktok','TikTok'],['instagram','Instagram'],['youtube','YouTube: vídeos curtos'],['facebook','Facebook'],['soltas','Para organizar']];
const FORTE=/(?<!\p{L})(jesu[s]?|jes[uú]s|christ(us|i|e)?|cristo|hal+elu[ij]ah?|al+eluia|aleluya|yeshua|hosann?a|messia[hs]?|mes[ií]as|messie|heilige[rn]? geist|holy (spirit|ghost)|saint[- ]esprit|esp[ií]ritu santo|calvary|calvario|golgatha)(?!\p{L})|Ιησο|Χριστ|αλληλου|ישוע|הללויה|יהוה|משיח|אלוהים|אלהים/giu;
const FRACO=/(?<!\p{L})(lord|god|savio?u?r|worship|praise|grace|holy|blessed|amen|herrn?|gott(es)?|retter|heiland|heilig\p{L}*|gnade|dieu|seigneur|sauveur|gr[aâ]ce|saint\p{L}*|dios|se[ñn]or|salvador|santo|gracia|gloria|deus|dei|domin[uei]\p{L}*|sanct\p{L}*)(?!\p{L})|Θε[οό]|Κ[υύ]ρι|אדוני|קדוש|ברוך/giu;
const HINOS=/stille nacht|silent night|noche de paz|noite feliz|douce nuit|adeste|amazing grace|minuit,? chr|holy night|salmo|psalm|tehillim|תהלים|מזמור|ψαλμ|^(jo[aã]o|mateus|marcos|lucas|g[eê]nesis) \d|agnus dei|ave maria|kyrie/i;
const GENERO=/christian|gospel|cristã|cristian|religi|worship|praise|devotional|inspirational|spiritual|chr[eé]tien|geistlich/i;
function classificar(m){
 if(m.listaMao)return;if(m.rede&&LISTAS.some(l=>l[0]===m.rede)){m.lista=m.rede;return}
 const t=[m.titulo,m.artista,...m.linhas.map(l=>l.o)].join('\n').normalize('NFC'),f=new Set((t.match(FORTE)||[]).map(Texto.norma)).size,w=(t.match(FRACO)||[]).length;
 const pontos=f*3+Math.min(w,6);
 m.lista=HINOS.test(m.titulo)||GENERO.test(m.genero||'')?'gospel':m.genero?(pontos>=6?'gospel':'outras'):pontos>=4?'gospel':'soltas'}
// Pergunta o gênero à loja da Apple, devagar, só para o que o texto não resolveu.
let organizando=false;
async function organizar(){if(organizando)return;organizando=true;let mudou=false;
 try{for(const m of D.musicas){if(m.lista&&!(m.lista==='soltas'&&!m.gen&&!m.listaMao))continue;const antes=m.lista;classificar(m);if(m.lista!==antes)mudou=true}
  if(mudou)await salvar();
  for(const m of[...D.musicas]){if(m.lista!=='soltas'||m.gen||m.listaMao||m.rede||!m.artista||!navigator.onLine)continue;
   try{const r=((await pegar('https://itunes.apple.com/search?media=music&entity=song&limit=6&country=BR&term='+encodeURIComponent(m.artista+' '+m.titulo),9000)).results||[]).find(y=>contem(m.titulo,y.trackName)>=.6&&contem(m.artista,y.artistName)>=.5);m.gen=true;if(r?.primaryGenreName)m.genero=r.primaryGenreName}catch{break}
   classificar(m);await salvar();if(/^#\/(playlists|lista)/.test(location.hash)&&!folha.open)desenhar();await new Promise(r=>setTimeout(r,3200))}
 }finally{organizando=false}}
const naLista=k=>D.musicas.filter(m=>(m.lista||'soltas')===k);
function moverLista(m,depois){abrirFolha(h('h2',{},'Em que lista fica “'+m.titulo+'”?'),LISTAS.map(([k,n])=>bt(n+(m.lista===k?' ✓':''),()=>{m.lista=k;m.listaMao=true;salvar();folha.close();depois()},'largo'+(m.lista===k?' forte':''))),bt('Cancelar',()=>folha.close(),'largo'))}
function listasOficiais(){return LISTAS.map(([k,n])=>[k,n,naLista(k).length]).filter(x=>x[2]||x[0]==='gospel').map(([k,n,q])=>h('div',{className:'item'},bt([h('b',{},n),h('small',{},q+(q===1?' item':' itens')+(k==='soltas'?': toque para escolher a lista':''))],()=>ir('lista/'+k),'abrir')))}
TELAS.lista=function(k){const l=LISTAS.find(x=>x[0]===k);if(!l)return ir('playlists');const v=naLista(k),ids=v.map(m=>m.id);
 tela.append(topo(l[1],'playlists'),h('div',{className:'rolar'},v.length>0&&bt('Tocar tudo',()=>abrirMusica(ids[0],ids),'forte'),h('br'),h('br'),v.map(m=>cartaoM({...m,artista:[IDIOMAS[m.idioma].nome,m.artista].filter(Boolean).join(' · ')},()=>abrirMusica(m.id,ids),bt('Mover',()=>moverLista(m,desenhar),'liso',{'aria-label':'Mover '+m.titulo}))),!v.length&&h('p',{className:'vazio'},'Ainda vazia. O que for desta lista entra aqui sozinho.')))};
