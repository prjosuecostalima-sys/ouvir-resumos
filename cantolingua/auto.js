'use strict';
/* Letra (LRCLIB), tradução (MyMemory) e cores automáticas. */
const COD={grego:'el',hebraico:'he',latim:'la',alemao:'de',frances:'fr',espanhol:'es',ingles:'en'};
// Palavras muito comuns: o tradutor erra quando elas vêm sozinhas.
const BASE={
 alemao:'der:o,a,do,da,que|die:a,o,as,os,que|das:o,a,isso,que|den:o,a,os|dem:o,ao,à|des:do,da|ein:um,uma|eine:uma,um|einen:um,uma|und:e|ist:é,está|sind:são,estão|bin:sou,estou|bist:é,és,está|war:era,foi,estava|ich:eu|du:você,tu|er:ele|sie:ela,eles|es:ele,isso|wir:nós|ihr:vocês,vós|mich:me,mim|mir:me,mim|dich:te,você,ti|dir:te,você,ti|uns:nos,nós|mein:meu,minha|meine:minha,meu|dein:teu,seu,tua,sua|deine:tua,sua,teu,seu|sein:seu,sua,ser|nicht:não|kein:nenhum,não|in:em,no,na|im:no,na,em|mit:com|von:de,do,da|zu:para,a|auf:em,sobre,no,na|für:para,por|aus:de,do,da|so:tão,assim|wie:como|wenn:se,quando|dass:que|nur:só,apenas|alles:tudo|hat:tem|habe:tenho|o:ó,oh',
 frances:"le:o,a|la:a,o|les:os,as|l':o,a|un:um,uma|une:uma,um|des:uns,umas,dos,das|du:do,da|de:de,do,da|d':de|et:e|est:é,está|c'est:é|je:eu|j'ai:tenho|tu:você,tu|il:ele|elle:ela|nous:nós,nos|vous:vocês,você,vós|ils:eles|me:me|te:te|moi:mim,eu|toi:você,ti|mon:meu,minha|ma:minha,meu|mes:meus,minhas|ton:teu,seu|ta:tua,sua|son:seu,sua|sa:sua,seu|ne:não|pas:não|dans:em,no,na|en:em|avec:com|pour:para,por|sur:sobre,em,no,na|que:que|qui:que,quem|si:se|comme:como|tout:tudo,todo|plus:mais|au:ao,no|à:a,à,em|mais:mas",
 espanhol:'el:o,a|la:a,o|los:os,as|las:as,os|un:um|una:uma|y:e|es:é|está:está|yo:eu|tú:você,tu|él:ele|ella:ela|me:me|te:te|se:se|mi:meu,minha|mis:meus,minhas|tu:teu,seu,tua,sua|su:seu,sua|no:não|en:em,no,na|con:com|de:de,do,da|del:do,da|al:ao|por:por,pelo,pela|para:para|que:que|si:se|sí:sim|como:como|cuando:quando|más:mais|muy:muito|todo:tudo,todo|hay:há',
 ingles:"the:o,a,os,as|a:um,uma|an:um,uma|and:e|is:é,está|are:é,são,está|am:sou,estou|was:era,foi,estava|i:eu|you:você,te,vocês|he:ele|she:ela|it:isso,ele,ela|we:nós|they:eles|me:me,mim|him:ele,o|her:ela,dela,sua|us:nos,nós|my:meu,minha,meus,minhas|your:seu,sua,teu,tua|his:seu,sua,dele|our:nosso,nossa|not:não|no:não,nenhum|don't:não|in:em,no,na|on:em,no,na,sobre|with:com|of:de,do,da|to:para,a|for:para,por|from:de,do,da|that:que,aquele|this:este,esta,isto|if:se|so:tão,assim|how:como,quão|when:quando|all:tudo,todos,todo|but:mas|i'm:sou,estou,eu|at:em,no,na|by:por,pelo",
 latim:'et:e|in:em,no,na|est:é|sunt:são|non:não|ad:a,ao,para|cum:com|de:de,do|ex:de|qui:que|quae:que|quod:que|nos:nós,nos|nobis:nos,nós|me:me,mim|te:te,ti,vós|tu:tu,vós|tibi:te,ti,vos|mihi:me,mim|tua:tua,vossa|tuum:teu,vosso|meus:meu|mea:minha|noster:nosso|nostra:nossa,nosso|omnes:todos|per:por,pelo,pela|pro:por|deus:deus|dominus:senhor|domine:senhor|gloria:glória|pax:paz',
 grego:'ο:o,a|η:a,o|το:o,a|τον:o,a|την:a,o|τη:a,o|του:do,da,de,seu|της:da,do,de|των:dos,das|οι:os,as|τα:os,as|ενα:um,uma|μια:uma,um|και:e|κι:e|ειναι:é,são,está|ειμαι:sou,estou|εισαι:é,és|μου:meu,minha,me|σου:teu,seu,tua,te|με:com,me|σε:em,te,você|στο:no,na,ao|στη:na,no|στην:na,no|στον:no,ao|δεν:não|μη:não|να:que|θα:vai|για:para,por|απο:de,do,da|που:que,onde|πως:como,que|αν:se|εγω:eu|εσυ:você,tu|ολα:tudo|σαν:como',
 hebraico:'אני:eu|אתה:você,tu|את:você|הוא:ele|היא:ela|אנחנו:nós|לא:não|כן:sim|של:de,do,da|על:sobre,em|עם:com|כל:todo,todos,tudo|כי:porque,pois|אם:se|גם:também|לי:me,mim|לך:te,ti,você|לנו:nos,nós|זה:isto,este,isso|אין:não|יש:há|מה:o,que|מי:quem|אל:a,para,não|אלהים:deus|יהוה:senhor'};
