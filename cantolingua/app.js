'use strict';
/* ===== Dados ===== */
const IDIOMAS={
 grego:{nome:'Grego',voz:'el-GR',lang:'grc'},hebraico:{nome:'Hebraico',voz:'he-IL',lang:'he',rtl:true},
 latim:{nome:'Latim',voz:'it-IT',lang:'la'},alemao:{nome:'Alemão',voz:'de-DE',lang:'de'},
 frances:{nome:'Francês',voz:'fr-FR',lang:'fr'},espanhol:{nome:'Espanhol',voz:'es-ES',lang:'es'},
 ingles:{nome:'Inglês',voz:'en-US',lang:'en'}};
const FONTES={voz:'Voz do aparelho',arquivo:'Arquivo de áudio',youtube:'YouTube',tiktok:'TikTok',link:'Outro app'};
const ehVideo=m=>m?.fonte.tipo==='youtube'||m?.fonte.tipo==='tiktok',motor=t=>t==='tiktok'?'youtube':t==='link'?'relogio':t;
const CORES=['#ff6b6b','#5cc7ff','#ffd94d','#73e680','#cc9eff','#ff9e40','#ff94d1','#59ebd9','#d0b088','#bff240','#929fff','#b3bfcc'];
const cor=n=>n==null?'#fff':CORES[n%CORES.length];
const novoId=()=>crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2);

const Texto={
 palavras:s=>s.split(/\s+/).filter(Boolean),
 limpa:s=>s.replace(/^[\p{P}\p{S}]+|[\p{P}\p{S}]+$/gu,''),
 norma:s=>Texto.limpa(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/ς/g,'σ'),
 // "Stille{1} Nacht{2}" -> texto limpo + cores
 marcas(s){const cores={};const texto=Texto.palavras(s).map((p,i)=>{
   const m=p.match(/^(.+)\{(\d+)\}(.*)$/);if(!m||+m[2]<1)return p;cores[i]=+m[2]-1;return m[1]+m[3]}).join(' ');return{texto,cores}},
 youtube(s){const m=s.trim().match(/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})(?![\w-])/);return m?m[1]:null},
 linhas:s=>s.split(/\r?\n/).map(x=>x.trim()).filter(Boolean),
 relogio(s){s=Math.max(0,Math.floor(s||0));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}
};

const EXEMPLOS=[
['João 1:1','Novo Testamento','grego',[['Ἐν{1} ἀρχῇ{2} ἦν{3} ὁ{4} λόγος,{5}','No{1} princípio{2} era{3} o{4} Verbo,{5}'],['καὶ{6} ὁ{4} λόγος{5} ἦν{3} πρὸς{7} τὸν{8} θεόν,{8}','e{6} o{4} Verbo{5} estava{3} com{7} Deus,{8}'],['καὶ{6} θεὸς{8} ἦν{3} ὁ{4} λόγος.{5}','e{6} o{4} Verbo{5} era{3} Deus.{8}']]],
['Salmo 23:1','Salmo de Davi','hebraico',[['מִזְמוֹר{1} לְדָוִד{2}','Salmo{1} de{2} Davi{2}'],['יְהוָה{3} רֹעִי{4}','O SENHOR{3} é meu{4} pastor{4}'],['לֹא{5} אֶחְסָר{6}','não{5} terei{6} falta{6}']]],
['Adeste fideles','Hino de Natal, séc. XVIII','latim',[['Adeste,{1} fideles,{2}','Vinde,{1} fiéis,{2}'],['laeti,{3} triumphantes,{4}','alegres,{3} triunfantes,{4}'],['venite,{5} venite{5} in{6} Bethlehem.{7}','vinde,{5} vinde{5} a{6} Belém.{7}']]],
['Stille Nacht','Joseph Mohr, 1816','alemao',[['Stille{1} Nacht,{2} heilige{3} Nacht!{2}','Noite{2} silenciosa,{1} noite{2} santa!{3}'],['Alles{4} schläft,{5} einsam{6} wacht{7}','Tudo{4} dorme,{5} solitário{6} vela{7}']]],
['Minuit, chrétiens','Placide Cappeau, 1847','frances',[["Minuit,{1} chrétiens,{2} c'est{3} l'heure{4} solennelle{5}",'Meia-noite,{1} cristãos,{2} é{3} a{4} hora{4} solene{5}']]],
['Noche de paz','Federico Fliedner, séc. XIX','espanhol',[['Noche{1} de{2} paz,{3} noche{1} de{2} amor{4}','Noite{1} de{2} paz,{3} noite{1} de{2} amor{4}']]],
['Amazing Grace','John Newton, 1779','ingles',[['Amazing{1} grace!{2} how{3} sweet{4} the{5} sound{6}','Maravilhosa{1} graça!{2} quão{3} doce{4} o{5} som{6}'],['That{7} saved{8} a{9} wretch{10} like{11} me!{12}','que{7} salvou{8} um{9} miserável{10} como{11} eu!{12}']]]];
function novaLinha(o,t){o=Texto.marcas(o);t=Texto.marcas(t);return{id:novoId(),o:o.texto,t:t.texto,inicio:null,fim:null,co:o.cores,ct:t.cores}}
const exemplos=()=>EXEMPLOS.map(([titulo,artista,idioma,l])=>({id:novoId(),titulo,artista,idioma,fonte:{tipo:'voz',ref:'',nome:''},linhas:l.map(x=>novaLinha(...x))}));

let banco,D={musicas:[],playlists:[],palavras:[],op:{}};
const PADRAO={letra:0,traducao:true,so:true,partes:true,tela:2,painel:false,vel:1,reps:3,cantar:false,modo:'normal',lacunas:0,filtro:''};
const pedido=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
async function abrirBanco(){const r=indexedDB.open('cantolingua',1);r.onupgradeneeded=()=>{r.result.createObjectStore('dados');r.result.createObjectStore('audios')};banco=await pedido(r)}
const ler=(l,k)=>pedido(banco.transaction(l).objectStore(l).get(k));
const gravar=(l,k,v)=>new Promise((ok,no)=>{const t=banco.transaction(l,'readwrite');v===undefined?t.objectStore(l).delete(k):t.objectStore(l).put(v,k);t.oncomplete=()=>ok();t.onerror=t.onabort=()=>no(t.error)});
const salvar=()=>gravar('dados','tudo',D).catch(()=>avisar('Não consegui salvar. O iPhone pode estar sem espaço.'));
const musica=id=>D.musicas.find(m=>m.id===id);

/* ===== Interface: utilidades ===== */
const $=s=>document.querySelector(s),tela=$('#tela'),folha=$('#folha'),som=$('#som');
function h(tag,props,...filhos){const e=document.createElement(tag);
 for(const[k,v]of Object.entries(props||{})){if(v==null||v===false)continue;
  if(k.startsWith('on'))e.addEventListener(k.slice(2),v);else if(k==='style')e.style.cssText=v;else if(k in e&&k!=='list')e[k]=v;else e.setAttribute(k,v)}
 e.append(...filhos.flat().filter(x=>x!=null&&x!==false));return e}