const mapaBase={};
function base(idioma){return mapaBase[idioma]??=Object.fromEntries((BASE[idioma]||'').split('|').map(x=>{const k=x.indexOf(':');return['_'+Texto.norma(x.slice(0,k)),x.slice(k+1).split(',')]}))}

/* ----- idioma da letra ----- */
function acharIdioma(texto){
 if(/\p{Script=Hebrew}/u.test(texto))return'hebraico';if(/\p{Script=Greek}/u.test(texto))return'grego';
 const p=texto.toLowerCase().split(/[^\p{L}']+/u),marcas={
  alemao:'der die das und ist ich nicht ein mit wir auf dich mich du für den zu',frances:"le les des et est je pas une dans que vous nous qui pour sur du au",
  espanhol:'el los las y es yo que una con por mi tu del como en pero',ingles:'the and you is my to of it that in me with your for this are',latim:'et in est non cum qui deus domine nobis te ad sunt dominus gloria tibi nos'};
 let melhor=null,max=0;for(const[k,v]of Object.entries(marcas)){const s=new Set(v.split(' ')),n=p.filter(x=>s.has(x)).length;if(n>max){max=n;melhor=k}}
 if(/[ßäö]/i.test(texto)&&melhor!=='frances')melhor='alemao';else if(/[ñ¿¡]/i.test(texto))melhor='espanhol';
 return melhor}

/* ----- letra ----- */
const LIXO=/\b(official|oficial|video|vídeo|clipe?|audio|áudio|lyrics?|letra|legendado|tradu[cç][aã]o|live|ao vivo|hd|hq|4k|remaster(ed)?|karaoke|visuali[sz]er|paroles|liedtext|mit text|con letra|subtitulad[oa]|music)\b/i;
function limparTitulo(s){
 s=s.replace(/[([【{][^)\]】}]*[)\]】}]/g,x=>LIXO.test(x)?' ':x).replace(/\s*[|•].*$/,'').replace(/\b(ft|feat)\.?\s.*$/i,'');
 return s.replace(new RegExp(LIXO.source,'gi'),' ').replace(/["“”„]/g,'').replace(/\s*[-–—:]\s*$/,'').replace(/[([{]\s*[)\]}]/g,' ').replace(/\s+/g,' ').trim()}
async function pegar(url){const c=new AbortController(),t=setTimeout(()=>c.abort(),20000);try{const r=await fetch(url,{signal:c.signal,referrerPolicy:'no-referrer'});if(!r.ok)throw Object.assign(Error('http'),{status:r.status});return await r.json()}finally{clearTimeout(t)}}
// Quanto do nome (0 a 1) aparece no título procurado.
function contem(nome,texto){const f=x=>Texto.palavras((x||'').replace(/[^\p{L}\p{M}\p{N}]+/gu,' ')).map(Texto.norma).filter(Boolean),a=f(limparTitulo(nome||'')),b=new Set(f(texto));return a.length?a.filter(x=>b.has(x)).length/a.length:0}
// Certa o bastante para usar sem perguntar?
const serve=(r,texto,dur)=>{const t=contem(r.trackName,texto),perto=dur&&Math.abs((r.duration||0)-dur)<=8;return t>=.6||(t>=.3&&perto)};
// Título do vídeo quando o próprio player não informa.
async function nomeDoVideo(ref){try{const r=await pegar('https://noembed.com/embed?url='+encodeURIComponent('https://www.youtube.com/watch?v='+ref));return r.title?{title:r.title,author:r.author_name||''}:null}catch{return null}}
const erroVideo=c=>c===101||c===150?'O dono deste vídeo não permite tocar fora do YouTube. Tente outra versão.':'O YouTube não abriu este vídeo. Tente de novo ou use outra versão.';
async function buscarLetras(texto,dur){
 const q=limparTitulo(texto)||texto,partes=q.split(/\s+[-–—]\s+/),tentativas=[q.replace(/\s+[-–—]\s+/g,' '),...(partes.length>1?[partes.slice(1).join(' '),partes[0]]:[]),...(/,/.test(q)?[partes.at(-1).split(',')[0]]:[])];
 let achadas=[];for(const x of tentativas){const r=await pegar('https://lrclib.net/api/search?q='+encodeURIComponent(x));achadas.push(...(Array.isArray(r)?r:[]).filter(y=>!y.instrumental&&(y.syncedLyrics||y.plainLyrics)));if(achadas.some(y=>serve(y,texto,dur)))break}
 const nota=r=>(r.syncedLyrics?0:40)+(dur?Math.min(60,Math.abs((r.duration||0)-dur)):0)+(1-contem(r.trackName,q))*50+(1-contem(r.artistName,texto))*20,vistos=new Set();
 return achadas.sort((a,b)=>nota(a)-nota(b)).filter(r=>{const k=r.trackName+r.artistName+Math.round(r.duration);return!vistos.has(k)&&vistos.add(k)}).slice(0,8)}
function linhasDaLetra(r){
 const nova=(o,inicio=null)=>({id:novoId(),o,t:'',inicio,fim:null,co:{},ct:{}});
 if(!r.syncedLyrics)return Texto.linhas(r.plainLyrics||'').map(x=>nova(x));
 const l=[];for(const x of r.syncedLyrics.split('\n')){const m=[...x.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)],o=x.replace(/\[[^\]]*\]/g,'').replace(/<[\d:.]+>/g,'').trim();for(const k of m)l.push({o,s:+k[1]*60+ +k[2]})}
 l.sort((a,b)=>a.s-b.s);const s=[];for(const x of l){if(x.o)s.push(nova(x.o,x.s));else if(s.length&&s.at(-1).fim==null)s.at(-1).fim=x.s} // linha vazia = pausa instrumental
 return s}

/* ----- tradução ----- */
class Limite extends Error{}
async function traduzirTexto(q,idioma){
 let r;try{r=await pegar('https://api.mymemory.translated.net/get?q='+encodeURIComponent(q)+'&langpair='+COD[idioma]+'|pt-BR')}catch(e){if(e.status===429)throw new Limite();throw e}
 const t=r?.responseData?.translatedText||'';if(+r?.responseStatus===429||/MYMEMORY WARNING/i.test(t))throw new Limite();
 if(+r?.responseStatus!==200)throw Error('trad');
 const d=document.createElement('textarea'),limpa=x=>{d.innerHTML=String(x||'');return d.value.replace(/\s+/g,' ').trim()};
 return{t:limpa(t),outras:(Array.isArray(r.matches)?r.matches:[]).map(x=>limpa(x.translation)).filter(Boolean).slice(0,6)}}
async function emGrupos(lista,f){let i=0;await Promise.all([0,1,2].map(async()=>{while(i<lista.length)await f(lista[i++])}))}
const traduzindo=new Map();
async function traduzirMusica(m){
 if(traduzindo.has(m.id))return;const est={texto:'Traduzindo…'};traduzindo.set(m.id,est);
 const aqui=()=>location.hash==='#/m/'+m.id,redesenha=()=>{if(aqui()&&!folha.open)desenhar()},conta=(x,n,t)=>{est.texto=x+' '+n+' de '+t;const e=$('#traduz');if(e&&aqui())e.textContent=est.texto};
 D.dic??={};let falhas=0,limite=false;
 try{
  const faltam=[...new Set(m.linhas.filter(l=>!l.t).map(l=>l.o))];let n=0;
  try{await emGrupos(faltam,async o=>{if(limite)return;try{const r=await traduzirTexto(o,m.idioma);m.linhas.forEach(l=>{if(l.o===o&&!l.t)l.t=r.t});conta('Traduzindo frase',++n,faltam.length)}catch(e){if(e instanceof Limite)limite=true;else falhas++}})}finally{await salvar()}
  colorirMusica(m);redesenha();
  if(!limite){
   const chave=p=>m.idioma+'_'+Texto.norma(p),b=base(m.idioma),pal=[...new Map(m.linhas.filter(l=>l.t).flatMap(l=>Texto.palavras(l.o).filter((_,i)=>l.co[i]==null)).map(p=>[Texto.norma(p),Texto.limpa(p)])).entries()].filter(([k,p])=>k&&!b['_'+k]&&!D.dic[chave(p)]);n=0;
   await emGrupos(pal,async([,p])=>{if(limite)return;try{const r=await traduzirTexto(p.toLowerCase(),m.idioma);D.dic[chave(p)]=[...new Set([r.t,...r.outras].filter(x=>x.length<40).map(x=>x.toLowerCase()))];conta('Ligando cores: palavra',++n,pal.length)}catch(e){if(e instanceof Limite)limite=true}});
   colorirMusica(m)}
 }finally{traduzindo.delete(m.id);await salvar();redesenha();
  if(limite)avisar('O tradutor gratuito chegou ao limite de hoje. O que já foi feito está salvo; amanhã toque em Completar tradução.');
  else if(falhas)avisar(navigator.onLine?'Algumas frases não foram traduzidas. Toque em Completar tradução.':'Sem internet. Toque em Completar tradução quando voltar.')}}