const bt=(t,f,c='',p={})=>h('button',{type:'button',className:c,onclick:f,...p},t);
let tAviso;function avisar(t){const a=$('#aviso');a.textContent=t;a.classList.add('ver');clearTimeout(tAviso);tAviso=setTimeout(()=>a.classList.remove('ver'),4500)}
const ICONES={lixo:'M9 3h6l1 2h4v2H4V5h4zM6 9h12l-1 12H7zM10 11v8h1.500v-8zM12.500 11v8H14v-8z',play:'M7 4v16l13-8z',pause:'M6 4h4v16H6zM14 4h4v16h-4z',antes:'M6 5h2v14H6zM20 5v14L9 12z',depois:'M16 5h2v14h-2zM4 5v14l11-7z',repetir:'M7 7h9v3l5-4.500-5-4.500v3H5v7h2zM17 17H8v-3l-5 4.500 5 4.500v-3h11v-7h-2z',pular:'M3 5v14l8-7zM11 5v14l8-7zM19 5h2v14h-2z'};
function icone(n){const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');const p=document.createElementNS(s.namespaceURI,'path');p.setAttribute('d',ICONES[n]);s.append(p);return s}
const redondo=(i,nome,f,c='')=>bt(icone(i),f,c,{'aria-label':nome});
const segmentos=(ops,atual,f)=>{const d=h('div',{className:'segmentos'},ops.map(([v,n])=>bt(n,()=>{[...d.children].forEach(b=>b.setAttribute('aria-pressed',b.v===v));f(v)},'',{'aria-pressed':String(v===atual),v})));[...d.children].forEach((b,i)=>b.v=ops[i][0]);return d};
function abrirFolha(...c){folha.replaceChildren(...c.flat(2).filter(Boolean));if(!folha.open)folha.showModal();document.activeElement?.blur()}
folha.addEventListener('click',e=>{if(e.target===folha)folha.close()});
const confirmar=(texto,acao,f)=>abrirFolha(h('p',{},texto),bt(acao,()=>{folha.close();f()},'largo perigo'),bt('Cancelar',()=>folha.close(),'largo'));

function frase(texto,cores,idioma,{ocultas,tocar}={}){
 const i=IDIOMAS[idioma];
 return h('div',{lang:i?i.lang:'pt-BR',dir:i&&i.rtl?'rtl':'ltr'},Texto.palavras(texto).map((p,n)=>{
  const oc=ocultas&&ocultas(n);
  return h(tocar?'button':'span',{className:'palavra'+(oc?' oculta':''),style:'color:'+cor(cores[n]),textContent:p,'aria-label':oc?'Palavra oculta':null,onclick:tocar&&(e=>tocar(n,e.currentTarget))})}))}

/* ===== Tocador ===== */
const T={id:null,fila:[],tocando:false,linha:-1,suaVez:false,cont:0,url:null,yt:null,ytPronto:false,ficha:0,espera:null,ignorar:0,trava:null,mutar:null,parte:0,car:0,
 get m(){return musica(this.id)},externo:null,pos:0,ini:0,get tipo(){return this.m?this.externo||motor(this.m.fonte.tipo):null},grav:[],
 // A pessoa passa os versos: sem tempos marcados, ou quando ela escolhe.
 get manual(){const m=this.m;return!!m&&this.tipo!=='voz'&&m.linhas.length>0&&((this.noCarro?null:m.manual)??!m.linhas.some(l=>l.inicio!=null))},get modo(){return this.tipo==='relogio'||this.manual?'normal':D.op.modo},get ls(){return this.m?this.m.linhas:[]},
 // Velocidade: a de cada música ou vídeo; sem escolha, a geral.
 get vel(){return this.m?.vel||D.op.vel||1},
 aplicarVel(){if(this.tipo==='youtube'){if(this.ytPronto)this.yt.setPlaybackRate(this.vel)}else{som.defaultPlaybackRate=som.playbackRate=this.vel;som.preservesPitch=som.webkitPreservesPitch=true}},
 async carregar(id,fila,forcar){
  if(fila)this.fila=fila;if(id===this.id&&!forcar)return;
  this.fechar();this.id=id;const ficha=++this.ficha,m=this.m;if(!m)return;
  if(m.fonte.tipo==='arquivo'){const b=await ler('audios',id);if(ficha!==this.ficha)return;
   if(b){this.url=URL.createObjectURL(b);som.src=this.url;som.load()}else avisar('O áudio desta música não está neste aparelho. Abra Editar e escolha o arquivo.')}
  if(ehVideo(m)&&navigator.onLine)(m.fonte.tipo==='tiktok'?abrirTikTok:abrirYouTube)(m.fonte.ref,ficha);
  mudou()},
 fechar(){this.pausar();this.ficha++;som.removeAttribute('src');som.load();if(this.url)URL.revokeObjectURL(this.url);this.url=null;
  if(this.yt){try{this.yt.destroy()}catch{}}this.yt=null;this.ytPronto=false;$('#video').replaceChildren();this.id=null;this.linha=-1;this.cont=0;this.externo=null;this.pos=0;this.ini=0;this.grav=[]},
 // Outra origem do som: 'relogio' (toca em outro app e a letra só acompanha) ou 'voz'.
 usar(x){const id=this.id,fila=this.fila;this.fechar();this.id=id;this.fila=fila;this.externo=x;if(x==='relogio'){const i=this.proxima(-1);if(i>=0){this.linha=i;this.pos=this.ls[i].inicio}}},
 tempo(){return this.tipo==='relogio'?this.pos+(this.ini?(Date.now()-this.ini)/1000:0):this.tipo==='youtube'?(this.ytPronto?this.yt.getCurrentTime()||0:0):som.currentTime||0},
 duracao(){if(this.tipo==='relogio')return this.m.dur||(this.ls.some(l=>l.inicio!=null)?this.ls.reduce((a,l)=>Math.max(a,l.inicio||0),0)+15:1800);const d=this.tipo==='youtube'?(this.ytPronto?this.yt.getDuration():0):som.duration;return isFinite(d)?d:0},
 fonteToca(){if(this.tipo==='relogio')return!!this.ini;if(this.tipo==='youtube'){const s=this.ytPronto?this.yt.getPlayerState():-1;return s===1||s===3}return !som.paused&&!som.ended},
 acabou(){return this.tipo==='relogio'?this.tempo()>=this.duracao():this.tipo==='youtube'?this.ytPronto&&this.yt.getPlayerState()===0:som.ended},
 ligar(){if(this.tipo==='relogio'){this.ini=Date.now();return}if(this.tipo==='youtube'){if(this.ytPronto){this.aplicarVel();this.yt.playVideo()}}
  else{this.aplicarVel();som.play().catch(e=>{if(e.name!=='AbortError'){this.tocando=false;mudou();avisar('Não consegui tocar este áudio. Se ele veio do Apple Music, é protegido e não funciona aqui.')}})}},
 desligar(){if(this.tipo==='relogio'){this.pos=this.tempo();this.ini=0;return}if(this.tipo==='youtube'){if(this.ytPronto)this.yt.pauseVideo()}else som.pause()},
 alternar(){this.tocando?this.pausar():this.tocar()},
 tocar(){const m=this.m;if(!m)return;
  if(this.tipo==='arquivo'&&!this.url)return avisar('Esta música está sem áudio. Abra Editar e escolha o arquivo.');
  if(this.tipo==='youtube'&&!this.ytPronto)return avisar(navigator.onLine?'O vídeo ainda está carregando.':'O YouTube precisa de internet.');
  if(this.tipo==='voz'&&!m.linhas.length)return avisar('Cole a letra em Editar primeiro.');
  this.cancelar();this.tocando=true;this.ignorar=performance.now()+400;acordado(true);
  this.tipo==='voz'?this.falarLinha(Math.max(0,this.linha)):this.ligar();mudou()},
 pausar(){this.cancelar();this.tocando=false;calar();if(this.id&&this.tipo!=='voz')this.desligar();this.ignorar=performance.now()+600;acordado(false);mudou()},
 cancelar(){clearTimeout(this.espera);this.suaVez=false},
 proxima(i){return this.ls.findIndex((l,n)=>n>i&&(this.tipo==='voz'||l.inicio!=null))},
 anterior(i){for(let n=i-1;n>=0;n--)if(this.tipo==='voz'||this.ls[n].inicio!=null)return n;return -1},
 linhaEm(t){let r=-1;this.ls.forEach((l,i)=>{if(l.inicio!=null&&l.inicio<=t+.05)r=i});return r},
 fim(i){const p=this.proxima(i),l=this.ls[i],f=p>=0?this.ls[p].inicio:(this.duracao()||Infinity)-.15;return l&&l.fim>l.inicio?Math.min(l.fim,f):f},
 // Coloca na frase i; quem=true vem de um toque da pessoa.
 irLinha(i,quem=true){if(!this.ls[i])return;this.parte=0;if(this.manual){this.linha=i;return mudou()}if(quem){this.cancelar();this.cont=0}
  if(this.tipo==='voz'){calar();this.linha=i;if(this.tocando)this.falarLinha(i);mudou();return}
  if(this.ls[i].inicio==null)return;this.irTempo(this.ls[i].inicio,false,i)},
 irTempo(t,quem=true,i=this.linhaEm(t)){if(quem){this.cancelar();this.cont=0}
  this.linha=this.manual?this.linha:i;this.ignorar=performance.now()+(this.tipo==='youtube'?450:60);
  if(this.tipo==='relogio'){this.pos=t;if(this.ini)this.ini=Date.now()}else if(this.tipo==='youtube'){if(this.ytPronto)this.yt.seekTo(t,true)}else if(som.src)som.currentTime=t;
  if(this.tocando&&!this.fonteToca())this.ligar();mudou()},
 // Passar o verso sem mexer na música; cada passada ensina o tempo.
 passar(d){const p=this.parte+d,ps=this.ls[Math.max(0,this.linha)];if(ps&&D.op.so&&p>=0&&p<Partes.de(ps,this.m.idioma).length){this.parte=p;return mudou()}
  const n=this.ls.length,de=Math.max(0,this.linha),i=de+d;
  if(this.tocando){const t=this.tempo();while(this.grav.length&&this.grav.at(-1)>=t)this.grav.pop();if(!this.grav.length&&de===0)this.grav[0]=0;
   if(d>0&&i<n&&this.grav.length===i)this.grav[i]=Math.max(0,t-.15);if(d<0)this.grav.length=Math.min(this.grav.length,Math.max(0,i)+1)}
  if(i>=n){if(this.aprendeu())this.guardarTempos();return}
  if(i<0)return;this.linha=i;this.parte=0;mudou()},
 aprendeu(){return this.ls.length>1&&this.grav.length===this.ls.length&&this.grav.every(x=>x!=null)},
 guardarTempos(){if(!this.aprendeu())return;const m=this.m,g=this.grav,tinha=m.linhas.some(l=>l.inicio!=null);this.grav=[];
  const vai=()=>{m.linhas.forEach((l,i)=>{l.inicio=+g[i].toFixed(2);l.fim=null});m.manual=false;salvar();if(location.hash==='#/m/'+m.id&&!folha.open)desenhar();avisar('Aprendi o tempo: agora a letra passa sozinha. Para passar você mesmo, toque em Modo.')};
  tinha?confirmar('Guardar os tempos que você acabou de marcar? A letra vai passar sozinha com eles.','Guardar meus tempos',vai):vai()},
 avancar(){if(this.manual)return this.passar(1);const p=this.proxima(this.linha);p>=0?this.irLinha(p):this.outraMusica()},
 voltar(){if(this.manual)return this.passar(-1);const p=this.anterior(this.linha);p>=0?this.irLinha(p):this.tipo==='voz'?this.irLinha(0):this.irTempo(0)},
 repetir(){if(this.manual)return this.irTempo(Math.max(0,this.grav[this.linha]??this.tempo()-6));this.linha>=0?this.irLinha(this.linha):this.tipo==='voz'?this.irLinha(0):this.irTempo(0)},
 async outraMusica(){if(this.manual&&this.aprendeu())this.guardarTempos();const i=this.fila.indexOf(this.id),carro=location.hash==='#/carro';
  const ext=this.externo;let p=i<0||ext==='relogio'?null:this.fila.slice(i+1).find(x=>musica(x)&&!(carro&&(ehVideo(musica(x))||musica(x).fonte.tipo==='link')));
  if(!p){this.pausar();this.cont=0;if(this.tipo!=='voz')this.irTempo(0);this.linha=-1;mudou();return} // fim da fila: volta ao começo
  const antigo=this.id;await this.carregar(p);if(ext==='voz')this.usar('voz');
  if(location.hash==='#/m/'+antigo){history.replaceState(null,'','#/m/'+p);desenhar()}
  if(this.tipo==='youtube')this.aoAprontar=true;else this.tocar()},
 falarLinha(i){this.linha=i;this.car=0;const l=this.ls[i],ini=performance.now();if(!l)return;
  falar(l.o,this.m.idioma,()=>{if(this.tocando)this.concluiu(i,(performance.now()-ini)/1000,true)},()=>{this.tocando=false;mudou()});mudou()},
 // A frase i terminou: decide o que vem depois.
 concluiu(i,dur,corte){const modo=this.modo;let p=i;
  if(modo==='treino'&&++this.cont>=D.op.reps){this.cont=0;p=this.proxima(i)}
  if(modo==='normal')p=this.proxima(i);
  if(p<0)return this.outraMusica();
  // Mudando de frase sem pausa, a gravação já está no ponto certo: segue sem corte.
  if(p!==i&&!corte&&!D.op.cantar){this.linha=p;return mudou()}
  if(!D.op.cantar||modo==='normal')return this.irLinha(p,false);
  this.suaVez=true;if(this.tipo!=='voz')this.desligar();mudou();
  this.espera=setTimeout(()=>{this.suaVez=false;this.irLinha(p,false)},Math.min(15,Math.max(1,dur))*1000)},
 tique(){
  if(!this.id||this.tipo==='voz'||this.suaVez||performance.now()<this.ignorar)return;
  const toca=this.fonteToca();
  // play/pause feito no próprio vídeo, no fone ou na tela bloqueada
  if(toca!==this.tocando&&!this.acabou()){if(toca){this.tocando=true;acordado(true);mudou()}else{this.parado=(this.parado||0)+1;if(this.parado>40){this.parado=0;this.tocando=false;mudou()}return}}
  this.parado=0;if(!this.tocando)return;
  const t=this.tempo(),fim=this.acabou();
  if(this.modo!=='normal'){
   if(this.linha<0){const i=this.linhaEm(t);if(i>=0){this.linha=i;mudou()}}
   const i=this.linha,l=this.ls[i];
   if(l&&l.inicio!=null){if(fim||t>=this.fim(i)-.04)this.concluiu(i,(this.fim(i)-l.inicio)/this.vel,fim);return}
  }else if(!this.manual){const i=this.linhaEm(t);if(i!==this.linha){this.linha=i;mudou()}}
  if(fim)this.outraMusica()}
};
setInterval(()=>{T.tique();if(aoTique)aoTique()},50);
let aoMudar=null,aoTique=null;function mudou(){if(aoMudar)aoMudar()}

async function acordado(sim){try{if(sim&&!T.trava&&navigator.wakeLock){T.trava=await navigator.wakeLock.request('screen');T.trava.addEventListener('release',()=>T.trava=null);if(!T.tocando)acordado(false)}
 else if(!sim&&T.trava)await T.trava.release()}catch{}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&T.tocando)acordado(true)});