/* ----- cores ----- */
const VAZIAS=new Set('o a os as um uma de do da dos das e em no na que se por para com ao'.split(' '));
function parecida(a,b){if(a===b)return 3;if(a.length<4||b.length<4)return 0;let n=0;while(n<a.length&&a[n]===b[n])n++;return n>=4&&n/Math.max(a.length,b.length)>=.6?2:0}
// Só pinta o que reconhece. Palavra sem par certo fica branca, para não ensinar errado.
function colorirMusica(m){
 const b=base(m.idioma),irma=['espanhol','frances','latim','ingles'].includes(m.idioma);
 for(const l of m.linhas){if(!l.t)continue;const o=Texto.palavras(l.o).map(Texto.norma),t=Texto.palavras(l.t).map(Texto.norma),pares=[];
  o.forEach((p,i)=>{if(!p||l.co[i]!=null)return;const cand=new Set((b['_'+p]||[]).map(Texto.norma));
   for(const frase of(D.dic?.[m.idioma+'_'+p]||[])){const x=Texto.palavras(frase).map(Texto.norma).filter(Boolean);if(x.length===1)cand.add(x[0]);else x.filter(y=>!VAZIAS.has(y)).forEach(y=>cand.add(y))}
   if(irma&&p.length>=4)cand.add(p);
   t.forEach((q,j)=>{if(!q||l.ct[j]!=null)return;let s=0;for(const c of cand)s=Math.max(s,parecida(c,q));if(s)pares.push([s-Math.abs(i/o.length-j/t.length),i,j])})});
  pares.sort((x,y)=>y[0]-x[0]);const ui=new Set(),uj=new Set();
  for(const[,i,j]of pares){if(ui.has(i)||uj.has(j))continue;ui.add(i);uj.add(j);const c=corLivre(l);l.co[i]=c;l.ct[j]=c}}}