/* voz do aparelho */
let fala=null;
function calar(){if(fala){fala.onend=fala.onerror=null;fala=null}if(window.speechSynthesis)speechSynthesis.cancel()}
function falar(texto,idioma,fim,falha){
 calar();const info=IDIOMAS[idioma];if(!window.speechSynthesis){avisar('Este aparelho não tem voz.');falha&&falha();return}
 const vozes=speechSynthesis.getVoices(),pre=info.voz.slice(0,2);
 const v=vozes.find(x=>x.lang.replace('_','-')===info.voz)||vozes.find(x=>x.lang.slice(0,2)===pre);
 if(vozes.length&&!v){avisar('Falta a voz de '+info.nome+' neste aparelho. No iPhone: Ajustes > Acessibilidade > Conteúdo Falado > Vozes.');falha&&falha();return}
 const u=fala=new SpeechSynthesisUtterance(texto);u.lang=info.voz;if(v)u.voice=v;u.rate=.8*T.vel;
 u.onboundary=e=>{if(fala===u&&e.name!=='sentence')T.car=e.charIndex};
 u.onend=()=>{if(fala===u){fala=null;fim&&fim()}};u.onerror=()=>{if(fala===u){fala=null;avisar('A voz do aparelho falhou. Toque de novo.');falha&&falha()}};
 speechSynthesis.speak(u)}
if(window.speechSynthesis)speechSynthesis.getVoices();

/* YouTube */
let apiYT;
function carregarApi(){return apiYT||(apiYT=new Promise((ok,no)=>{window.onYouTubeIframeAPIReady=ok;const s=h('script',{src:'https://www.youtube.com/iframe_api'});s.onerror=()=>{apiYT=null;s.remove();no()};document.head.append(s)}))}
function abrirTikTok(ref,ficha){if(!/^\d+$/.test(ref))return;const alvo=h('div');$('#video').replaceChildren(alvo);T.yt=new TikTokPlayer(alvo,{videoId:ref,events:{onReady(){if(ficha!==T.ficha)return;T.ytPronto=true;if(T.aoAprontar){T.aoAprontar=false;T.tocar()}mudou()},onError(){if(ficha!==T.ficha)return;T.pausar();avisar('O TikTok não abriu este vídeo aqui.')}}})}
async function abrirYouTube(ref,ficha){
 if(!/^[\w-]{11}$/.test(ref))return avisar('O link do YouTube não é válido.');
 try{await carregarApi()}catch{return avisar('O YouTube precisa de internet.')}
 if(ficha!==T.ficha)return;const alvo=h('div');$('#video').replaceChildren(alvo);
 T.yt=new YT.Player(alvo,{videoId:ref,playerVars:{playsinline:1,rel:0,origin:location.origin},events:{
  onReady(){if(ficha!==T.ficha)return;T.ytPronto=true;T.aplicarVel();if(T.aoAprontar){T.aoAprontar=false;T.tocar()}mudou()},
  onStateChange(e){if(ficha===T.ficha&&T.ytPronto&&e.data===1)T.aplicarVel()},
  onError(e){if(ficha!==T.ficha)return;T.pausar();const m=T.m,outro=m?.reservas?.shift();if(outro){m.fonte.ref=outro;salvar();avisar('Este vídeo não abre aqui. Troquei por outro da mesma música.');return T.carregar(m.id,null,true)}avisar(erroVideo(e.data))}}})}

/* ===== Cores ===== */
function corLivre(l){const u=new Set([...Object.values(l.co),...Object.values(l.ct)]);let c=0;while(u.has(c))c++;return c}
function colorirSozinho(m){
 const dic={};let n=0;
 for(const x of D.musicas)if(x.idioma===m.idioma)for(const l of x.linhas){const o=Texto.palavras(l.o),t=Texto.palavras(l.t);
  for(const i in l.co)for(const j in l.ct)if(l.co[i]===l.ct[j]&&o[i]&&t[j])(dic['_'+Texto.norma(o[i])]??=new Set()).add(Texto.norma(t[j]))}
 for(const l of m.linhas){const o=Texto.palavras(l.o),t=Texto.palavras(l.t);
  o.forEach((p,i)=>{if(l.co[i]!=null)return;const s=dic['_'+Texto.norma(p)];if(!s)return;const j=t.findIndex((q,k)=>l.ct[k]==null&&s.has(Texto.norma(q)));if(j<0)return;const c=corLivre(l);l.co[i]=c;l.ct[j]=c;n++})}
 if(n)salvar();return n}
const traducaoDe=(l,n)=>l.co[n]==null?'':[...new Set(Texto.palavras(l.t).filter((_,j)=>l.ct[j]===l.co[n]).map(Texto.limpa))].join(' ');

// Acha a maior letra em que a frase ativa e a tradução cabem inteiras. O tamanho escolhido em Opções é o máximo.
function ajustarLetra(letra,max){const v=letra.querySelector('.verso.ativo');if(!v||!letra.clientHeight)return;
 const corpo=v.querySelector('.corpo'),pal=[...v.querySelectorAll('.palavra')],e=getComputedStyle(letra),alt=letra.clientHeight-parseFloat(e.paddingTop)-parseFloat(e.paddingBottom)-28-(letra.querySelector('.verso.anterior')?.offsetHeight||0),poe=x=>letra.style.setProperty('--letra',x+'px');
 letra.classList.add('medir');let a=11,b=(max||Math.max(56,Math.min(130,letra.clientWidth*.1|0)))+1;while(b-a>1){const x=(a+b)>>1;poe(x);corpo.offsetHeight<=alt&&pal.every(q=>q.offsetWidth+x*.27<=corpo.clientWidth)?a=x:b=x}
 letra.classList.remove('medir');poe(a);while(a>11&&letra.scrollHeight>letra.clientHeight+1)poe(--a)}

/* ===== Telas ===== */
const ir=x=>location.hash='#/'+x;
const topo=(titulo,volta,...acoes)=>h('div',{className:'topo'+(volta!=null?' menor':'')},volta!=null&&bt('‹ Voltar',()=>ir(volta),'liso'),h('h1',{},titulo),acoes);
const cartaoM=(m,abrir,...extra)=>h('div',{className:'item'},bt([h('b',{},m.titulo),h('small',{},[m.artista,m.rede?REDES[m.rede]:m.origem==='apple'&&m.fonte.tipo==='youtube'?'Apple Music + vídeo':FONTES[m.fonte.tipo]].filter(Boolean).join(' · '))],abrir,'abrir'),extra);