/* ----- tela Nova ----- */
TELAS.nova=function(){
 T.fechar();let fonte={tipo:'voz',ref:'',nome:''},arquivo=null,dur=0,yt=null,vivo=true,vez=0;
 const campo=h('input',{type:'text',className:'cresce',placeholder:'Link do YouTube ou nome da música','aria-label':'Link do YouTube ou nome da música',autocapitalize:'off',autocorrect:'off',spellcheck:false,onpaste(){setTimeout(()=>{if(Texto.youtube(campo.value))enviar()})}}),
  estado=h('p',{role:'status'}),lista=h('div'),
  arq=h('input',{type:'file',accept:'audio/*,.mp3,.m4a,.aac,.wav',hidden:true,onchange(){if(arq.files[0])usarArquivo(arq.files[0])}});
 const criar=(linhas,titulo,artista,idioma)=>({id:novoId(),titulo:titulo||'Sem título',artista:artista||'',idioma:idioma||D.op.filtro||'ingles',fonte,linhas});
 async function guardar(m,destino){if(arquivo)try{await gravar('audios',m.id,arquivo)}catch{return avisar('Não coube no aparelho. Libere espaço e tente de novo.')}D.musicas.push(m);await salvar();T.fila=[m.id];ir(destino+'/'+m.id)}
 async function escolher(r){const l=linhasDaLetra(r),m=criar(l,r.trackName,r.artistName,acharIdioma(l.map(x=>x.o).join('\n')));m.dur=dur||r.duration||0;await guardar(m,'m');traduzirMusica(m)}
 const mao=titulo=>bt('Colar a letra eu mesmo',()=>guardar(criar([],titulo,''),'editar'),'largo');
 async function buscar(texto,sozinho){const eu=++vez;lista.replaceChildren();estado.textContent='Procurando a letra…';
  try{const r=await buscarLetras(texto,dur);if(!vivo||eu!==vez)return;
   if(sozinho&&r.length&&serve(r[0],texto,dur)){estado.textContent='Montando a música…';await escolher(r[0]);avisar('Pronto: '+r[0].trackName+', '+r[0].artistName+'. Se a letra não for esta, toque em Opções e Trocar letra.');return}
   estado.textContent=r.length?'Toque na versão certa:':'Não achei a letra de “'+limparTitulo(texto)+'”. Corrija o nome acima (artista e música) e busque de novo.';
   if(!r.length)campo.value=limparTitulo(texto);
   lista.replaceChildren(...r.map((x,i)=>{const perto=dur&&x.syncedLyrics&&Math.abs(x.duration-dur)<=3;return cartaoM({titulo:x.trackName,artista:x.artistName,fonte:{}},()=>escolher(x),h('small',{style:'padding:0 14px;text-align:right'},[Texto.relogio(x.duration),h('br'),!x.syncedLyrics?'sem tempo':perto?'✓ combina':'com tempo']))}),mao(limparTitulo(texto)))
  }catch{if(!vivo||eu!==vez)return;estado.textContent=navigator.onLine?'O serviço de letras não respondeu. Tente de novo.':'Para adicionar uma música é preciso internet. Depois ela fica no aparelho.';lista.replaceChildren(bt('Tentar de novo',()=>buscar(texto,sozinho),'largo'),mao(limparTitulo(texto)))}}
 async function usarLink(ref){const eu=++vez;fonte={tipo:'youtube',ref,nome:''};arquivo=null;dur=0;lista.replaceChildren();estado.textContent='Abrindo o vídeo…';
  const semNome=x=>{if(vivo&&eu===vez){estado.textContent=x;campo.value='';campo.placeholder='Nome da música e do artista';campo.focus()}};
  try{await carregarApi()}catch{return semNome('O YouTube não abriu. Confira a internet.')}if(!vivo||eu!==vez)return;
  if(yt)try{yt.destroy()}catch{}const alvo=h('div');$('#video').replaceChildren(alvo);$('#video').hidden=false;
  let foi=false;const segue=async v=>{if(foi)return;foi=true;clearTimeout(t);if(!v?.title)v=await nomeDoVideo(ref);if(!vivo||eu!==vez)return;
    if(!v?.title)return semNome('Não consegui ler o nome do vídeo. Escreva a música e o artista e toque em Buscar.');
    const canal=(v.author||'').replace(/\s*-\s*Topic$|VEVO$/i,'').trim();buscar(/\s[-–—]\s/.test(v.title)||!/ - Topic$|VEVO$/i.test(v.author||'')?v.title:canal+' - '+v.title,true)};
  const t=setTimeout(segue,9000);
  yt=new YT.Player(alvo,{videoId:ref,playerVars:{playsinline:1,rel:0,origin:location.origin},events:{
   onReady(e){if(!vivo||eu!==vez)return;dur=e.target.getDuration()||0;segue(e.target.getVideoData?.()||{})},
   onError(e){clearTimeout(t);foi=true;semNome(erroVideo(e.data)+' Cole outro link.');vez++;lista.replaceChildren()}}})}
 function usarArquivo(f){const eu=++vez;arquivo=f;fonte={tipo:'arquivo',ref:'',nome:f.name};$('#video').hidden=true;$('#video').replaceChildren();yt=null;const nome=f.name.replace(/\.[^.]+$/,'').replace(/^\d+[\s._-]+/,'').replace(/_/g,' ');campo.value=nome;
  const u=URL.createObjectURL(f),a=new Audio();let foi=false;const vai=()=>{if(foi)return;foi=true;dur=isFinite(a.duration)?a.duration:0;URL.revokeObjectURL(u);if(vivo&&eu===vez)buscar(nome,true)};a.onloadedmetadata=a.onerror=vai;setTimeout(vai,3000);a.preload='metadata';a.src=u}
 function enviar(){const v=campo.value.trim();if(!v)return campo.focus();const y=Texto.youtube(v);if(y)usarLink(y);else if(/^https?:/i.test(v))avisar('Só links do YouTube funcionam aqui.');else buscar(v)}
 const colar=async()=>{try{const v=(await navigator.clipboard.readText()).trim();if(!v)throw 0;campo.value=v.slice(0,300);enviar()}catch{campo.focus();avisar('Segure o dedo no campo e toque em Colar.')}};
 tela.append(topo('Nova música',''),h('div',{className:'rolar'},
  bt('Colar link do YouTube',colar,'agora forte'),bt('Escolher arquivo de áudio',()=>arq.click(),'agora'),arq,
  h('form',{className:'linha',style:'margin-top:16px',onsubmit(e){e.preventDefault();campo.blur();enviar()}},campo,h('button',{className:'forte'},'Buscar')),
  estado,lista,h('p',{className:'fraco'},'O app busca a letra, traduz e liga as cores. Para isso, o nome da música vai para o LRCLIB e a letra vai para o tradutor MyMemory. Às vezes o link vai para o Noembed, que informa o título.')));
 return()=>{vivo=false;if(yt)try{yt.destroy()}catch{}$('#video').replaceChildren()}};

/* ----- trocar a letra de uma música pronta ----- */
TELAS.trocar=function(id){
 const m=musica(id);if(!m)return ir('');T.pausar();let vivo=true;
 const campo=h('input',{type:'text',className:'cresce',value:[m.artista,m.titulo].filter(Boolean).join(' '),'aria-label':'Artista e música'}),estado=h('p',{role:'status'}),lista=h('div');
 const usar=async r=>{m.linhas=linhasDaLetra(r);m.titulo=r.trackName;m.artista=r.artistName;m.idioma=acharIdioma(m.linhas.map(x=>x.o).join('\n'))||m.idioma;T.linha=-1;await salvar();ir('m/'+id);traduzirMusica(m)};
 const busca=async()=>{lista.replaceChildren();estado.textContent='Procurando…';try{const r=await buscarLetras(campo.value,m.dur);if(!vivo)return;estado.textContent=r.length?'Toque na letra certa:':'Não achei. Mude o nome e busque de novo.';
  lista.replaceChildren(...r.map(x=>h('div',{className:'item'},bt([h('b',{},x.trackName),h('small',{},x.artistName+' · '+Texto.relogio(x.duration)+(x.syncedLyrics?'':' · sem tempo')),h('br'),h('small',{},(linhasDaLetra(x)[0]?.o||'')+'…')],()=>usar(x),'abrir'))))}catch{if(vivo)estado.textContent='O serviço de letras não respondeu. Tente de novo.'}};
 tela.append(topo('Trocar letra','m/'+id),h('div',{className:'rolar'},h('form',{className:'linha',onsubmit(e){e.preventDefault();campo.blur();busca()}},campo,h('button',{className:'forte'},'Buscar')),estado,lista));busca();
 return()=>{vivo=false}};