const TELAS={
 ''(){const f=D.op.filtro,usa=Object.keys(IDIOMAS).filter(i=>(!f||f===i)&&D.musicas.some(m=>m.idioma===i));
  tela.append(topo('Músicas',null,bt('+ Nova',()=>ir('nova'),'forte')),h('div',{className:'rolar'},
   Fila.cartao(),Lote.cartao(),filtro(),usa.length?usa.map(i=>{const l=D.musicas.filter(m=>m.idioma===i);return[h('h2',{},IDIOMAS[i].nome),l.map(m=>cartaoM(m,()=>abrirMusica(m.id,l.map(x=>x.id)),bt(icone('lixo'),()=>apagarMusica(m,desenhar),'liso lixo',{'aria-label':'Apagar '+m.titulo})))]}).flat(2):h('p',{className:'vazio'},'Nenhuma música aqui ainda. Toque em + Nova.')))},

 playlists(){const nome=h('input',{type:'text',placeholder:'Nome da playlist',className:'cresce','aria-label':'Nome da playlist'});
  tela.append(topo('Playlists',null),h('div',{className:'rolar'},
   h('form',{className:'linha',onsubmit(e){e.preventDefault();const n=nome.value.trim();if(!n)return;D.playlists.push({id:novoId(),nome:n,ids:[]});salvar();ir('p/'+D.playlists.at(-1).id)}},nome,h('button',{className:'forte'},'Criar')),h('br'),
   h('h2',{},'Listas automáticas'),listasOficiais(),h('h2',{},'Minhas playlists'),
   D.playlists.length?D.playlists.map(p=>h('div',{className:'item'},bt([h('b',{},p.nome),h('small',{},p.ids.length+(p.ids.length===1?' música':' músicas'))],()=>ir('p/'+p.id),'abrir'))):h('p',{className:'vazio'},'Crie uma playlist por idioma, tema ou dificuldade.')))},

 p(id){const p=D.playlists.find(x=>x.id===id);if(!p)return ir('playlists');
  const troca=(i,d)=>{const j=i+d;[p.ids[i],p.ids[j]]=[p.ids[j],p.ids[i]];salvar();desenhar()};
  const fora=D.musicas.filter(m=>!p.ids.includes(m.id));
  tela.append(topo(p.nome,'playlists',bt('Apagar',()=>confirmar('Apagar a playlist? As músicas continuam no app.','Apagar playlist',()=>{D.playlists=D.playlists.filter(x=>x!==p);salvar();ir('playlists')}),'liso perigo')),
   h('div',{className:'rolar'},p.ids.length>0&&bt('Tocar tudo',()=>{abrirMusica(p.ids[0],[...p.ids])},'forte'),h('h2',{},'Nesta playlist'),
   p.ids.map((x,i)=>cartaoM(musica(x),()=>abrirMusica(x,[...p.ids]),bt('↑',()=>troca(i,-1),'liso',{disabled:!i,'aria-label':'Subir'}),bt('✕',()=>{p.ids.splice(i,1);salvar();desenhar()},'liso',{'aria-label':'Tirar da playlist'}))),
   !p.ids.length&&h('p',{className:'fraco'},'Ainda vazia.'),h('h2',{},'Adicionar'),fora.map(m=>cartaoM(m,()=>{p.ids.push(m.id);salvar();desenhar()},h('span',{style:'padding:16px;font-size:22px','aria-hidden':'true'},'+')))))},

 m(id){const m=musica(id);if(!m)return ir('');T.carregar(id,T.fila.includes(id)?null:[id]);completarSozinho(m);setTimeout(()=>conferirLetra(m),1500);
  const voz=T.tipo==='voz',rel=T.tipo==='relogio',semRede=T.tipo==='youtube'&&!T.yt&&!navigator.onLine,temTempo=m.linhas.some(l=>l.inicio!=null),manual=T.manual,so=D.op.so&&(voz||temTempo||manual),rev=new Set();
  const oculta=(i,n)=>D.op.lacunas>0&&(i*31+n*47+13)%100<D.op.lacunas&&!rev.has(i+'-'+n);
  const letra=h('div',{className:'rolar letra'+(so?' so':''),style:'--letra:'+(D.op.letra||34)+'px'},m.linhas.map((l,i)=>h('div',{className:'verso'},
   (voz||manual||l.inicio!=null)&&bt('▶\uFE0E',()=>{T.irLinha(i);if(!T.tocando&&!manual)T.tocar()},'ir',{'aria-label':'Ir para esta frase'}),
   h('div',{className:'corpo'},h('div',{className:'original'},frase(l.o,l.co,m.idioma,{ocultas:n=>oculta(i,n),tocar(n,el){if(el.classList.contains('oculta')){rev.add(i+'-'+n);el.classList.remove('oculta');el.removeAttribute('aria-label')}else folhaPalavra(m,l,n)}})),
    D.op.traducao&&h('div',{className:'traducao'},frase(l.t,l.ct))))),!m.linhas.length&&h('div',{className:'vazio'},h('p',{},'Esta música ainda está sem letra.'),bt('Procurar a letra na internet',()=>ir('trocar/'+m.id),'largo'),bt('Colar a letra copiada',()=>colarNaMusica(m),'largo forte'),bt('Escrever',()=>ir('editar/'+m.id),'largo')));
  const vez=h('div',{className:'suavez'},'Sua vez de cantar'),play=redondo('play','Tocar',()=>T.alternar(),'play'),barra=barraTempo();
  // Tempo e modo ficam recolhidos para sobrar espaço para a letra.
  const nomes=[['normal','Normal'],['frase','Repetir frase'],['treino','Treino']],aba=bt('',()=>{D.op.painel=!D.op.painel;salvar();verPainel();ajustar()},'liso aba'),
   dentro=h('div',{},!voz&&barra.el,!voz&&m.linhas.length>0&&segmentos([['auto','Passa sozinha'],['eu','Eu passo']],manual?'eu':'auto',v=>{if(v==='auto'&&!temTempo){avisar('O app ainda não sabe o tempo desta música. Passe a letra uma vez até o fim, e ele aprende.');return desenhar()}m.manual=v==='eu';T.grav=[];if(m.manual&&T.linha<0)T.linha=0;salvar();desenhar()}),!rel&&!manual&&segmentos(nomes,D.op.modo,v=>{D.op.modo=v;T.cont=0;salvar();verPainel()})),botVel=bt('Velocidade: '+textoVel(),()=>folhaVelocidade(m),'liso aba',{id:'vel'}),painel=h('div',{},h('div',{className:'abas'},aba,botVel,m.linhas.length>0&&!som1(m)&&bt('Letra errada?',()=>ir('trocar/'+m.id),'liso aba')),dentro);
  const verPainel=()=>{dentro.hidden=!D.op.painel;aba.textContent=(manual?'Eu passo a letra':rel?'Tempo':'Modo: '+nomes.find(x=>x[0]===D.op.modo)[1])+(D.op.painel?' ▴':' ▾');aba.setAttribute('aria-expanded',String(!!D.op.painel))};verPainel();
  // Tamanho automático: a maior letra em que a frase e a tradução cabem inteiras.
  const ajustar=()=>{if(so)ajustarLetra(letra,D.op.letra)};
  const usa=x=>()=>{T.usar(x);desenhar()},aviso=semRede?h('div',{className:'carta',style:'margin:0 0 8px;background:var(--fundo)'},h('b',{},'Sem internet, o vídeo não toca aqui'),bt('Acompanhar o áudio de outro app',usa('relogio'),'largo forte'),bt('Ouvir com a voz do iPhone',usa('voz'),'largo')):
   manual?h('p',{className:'fraco',style:'text-align:center;margin:0 0 2px;font-size:15px'},m.fonte.tipo==='link'&&m.link&&h('a',{href:m.link,target:'_blank',rel:'noopener',style:'color:var(--acao);font-weight:600;display:block'},'Abrir o vídeo no '+REDES[m.rede]),rel?'Toque a música no outro app e aperte ▶\uFE0E no mesmo instante. ':'','Toque na tela ou deslize para passar.',h('b',{id:'passo',style:'display:block'})):
   rel&&h('div',{},h('p',{className:'fraco',style:'text-align:center;margin:0 0 6px;font-size:15px'},'Toque a música no outro app. Aperte ▶\uFE0E quando ouvir a frase da tela.'),h('div',{className:'linha',style:'margin-bottom:6px'},bt('Letra atrasada',()=>T.irTempo(T.tempo()+.5),'cresce'),bt('Letra adiantada',()=>T.irTempo(Math.max(0,T.tempo()-.5)),'cresce')));
  const passo=false;
  if(manual){let x0=0,y0=0,des=0;
   letra.addEventListener('touchstart',e=>{x0=e.touches[0].clientX;y0=e.touches[0].clientY},{passive:true});
   letra.addEventListener('touchend',e=>{const dx=e.changedTouches[0].clientX-x0,dy=e.changedTouches[0].clientY-y0;if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.4){des=Date.now();T.passar(dx<0?1:-1)}},{passive:true});
   letra.addEventListener('click',e=>{if(Date.now()-des>400&&so&&!e.target.closest('button'))T.passar(1)})}
  tela.append(topo(m.titulo,'',bt('Dirigir',()=>dirigir(m)),bt('Opções',()=>opcoes(m))),letra,
   h('div',{className:'controles'},aviso,vez,traduzindo.has(id)?h('p',{id:'traduz',className:'fraco',style:'margin:2px 0;text-align:center'},traduzindo.get(id).texto):m.linhas.some(l=>!l.t)&&bt(noLimite()&&!D.op.claude?'Por que não traduziu?':'Completar tradução',()=>{if(noLimite()&&!D.op.claude)return semTradutor(m);traduzirMusica(m);desenhar()},'liso'),passo&&bt('Marcar o tempo das frases para usar o loop',()=>ir('sync/'+id),'liso'),painel,
    h('div',{className:'botoes'},redondo('antes','Frase anterior',()=>T.voltar()),redondo('repetir','Repetir a frase',()=>T.repetir()),play,redondo('depois','Próxima frase',()=>T.avancar()),redondo('pular','Próxima música',()=>T.outraMusica()))));
  let ultima=-2,ultPt;const versos=[...letra.querySelectorAll('.verso')],antes=so&&h('div',{className:'verso anterior'});if(antes)letra.prepend(antes);
  const verParte=()=>{const i=Math.max(0,T.linha),v=versos[i];if(!so||!v)return;const k=Partes.atual(),c=i+'/'+k;if(c===ultPt)return;ultPt=c;Partes.mostrar(v,m.linhas[i],k);const a=T.linha<0?null:Partes.antes(i,k);antes.replaceChildren(...(a?[h('div',{className:'corpo'},a)]:[]));antes.hidden=!a;ajustar()};
  aoMudar=()=>{vez.hidden=!T.suaVez;tela.classList.toggle('limpa',T.tocando&&m.linhas.length>0);const pp=$('#passo');if(pp){const n=m.linhas.length,i=Math.max(0,T.linha)+1;pp.textContent='Verso '+i+' de '+n+(i===n&&T.aprendeu()?' · passe mais uma vez para guardar o tempo':'')}const s=T.tocando;play.replaceChildren(icone(s?'pause':'play'));play.setAttribute('aria-label',s?'Pausar':'Tocar');
   if(T.linha!==ultima){ultima=T.linha;letra.classList.toggle('livre',ultima<0);const a=ultima<0&&so?0:ultima;versos.forEach((v,i)=>v.classList.toggle('ativo',i===a));letra.scrollTop=so?0:letra.scrollTop;ultPt=null;if(versos[ultima]&&!so){const v=versos[ultima];letra.scrollTo({top:v.offsetTop-letra.offsetTop-Math.max(0,(letra.clientHeight-v.offsetHeight)/2),behavior:'smooth'})}}verParte()};
  aoTique=()=>{barra.atualizar();verParte()};mudou();const ob=new ResizeObserver(ajustar);ob.observe(letra);document.fonts?.ready.then(ajustar);return()=>{ob.disconnect();tela.classList.remove('limpa')}},

 // A frase que está sendo cantada e a tradução, bem grandes; a que acabou de passar fica em cima, menor. Nada para tocar além dos três botões.
 carro(){if(!T.id)return ir('');T.noCarro=true;T.cont=0;
  const letra=h('div',{className:'rolar letra so',style:'--letra:40px'}),b=h('button',{className:'grande',style:'background:#73e680',onclick:()=>T.alternar()});
  const g=(i,n,c,f)=>h('button',{className:'grande',style:'background:'+c,onclick:f,'aria-label':n},icone(i));
  tela.append(h('div',{className:'carro'},bt('✕',()=>ir('m/'+T.id),'liso fechar',{'aria-label':'Sair'}),letra,
   h('div',{className:'trio'},g('repetir','Repetir','#5cc7ff',()=>T.repetir()),b,g('depois','Avançar','#ff9e40',()=>T.avancar()))));
  let antes='';
  aoMudar=()=>{const m=T.m;if(!m)return;if(b.v!==T.tocando){b.v=T.tocando;b.replaceChildren(icone(T.tocando?'pause':'play'))}b.setAttribute('aria-label',T.tocando?'Pausar':'Tocar');
   const i=Math.max(0,T.linha),l=m.linhas[i],k=Partes.atual(),chave=T.id+'/'+i+'/'+k;if(chave===antes)return;antes=chave;
   if(!l||T.manual){letra.replaceChildren(h('div',{className:'vazio'},l?'O app ainda não sabe o tempo desta letra. Com o carro parado, passe a letra uma vez até o fim na tela da música.':'Esta música ainda está sem letra.'));return}
   const a=T.linha<0?null:Partes.antes(i,k),v=h('div',{className:'verso ativo'},h('div',{className:'corpo'},h('div',{className:'original'},frase(l.o,l.co,m.idioma)),l.t&&h('div',{className:'traducao'},frase(l.t,l.ct))));
   Partes.mostrar(v,l,k);letra.replaceChildren(...(a?[h('div',{className:'verso anterior'},h('div',{className:'corpo'},a))]:[]),v);letra.scrollTop=0;ajustarLetra(letra,0)};
  aoTique=()=>aoMudar&&aoMudar();mudou();const ob=new ResizeObserver(()=>ajustarLetra(letra,0));ob.observe(letra);
  return()=>{ob.disconnect();T.noCarro=false;T.cont=0}},

 editar(id){const nova=id==='nova',m=nova?{id:novoId(),titulo:'',artista:'',idioma:D.op.filtro||'grego',fonte:{tipo:'voz',ref:'',nome:''},linhas:[]}:musica(id);if(!m)return ir('');T.pausar();
  let fonte={...m.fonte},arquivo=null;
  const ti=h('input',{type:'text',value:m.titulo}),ar=h('input',{type:'text',value:m.artista}),
   idi=h('select',{},Object.entries(IDIOMAS).map(([k,v])=>h('option',{value:k,selected:k===m.idioma},v.nome))),
   o=h('textarea',{value:m.linhas.map(l=>l.o).join('\n'),dir:'auto',autocapitalize:'off',spellcheck:false}),t=h('textarea',{value:m.linhas.map(l=>l.t).join('\n')}),
   qual=h('b'),cont=h('p'),link=h('input',{type:'url',placeholder:'Link do YouTube',className:'cresce','aria-label':'Link do YouTube'}),
   arq=h('input',{type:'file',accept:'audio/*,.mp3,.m4a,.aac,.wav',hidden:true,onchange(){const f=arq.files[0];if(!f)return;arquivo=f;fonte={tipo:'arquivo',ref:'',nome:f.name};if(!ti.value)ti.value=f.name.replace(/\.[^.]+$/,'');ver()}});
  const ver=()=>{qual.textContent=FONTES[fonte.tipo]+(fonte.nome?': '+fonte.nome:'');const a=Texto.linhas(o.value).length,b=Texto.linhas(t.value).length;cont.className=a===b||!b?'fraco':'alerta';cont.textContent=!b?'Sem tradução: o app pode traduzir depois de salvar.':a===b?a+' frases alinhadas.':'A letra tem '+a+' linhas e a tradução tem '+b+'. Precisam ter o mesmo número.'};
  o.oninput=t.oninput=ver;ver();
  const fotos=h('div',{},bt('Ler a letra de fotos',()=>fotos.replaceChildren(leitorFotos({idioma:idi.value,botao:'Usar este texto',aoTerminar:(l,i)=>{o.value=l.map(x=>x.o).join('\n');t.value=l.every(x=>x.t)?l.map(x=>x.t).join('\n'):'';idi.value=i;ver();fotos.replaceChildren();avisar('Texto pronto. Toque em Salvar.')}})),'largo'));
  const campo=(n,e)=>h('label',{className:'campo'},h('span',{},n),e);
  tela.append(topo(nova?'Nova música':'Editar',nova?'':'m/'+id,bt('Salvar',async()=>{
    if(!ti.value.trim())return avisar('Dê um título à música.');
    if(arquivo)try{await gravar('audios',m.id,arquivo)}catch{return avisar('Não coube no aparelho. Libere espaço e tente de novo.')}
    else if(fonte.tipo!=='arquivo'&&m.fonte.tipo==='arquivo')await gravar('audios',m.id).catch(()=>{});
    const mudouAudio=arquivo||JSON.stringify(fonte)!==JSON.stringify(m.fonte);
    // Outro áudio pode ter outro andamento, mas os tempos ficam: dá para ajustar em Marcar tempo.
    m.linhas=juntarLinhas(m.linhas,Texto.linhas(o.value),Texto.linhas(t.value));
    Object.assign(m,{titulo:ti.value.trim(),artista:ar.value.trim(),idioma:idi.value,fonte});if(nova)D.musicas.push(m);await salvar();
    if(mudouAudio&&T.id===m.id)T.fechar();T.linha=-1;ir('m/'+m.id)},'forte')),
   h('div',{className:'rolar'},campo('Título',ti),campo('Artista',ar),campo('Idioma',idi),h('h2',{},'Áudio'),h('p',{},qual),
    h('div',{className:'linha'},bt('Escolher arquivo',()=>arq.click()),bt('Usar a voz do aparelho',()=>{fonte={tipo:'voz',ref:'',nome:''};arquivo=null;ver()})),arq,
    h('div',{className:'linha',style:'margin-top:8px'},link,bt('Usar link',()=>{const y=Texto.youtube(link.value);if(!y)return avisar('Não reconheci este link do YouTube.');fonte={tipo:'youtube',ref:y,nome:''};arquivo=null;link.value='';ver()})),
    h('p',{className:'fraco'},'Arquivo e voz funcionam offline. YouTube precisa de internet.'),
    fotos,campo('Letra original, uma frase por linha',o),campo('Tradução em português, na mesma ordem',t),cont,
    !nova&&bt('Apagar música',()=>apagarMusica(m,()=>ir('')),'perigo')))},

 sync(id){const m=musica(id);if(!m)return ir('');if(m.fonte.tipo==='voz'){avisar('Com a voz do aparelho não é preciso marcar tempo.');return ir('m/'+id)}
  const filaAntes=T.id===id?T.fila:[id];T.pausar();if(T.externo)T.fechar();T.carregar(id,[id]);const modo=D.op.modo;D.op.modo='normal';
  let vez=m.linhas.findIndex(l=>l.inicio==null);if(vez<0)vez=m.linhas.length;
  const lista=h('div',{className:'rolar'}),texto=h('p',{style:'font-size:22px;font-weight:700;text-align:center;margin:4px 0',dir:'auto'}),play=bt('Tocar',()=>T.alternar()),
   agora=bt('Começou agora',()=>{const t=Math.max(0,T.tempo()-.2*T.vel);m.linhas[vez].inicio=+t.toFixed(2);delete m.manual;m.linhas[vez].fim=null;vez++;salvar();ver()},'agora forte'),
   desf=bt('Desfazer',()=>{vez--;m.linhas[vez].inicio=null;salvar();T.irTempo(vez?Math.max(0,m.linhas[vez-1].inicio||0):0);ver()}),barra=barraTempo();
  const ajusta=(l,d)=>{l.inicio=+Math.max(0,l.inicio+d).toFixed(2);salvar();ver()};
  const ver=()=>{lista.replaceChildren(...m.linhas.map((l,i)=>h('div',{className:'marca'+(i===vez?' vez':'')},h('span',{dir:'auto'},l.o),
    l.inicio!=null&&[bt('−',()=>ajusta(l,-.2),'',{'aria-label':'Começar antes'}),bt(l.inicio.toFixed(1).replace('.',',')+' s',()=>{T.irLinha(i);T.tocar()}),bt('+',()=>ajusta(l,.2),'',{'aria-label':'Começar depois'})])));
   const l=m.linhas[vez];texto.textContent=l?l.o:'Todas as frases marcadas';agora.hidden=!l;desf.disabled=!vez;lista.children[Math.min(vez,m.linhas.length-1)]?.scrollIntoView({block:'center'})};
  tela.append(topo('Marcar tempo','m/'+id,bt('Recomeçar',()=>confirmar('Apagar todos os tempos marcados?','Apagar tempos',()=>{m.linhas.forEach(l=>l.inicio=null);vez=0;salvar();T.irTempo(0);ver()}),'liso')),lista,
   h('div',{className:'controles',style:'display:block'},barra.el,h('div',{className:'linha',style:'justify-content:center'},play,desf),texto,agora));
  ver();aoMudar=()=>{play.textContent=T.tocando?'Pausar':'Tocar';agora.disabled=!T.tocando};aoTique=barra.atualizar;mudou();
  return()=>{T.pausar();T.irTempo(0);T.fila=filaAntes;D.op.modo=modo}},

 cores(id){const m=musica(id);if(!m)return ir('');if(!m.linhas.length){avisar('Cole a letra primeiro.');return ir('editar/'+id)}T.pausar();
  let i=0,c=corLivre(m.linhas[0]);const area=h('div',{className:'rolar',style:'--letra:36px'}),pe=h('div',{className:'controles',style:'display:block'}),tit=h('span');
  const pinta=(mapa,n)=>{if(mapa[n]===c)delete mapa[n];else mapa[n]=c;salvar();ver()};
  const vai=d=>{i+=d;c=corLivre(m.linhas[i]);ver()};
  const ver=()=>{const l=m.linhas[i];tit.textContent='Frase '+(i+1)+' de '+m.linhas.length;
   area.replaceChildren(h('p',{className:'fraco'},'Escolha uma cor. Toque na palavra e depois na tradução dela.'),h('div',{className:'original'},frase(l.o,l.co,m.idioma,{tocar:n=>pinta(l.co,n)})),h('div',{className:'traducao',style:'margin-top:28px'},frase(l.t,l.ct,null,{tocar:n=>pinta(l.ct,n)})));
   pe.replaceChildren(h('div',{className:'paleta'},CORES.map((x,n)=>bt('',()=>{c=n;ver()},'',{style:'background-color:'+x,'aria-label':'Cor '+(n+1),'aria-pressed':String(c%CORES.length===n)}))),
    h('div',{className:'linha'},bt('Anterior',()=>vai(-1),'cresce',{disabled:!i}),bt('Nova cor',()=>{c=corLivre(l);ver()},'cresce forte'),bt('Próxima',()=>vai(1),'cresce',{disabled:i===m.linhas.length-1})))};
  tela.append(topo(tit,'m/'+id,bt('Automático',()=>{const n=colorirSozinho(m);avisar(n?'Liguei '+n+(n===1?' palavra':' palavras')+' que você já tinha ligado antes.':'Ainda não há palavras conhecidas para ligar aqui.');ver()})),area,pe);ver()},

 palavras(){const l=D.palavras.filter(p=>!D.op.filtro||p.idioma===D.op.filtro),n=l.filter(p=>p.volta<=Date.now()).length;
  tela.append(topo('Palavras',null,bt('Revisar '+n,()=>ir('revisar'),'forte',{disabled:!n})),h('div',{className:'rolar'},filtro(),h('br'),
   l.length?l.map(p=>h('div',{className:'item'},bt([h('b',{lang:IDIOMAS[p.idioma].lang},p.termo),h('small',{},p.traducao)],()=>{T.pausar();falar(p.termo,p.idioma)},'abrir',{'aria-label':'Ouvir '+p.termo+', '+p.traducao}),bt('✕',()=>confirmar('Apagar a palavra “'+p.termo+'”?','Apagar palavra',()=>{D.palavras=D.palavras.filter(x=>x!==p);salvar();desenhar()}),'liso',{'aria-label':'Apagar'}))):h('p',{className:'vazio'},'Toque numa palavra da letra para salvar aqui.')))},

 revisar(){const f=D.palavras.filter(p=>p.volta<=Date.now()&&(!D.op.filtro||p.idioma===D.op.filtro));for(let i=f.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[f[i],f[j]]=[f[j],f[i]]}
  let i=0;const area=h('div',{className:'cartao'}),pe=h('div',{className:'controles',style:'display:block'});
  const resp=(p,ok)=>{const dias=[0,1,3,7,14,30,60];p.nivel=ok?Math.min(p.nivel+1,6):0;p.volta=Date.now()+(p.nivel?dias[p.nivel]*864e5:6e5);salvar();i++;ver(false)};
  const ver=vira=>{const p=f[i];if(!p){area.replaceChildren(h('p',{className:'termo'},'Revisão concluída'));pe.replaceChildren(bt('Voltar às palavras',()=>ir('palavras'),'agora forte'));return}
   const L=IDIOMAS[p.idioma];area.replaceChildren(h('p',{className:'fraco'},(i+1)+' de '+f.length),h('p',{className:'termo',lang:L.lang,dir:'auto'},p.termo),h('p',{className:'fraco',lang:L.lang,dir:'auto'},p.frase),h('p',{},bt('Ouvir',()=>falar(p.termo,p.idioma))),...(vira?[h('p',{style:'font-size:30px;font-weight:700;color:var(--amarelo)'},p.traducao),h('p',{},p.fraseT)]:[]));
   pe.replaceChildren(vira?h('div',{className:'linha'},bt('Errei',()=>resp(p,false),'cresce',{style:'min-height:64px;background:var(--vermelho);color:#10121f'}),bt('Acertei',()=>resp(p,true),'cresce',{style:'min-height:64px;background:var(--verde);color:#10121f'})):bt('Mostrar',()=>ver(true),'agora forte'))};
  tela.append(topo('Revisão','palavras'),area,pe);ver(false)},

 ajustes(){const arq=h('input',{type:'file',accept:'.json,application/json',hidden:true,async onchange(){try{const x=validar(JSON.parse(await arq.files[0].text()));confirmar('O backup tem '+x.musicas.length+' músicas e vai substituir tudo o que está no app.','Substituir',async()=>{T.fechar();D={...x,op:D.op,dic:D.dic,ctx:D.ctx};await salvar();avisar('Backup restaurado.');ir('')})}catch{avisar('Este arquivo não é um backup válido. Nada foi alterado.')}arq.value=''}});
  const uso=h('p',{className:'fraco'});navigator.storage?.estimate?.().then(e=>uso.textContent='Espaço usado: '+(e.usage/1048576).toFixed(1).replace('.',',')+' MB');
  tela.append(topo('Ajustes',null),h('div',{className:'rolar'},
   !matchMedia('(display-mode: standalone)').matches&&!navigator.standalone&&[h('h2',{},'Instalar no iPhone'),h('p',{},'No Safari, toque em Compartilhar e depois em Adicionar à Tela de Início. Faça isso antes de adicionar músicas: o app instalado guarda os dados separado do Safari.')],
   h('h2',{},'Backup'),h('p',{},'Guarda letras, cores, tempos, playlists e palavras. Os áudios não entram.'),h('div',{className:'linha'},bt('Salvar backup',exportar,'forte'),bt('Restaurar backup',()=>arq.click())),arq,uso,
   h('h2',{},'Tradutor grátis'),campoEmail(),
   h('h2',{id:'claude'},'Tradução pelo Claude'),h('p',{},'Com a chave, tudo é automático: quando o tradutor grátis acabar, o Claude traduz a música inteira sozinho. E, ao tocar numa palavra, o Claude lê a frase inteira e dá o sentido certo ali, a forma básica e a gramática. Precisa de uma chave da API do Claude, criada por você em platform.claude.com. É paga por uso, separada da assinatura, e começa com sk-ant-. Sem ela, use “Perguntar ao Claude” ao tocar numa palavra. A chave fica só neste aparelho, e a letra vai para a Anthropic.'),h('a',{className:'botao',href:'https://platform.claude.com/settings/keys',target:'_blank',rel:'noopener'},'Criar minha chave'),
   campoChave('claude'),
   h('h2',{},'Achar o vídeo sozinho'),h('p',{},'Com um link do Apple Music, o app já procura o vídeo em bases abertas, que só têm parte das músicas. Com uma chave gratuita do YouTube, ele procura em todo o YouTube. Faça uma vez só:'),
   h('ol',{style:'padding-left:22px;margin:0'},h('li',{},h('a',{href:'https://console.cloud.google.com/apis/library/youtube.googleapis.com',target:'_blank',rel:'noopener',style:'color:var(--acao)'},'Abra esta página do Google'),', crie um projeto se ele pedir e toque em Ativar.'),h('li',{},h('a',{href:'https://console.cloud.google.com/apis/credentials',target:'_blank',rel:'noopener',style:'color:var(--acao)'},'Abra as credenciais'),', toque em Criar credenciais e em Chave de API.'),h('li',{},'Copie a chave e cole aqui. Ela fica só neste aparelho.')),h('br'),
   campoChave('yt'),
   h('h2',{},'Como adicionar uma música'),h('ol',{style:'padding-left:22px;margin:0'},['No Apple Music ou no YouTube, toque em Compartilhar e em Copiar link.','Aqui, toque em + Nova e em Colar link.','Espere: o app acha a letra, traduz e liga as cores.','Letra errada ou fora do tempo? Ajuste em Opções.'].map(x=>h('li',{style:'margin:8px 0'},x))),
   h('h2',{},'Cores já prontas'),h('p',{},'Você pode numerar as palavras ao colar: Stille{1} Nacht{2} na letra e Noite{2} silenciosa{1} na tradução. Números iguais recebem a mesma cor.')))}
};
// Chaves: guardar, conferir e apagar. Percebe quando a chave colada é do outro serviço.
const CHAVES={claude:{nome:'Chave da API do Claude',ok:v=>/^sk-ant-/.test(v),erro:'A chave do Claude começa com sk-ant-. Esta não é uma chave do Claude.',
  testar:async v=>{const r=await fetch('https://api.anthropic.com/v1/models?limit=1',{headers:{'x-api-key':v,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'}});return r.status}},
 yt:{nome:'Chave da YouTube Data API',ok:v=>v.length>20&&!/^sk-|\s|^https?:/.test(v),erro:'Isto não parece uma chave do YouTube. Copie de novo em Show key.',
  testar:async v=>{const r=await fetch('https://www.googleapis.com/youtube/v3/videos?part=id&id=M7lc1UVf-VE&key='+encodeURIComponent(v));return r.status}}};
function campoChave(k){
 const c=CHAVES[k],caixa=h('div',{className:'carta'}),guarda=v=>{D.op[k]=v;salvar();ver()};
 const confere=async()=>{const p=caixa.querySelector('[role=status]');p.textContent='Conferindo…';try{const s=await c.testar(D.op[k]);p.textContent=s===200?'✓ A chave funciona.':s===429?'A chave é válida, mas chegou ao limite de uso.':k==='yt'?'O Google recusou a chave. Se você acabou de criar, espere 5 minutos. Depois confira o endereço do site e se a YouTube Data API está marcada.':'O Claude recusou a chave. Crie outra em platform.claude.com.'}catch{p.textContent=navigator.onLine?'Não consegui conferir agora.':'Sem internet para conferir.'}};
 const tenta=v=>{v=v.trim();if(!v)return avisar('Cole a chave primeiro.');
  const outra=k==='claude'?'yt':'claude',ehOutra=k==='claude'?/^AIza/.test(v):/^sk-ant-/.test(v);
  if(ehOutra){D.op[outra]=v;salvar();desenhar();return avisar('Esta é a chave do '+(outra==='yt'?'YouTube':'Claude')+'. Guardei no lugar certo.')}
  if(!c.ok(v))return avisar(c.erro);guarda(v);confere()};
 function ver(){const v=D.op[k];
  if(v){caixa.replaceChildren(h('b',{},'Chave salva: ••••'+v.slice(-4)),h('p',{role:'status',className:'fraco'}),h('div',{className:'linha'},bt('Conferir',confere,'cresce'),bt('Apagar chave',()=>{guarda('');avisar('Chave apagada deste aparelho.')},'cresce perigo')));return}
  const i=h('input',{type:'text',placeholder:'Cole a chave aqui','aria-label':c.nome,autocomplete:'off',autocapitalize:'off',autocorrect:'off',spellcheck:false});
  caixa.replaceChildren(h('form',{onsubmit(e){e.preventDefault();tenta(i.value)}},i,h('div',{className:'linha',style:'margin-top:8px'},bt('Colar',async()=>{try{tenta(await navigator.clipboard.readText())}catch{i.focus();avisar('Segure o dedo no campo e toque em Colar.')}},'cresce forte'),h('button',{className:'cresce'},'Salvar'))))}
 ver();return caixa}
function filtro(){const f=(v,n)=>bt(n,()=>{D.op.filtro=v;salvar();desenhar()},'',{'aria-pressed':String(D.op.filtro===v)});return h('div',{className:'chips'},f('','Todos'),Object.entries(IDIOMAS).map(([k,v])=>f(k,v.nome)))}
// No carro o vídeo não aparece: a música toca em outro app e a letra acompanha aqui.
function dirigir(m){const vai=()=>{folha.close();T.pausar();if(T.tipo==='youtube')T.usar('relogio');ir('carro')};
 if(T.tipo!=='youtube'&&T.tipo!=='relogio')return vai();
 abrirFolha(h('h2',{},'Letra no carro'),h('p',{},'No carro o vídeo não aparece. Antes de sair, toque a música no Apple Music ou em outro app e, quando ouvir a primeira frase da tela, aperte Tocar aqui. A letra e a tradução passam sozinhas.'),bt('Continuar',vai,'largo forte'),bt('Cancelar',()=>folha.close(),'largo'))}
function abrirMusica(id,fila){T.fila=fila;ir('m/'+id)}
function barraTempo(){const a=h('span',{},'0:00'),b=h('span',{},'0:00');let mexe=false;
 const r=h('input',{type:'range',min:0,max:1,step:.1,value:0,'aria-label':'Posição na música',oninput(){mexe=true;a.textContent=Texto.relogio(r.value)},onchange(){mexe=false;T.irTempo(+r.value)}});
 return{el:h('div',{className:'tempo'},a,r,b),atualizar(){if(mexe)return;const d=T.duracao();if(+r.max!==d&&d)r.max=d;const t=T.tempo();r.value=t;a.textContent=Texto.relogio(t);b.textContent=Texto.relogio(d)}}}
// Mantém tempos e cores das frases que não mudaram.
function juntarLinhas(antigas,os,ts){const resto=[...antigas];return os.map((o,i)=>{const n=novaLinha(o,ts[i]||''),k=resto.findIndex(l=>l.o===n.o);if(k<0)return n;const a=resto.splice(k,1)[0];n.id=a.id;n.inicio=a.inicio;n.fim=a.fim;
 if(!Object.keys(n.co).length&&!Object.keys(n.ct).length){n.co=a.co;if(a.t===n.t)n.ct=a.ct}return n})}
function folhaPalavra(m,l,n){
 const termo=Texto.limpa(Texto.palavras(l.o)[n])||Texto.palavras(l.o)[n],info=h('div',{className:'ctx'}),t=h('input',{type:'text',value:traducaoDe(l,n),'aria-label':'Tradução',placeholder:'Tradução',style:'text-align:center;font-size:22px;font-weight:700'});
 const tem=()=>D.palavras.some(p=>p.idioma===m.idioma&&Texto.norma(p.termo)===Texto.norma(termo));T.pausar();let mexeu=false;t.oninput=()=>mexeu=true;
 const mostra=c=>{const p=c.p[n];if(!mexeu&&p.aqui)t.value=p.aqui;info.replaceChildren(...[h('p',{className:'fraco',style:'text-align:center;margin:4px 0'},'Avaliada pelo Claude nesta frase'),h('p',{},p.base&&h('b',{lang:IDIOMAS[m.idioma].lang},p.base),p.base&&p.nota?' · ':'',p.nota),
   c.t&&Texto.norma(c.t)!==Texto.norma(l.t)&&h('p',{},h('span',{className:'fraco'},'Frase: '),c.t,h('br'),bt('Usar esta tradução na música',()=>{usarTraducao(m,l,c);folha.close();desenhar()},'liso'))].filter(Boolean))};
 const avalia=async()=>{info.replaceChildren(h('p',{className:'fraco',style:'text-align:center'},'O Claude está lendo a frase…'));try{mostra(await avaliarFrase(m,l))}catch(e){info.replaceChildren(h('p',{className:'alerta'},erroClaude(e)),bt('Tentar de novo',avalia,'largo'))}};
 const pronta=avaliacao(m,l);
 if(pronta)mostra(pronta);else if(D.op.claude)avalia();
 else info.replaceChildren(bt('Perguntar ao Claude nesta frase',()=>perguntarClaude(m,l,termo),'largo'),h('p',{className:'fraco',style:'font-size:14px;text-align:center'},'Para a resposta aparecer aqui, ligue o Claude em Ajustes.'));
 const s=bt(tem()?'Já está salva':'Salvar palavra',()=>{if(!t.value.trim())return avisar('Escreva a tradução.');D.palavras.push({id:novoId(),termo,traducao:t.value.trim(),idioma:m.idioma,frase:l.o,fraseT:l.t,nivel:0,volta:Date.now()});salvar();s.textContent='Salva';s.disabled=true},'largo forte',{disabled:tem()});
 abrirFolha(h('p',{className:'termo',lang:IDIOMAS[m.idioma].lang,dir:'auto',style:'color:'+cor(l.co[n])},termo),t,info,bt('Ouvir',()=>falar(termo,m.idioma),'largo'),s,bt('Fechar',()=>folha.close(),'largo'))}
function apagarMusica(m,depois){confirmar('Apagar “'+m.titulo+'”? A letra, as cores e o áudio saem deste aparelho. As palavras que você salvou continuam.','Apagar música',async()=>{
 if(T.id===m.id)T.fechar();T.fila=T.fila.filter(x=>x!==m.id);D.musicas=D.musicas.filter(x=>x!==m);D.playlists.forEach(p=>p.ids=p.ids.filter(x=>x!==m.id));await gravar('audios',m.id).catch(()=>{});await salvar();depois();avisar('Música apagada.')})}
const textoVel=(v=T.vel)=>String(v).replace('.',',')+'x';
function folhaVelocidade(m){
 const tipo=T.tipo,preso=tipo==='relogio'||m.fonte.tipo==='tiktok'&&tipo==='youtube',yt=tipo==='youtube',lista=yt?[.25,.5,.75,1,1.25,1.5]:[.5,.6,.7,.75,.8,.9,1,1.1,1.25,1.5];
 const mostra=()=>{const b=$('#vel');if(b){b.textContent='Velocidade: '+textoVel()}};
 if(preso)return abrirFolha(h('h2',{},'Velocidade'),h('p',{},tipo==='relogio'?'O som toca em outro app. Mude a velocidade lá: aqui a letra segue o tempo normal.':'O TikTok não deixa outro app mudar a velocidade. Salve o vídeo e adicione-o de novo por Escolher o vídeo salvo: aí a velocidade funciona.'),bt('Fechar',()=>folha.close(),'largo'));
 const chips=segmentos(lista.map(v=>[v,v===1?'Normal':textoVel(v)]),T.vel,v=>{m.vel=v;T.aplicarVel();salvar();mostra()});chips.className='chips quebra';
 abrirFolha(h('h2',{},'Velocidade'),h('p',{className:'fraco'},'Vale só para “'+m.titulo+'”, e o app lembra. A letra acompanha.'),chips,
  bt('Usar em todas',()=>{D.op.vel=T.vel;for(const x of D.musicas)delete x.vel;T.aplicarVel();salvar();mostra();folha.close();avisar('Velocidade '+textoVel()+' em todas.')},'largo'),bt('Pronto',()=>folha.close(),'largo forte'))}
// Textos de exemplo e vídeos falados não têm letra para buscar.
const som1=m=>!!m.rede||m.fonte.tipo==='voz'&&!m.conf&&m.origem!=='apple';
function opcoesDeLista(m){return bt('Lista: '+(LISTAS.find(l=>l[0]===(m.lista||'soltas'))?.[1]||''),()=>moverLista(m,()=>{desenhar();avisar('Lista trocada.')}),'largo')}
function opcoes(m){const muda=(k,v)=>{D.op[k]=v;salvar();desenhar()},sn=[[true,'Sim'],[false,'Não']],vai=x=>bt(x[1],()=>{folha.close();ir(x[0]+'/'+m.id)},'largo');
 abrirFolha(m.fonte.tipo!=='voz'&&vai(['trocar','Trocar letra']),vai(['editar','Editar letra, tradução e áudio']),m.fonte.tipo!=='voz'&&vai(['sync','Marcar tempo das frases']),vai(['cores','Ligar cores']),opcoesDeLista(m),bt('Colar letra copiada',()=>{folha.close();colarNaMusica(m)},'largo'),m.link&&h('a',{className:'botao',style:'margin-top:8px',href:m.link,target:'_blank',rel:'noopener'},'Abrir no '+(REDES[m.rede]||'site')),
  m.fonte.tipo==='voz'&&[h('h2',{},'De onde vem o som'),segmentos([['','Voz do iPhone'],['relogio','Outro app']],T.externo==='relogio'?'relogio':'',v=>{folha.close();if(v)T.usar(v);else T.fechar();desenhar()}),h('p',{className:'fraco',style:'font-size:14px'},'“Outro app”: a música toca no YouTube ou no Apple Music, e a letra acompanha aqui.')],
  ehVideo(m)&&[h('h2',{},'Quem passa a letra'),segmentos([['auto','Sozinha'],['eu','Eu passo']],T.manual?'eu':'auto',v=>{folha.close();if(v==='auto'&&!m.linhas.some(l=>l.inicio!=null))return avisar('Passe a letra uma vez até o fim, e o app aprende o tempo.');m.manual=v==='eu';T.grav=[];salvar();desenhar()}),h('h2',{},'De onde vem o som'),segmentos([['','Vídeo'],['relogio','Outro app'],['voz','Voz do iPhone']],T.externo||'',v=>{folha.close();if(v)T.usar(v);else T.fechar();desenhar()}),h('p',{className:'fraco',style:'font-size:14px'},'“Outro app” funciona sem internet: a música baixada toca no YouTube ou no Apple Music, e a letra acompanha aqui.')],
  m.fonte.tipo!=='voz'&&m.linhas.some(l=>l.inicio!=null)&&[h('h2',{},'A letra está fora do tempo?'),h('div',{className:'linha'},bt('Aparece tarde',()=>desloca(m,-.5),'cresce'),bt('Aparece cedo',()=>desloca(m,.5),'cresce'))],
  h('h2',{},'Tamanho da letra'),segmentos([[0,'Auto'],[26,'P'],[34,'M'],[46,'G'],[62,'GG'],[84,'Máx.']],D.op.letra,v=>{if(!v)D.op.so=true;muda('letra',v)}),
  h('h2',{},'Só a frase atual'),segmentos(sn,D.op.so,v=>muda('so',v)),h('h2',{},'Dividir frases longas'),segmentos(sn,D.op.partes!==false,v=>muda('partes',v)),h('h2',{},'Mostrar tradução'),segmentos(sn,D.op.traducao,v=>muda('traducao',v)),
  h('h2',{},'Lacunas para completar de memória'),segmentos([[0,'Não'],[25,'Poucas'],[50,'Metade'],[80,'Quase tudo']],D.op.lacunas,v=>muda('lacunas',v)),
  bt('Velocidade: '+textoVel(),()=>folhaVelocidade(m),'largo'),
  h('h2',{},'Repetições no treino'),segmentos([2,3,5,8].map(x=>[x,x+'x']),D.op.reps,v=>{D.op.reps=v;salvar()}),
  h('h2',{},'Pausa para eu cantar depois da frase'),segmentos(sn,D.op.cantar,v=>{D.op.cantar=v;salvar()}),bt('Pronto',()=>folha.close(),'largo forte'),D.op.claude&&bt('Avaliar a música toda com o Claude',()=>{folha.close();avaliarTudo(m)},'largo'),bt('Apagar música',()=>apagarMusica(m,()=>ir('')),'largo perigo'))}
function desloca(m,d){for(const l of m.linhas){if(l.inicio!=null)l.inicio=+Math.max(0,l.inicio+d).toFixed(2);if(l.fim!=null)l.fim=+Math.max(0,l.fim+d).toFixed(2)}m.desl=+((m.desl||0)+d).toFixed(1);salvar();avisar('Letra '+(d<0?'adiantada':'atrasada')+' em meio segundo.')}
async function exportar(){const f=new File([JSON.stringify({app:'cantolingua',musicas:D.musicas,playlists:D.playlists,palavras:D.palavras})],'cantolingua-backup.json',{type:'application/json'});
 if(navigator.canShare?.({files:[f]})&&/iP(hone|ad)/.test(navigator.userAgent)){try{await navigator.share({files:[f]})}catch(e){if(e.name!=='AbortError')avisar('Não consegui salvar o backup.')}return}
 const u=URL.createObjectURL(f);h('a',{href:u,download:f.name}).click();setTimeout(()=>URL.revokeObjectURL(u),1e4)}
function validar(x){if(x.app!=='cantolingua')throw 0;const s=v=>String(v??''),cs=o=>Object.fromEntries(Object.entries(o||{}).filter(([k,v])=>/^\d+$/.test(k)&&Number.isInteger(v)&&v>=0)),idi=i=>{if(!Object.hasOwn(IDIOMAS,i))throw 0;return i};
 const musicas=x.musicas.map(m=>({id:s(m.id),titulo:s(m.titulo),artista:s(m.artista),dur:+m.dur||0,...(m.origem==='apple'?{origem:'apple'}:{}),...(typeof m.manual==='boolean'?{manual:m.manual}:{}),...(REDES[m.rede]?{rede:s(m.rede)}:{}),...(/^https?:/.test(m.link||'')?{link:s(m.link)}:{}),...(m.lista?{lista:s(m.lista)}:{}),...(m.listaMao===true?{listaMao:true}:{}),...(m.conf===2?{conf:2}:{}),...(m.video?{video:s(m.video)}:{}),...(m.vel>=.25&&m.vel<=2?{vel:+m.vel}:{}),...(m.genero?{genero:s(m.genero)}:{}),idioma:idi(m.idioma),fonte:{tipo:Object.hasOwn(FONTES,m.fonte.tipo)?m.fonte.tipo:'voz',ref:s(m.fonte.ref),nome:s(m.fonte.nome)},linhas:m.linhas.map(l=>({id:s(l.id),o:s(l.o),t:s(l.t),inicio:Number.isFinite(l.inicio)?l.inicio:null,fim:Number.isFinite(l.fim)?l.fim:null,co:cs(l.co),ct:cs(l.ct)}))})),ids=new Set(musicas.map(m=>m.id));
 return{musicas,playlists:x.playlists.map(p=>({id:s(p.id),nome:s(p.nome),ids:p.ids.filter(i=>ids.has(i))})),palavras:x.palavras.map(p=>({id:s(p.id),termo:s(p.termo),traducao:s(p.traducao),idioma:idi(p.idioma),frase:s(p.frase),fraseT:s(p.fraseT),nivel:Math.min(6,Math.max(0,p.nivel|0)),volta:+p.volta||0}))}}

let sair=null;
function desenhar(){
 if(sair){const s=sair;sair=null;s()}aoMudar=aoTique=null;
 const[nome,id]=location.hash.replace(/^#\/?/,'').split('/'),f=Object.hasOwn(TELAS,nome)?TELAS[nome]:TELAS[''];
 if(!['m','carro','sync'].includes(nome)&&T.tocando)T.pausar();
 tela.replaceChildren();
 const abas=[['','Músicas'],['playlists','Playlists'],['palavras','Palavras'],['ajustes','Ajustes']],raiz=abas.some(a=>a[0]===nome);
 $('#abas').hidden=!raiz;$('#abas').replaceChildren(...abas.map(([a,n])=>h('a',{href:'#/'+a,'aria-current':a===nome?'page':null},n)));
 $('#video').hidden=!((nome==='m'||nome==='sync')&&ehVideo(musica(id))&&(navigator.onLine||T.yt)&&!(nome==='m'&&T.id===id&&T.externo));document.body.classList.toggle('comvideo',!$('#video').hidden);
 sair=f(id)||null}
for(const x of['online','offline'])window.addEventListener(x,()=>{const[n,id]=location.hash.replace(/^#\/?/,'').split('/');if(n==='m'&&ehVideo(musica(id))&&!T.tocando&&!T.externo&&!folha.open){if(x==='online')T.fechar();desenhar()}});
window.addEventListener('hashchange',()=>{if(folha.open)folha.close();desenhar()});

document.addEventListener('DOMContentLoaded',async()=>{
 try{await abrirBanco();const g=await ler('dados','tudo');if(g)D=g;else D.musicas=exemplos();if(g&&!D.op.tela){delete D.op.letra;delete D.op.so}D.op={...PADRAO,...D.op};if(D.op.claude&&!CHAVES.claude.ok(D.op.claude)){if(/^AIza/.test(D.op.claude)&&!D.op.yt)D.op.yt=D.op.claude;D.op.claude=''}await salvar()}
 catch{D.musicas=exemplos();D.op={...PADRAO};avisar('Este navegador não deixou guardar dados. Saia da navegação privada.')}
 desenhar();setTimeout(organizar,1500);if(D.fila?.lendo)D.fila=null;setTimeout(Fila.retomar,2500);setTimeout(Lote.retomar,3000);navigator.storage?.persist?.().catch(()=>{});
 if('serviceWorker'in navigator&&location.protocol!=='file:'){
  // O app vizinho (ouvir-resumos) isola as páginas desta origem, o que bloqueia o YouTube.
  // Quando o sw.js daqui assume, recarrega uma vez para sair desse isolamento.
  if(self.crossOriginIsolated)navigator.serviceWorker.addEventListener('controllerchange',()=>location.reload(),{once:true});
  navigator.serviceWorker.register('sw.js').catch(()=>{});
 }
});
