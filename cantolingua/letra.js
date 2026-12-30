'use strict';
/* Lê um texto com título, letra e tradução em blocos separados, e junta verso com verso. */
const Bilingue=(()=>{
 const NOMES={alemao:'alem[aã]o|deutsch|german|liedtext',frances:'franc[eê]s|fran[cç]ais|french|paroles',espanhol:'espanhol|espa[nñ]ol|spanish',ingles:'ingl[eê]s|english|lyrics',latim:'latim|latin',grego:'grego|greek|ελληνικ\\S*',hebraico:'hebraico|hebrew|עברית',pt:'portugu[eê]s|portuguese|tradu[cç][aã]o|translation|pt[- ]?br',orig:'letra|original|letra original'};
 const semEnfeite=l=>l.replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}\uFE0F\u200D#*_=>]/gu,'').trim();
 function cabeca(l){const x=semEnfeite(l);if(!x||x.length>60||Texto.palavras(x).length>8)return null;for(const k of['pt','alemao','frances','espanhol','ingles','latim','grego','hebraico','orig'])if(new RegExp('^\\(?(?:'+NOMES[k]+')(?![\\p{L}])\\)?(?:\\s*(?:$|[:—–(|/-]).*)?$','iu').test(x))return k;return null}
 const frasesDe=l=>l.split(/(?<=[.!?…]["”»)]?)\s+/).filter(Boolean);
 // Frase longa da tradução: divide nas vírgulas, sem deixar pedaço de menos de 3 palavras.
 function curtas(f){if(Texto.palavras(f).length<=14)return[f];const r=[];for(const p of f.split(/(?<=[,;:])\s+/)){if(r.length&&(Texto.palavras(r.at(-1)).length<3||Texto.palavras(p).length<3))r[r.length-1]+=' '+p;else r.push(p)}return r}
 const LIGA={alemao:'der die das den dem des ein eine einen einem einer mein meine dein deine sein seine ihr im am zum zur vom beim ins ans von zu in an auf aus mit bei für ohne durch gegen um nach vor über unter zwischen hinter neben als so sehr kein keine jeder jede jedes dieser diese dieses und oder',frances:"le la les l' un une des du de d' au aux à en dans sur sous par pour avec sans et ou mon ma mes ton ta tes son sa ses notre votre leur ce cette ces ne très si",espanhol:'el la los las un una unos unas de del al a en con por para sin sobre y o mi mis tu tus su sus este esta muy no',ingles:'the a an of to in on at with for from by and or my your his her our their this that very not no'};
 const junta=a=>a.map(Texto.norma).join(' ');
 // Divide o verso corrido em n partes, uma para cada frase da tradução.
 function repartir(orig,trad,idioma,ja){
  const w=Texto.palavras(orig),n=trad.length;if(n<2||w.length<n*2)return null;
  const liga=new Set((LIGA[idioma]||'').split(' ').map(Texto.norma)),b=base(idioma),nome=idioma==='alemao',ini=new Set('ich du er sie es wir und doch denn aber dann wenn wann wo wie was wer irgendwo irgendwann plotzlich manchmal heute jetzt nun hier dort mitten oben unten selbst jeder jede hast hat ist sind bin war kommt nur bunter heller noch wieder alles nichts mein dein ein eine der die das in im auf aus mit bei so o oh ja nein'.split(' '));
  const tam=a=>a.reduce((s,x)=>s+x.length+1,0),tO=tam(w),tT=trad.map(x=>x.length+1),sT=tT.reduce((a,x)=>a+x,0),acum=[0];for(const x of w)acum.push(acum.at(-1)+x.length+1);
  const corte=i=>{if(i===w.length)return 0;const p=w[i-1],x=w[i],k=Texto.norma(x),M=/^\P{L}*\p{Lu}/u.test(x);
   if(/[.!?…;:]["”»)]?$/.test(p))return 0;if(liga.has(Texto.norma(p))&&!/,$/.test(p))return 6;if(/^(Ich|Du|Er|Wir|Je|Tu|Il|Yo|I|You|We)$/.test(p))return 6;
   const v=/,$/.test(p);if(M&&(!nome||ini.has(k))&&!(idioma==='ingles'&&k==='i'))return v?0:.1;if(v)return .7;if(ini.has(k)&&/^(doch|denn|dann|und|wenn|kommt|selbst|aber)$/.test(k))return 1.3;return M?2.2:3};
  const trads=trad.map(t=>Texto.palavras(t).map(Texto.norma)),casa=(i,j,t)=>{let s=0,q=0;for(let k=i;k<j;k++){const c=(b['_'+Texto.norma(w[k])]||[]).map(Texto.norma);if(!c.length)continue;q++;if(trads[t].some(y=>c.includes(y)))s++}return q?1-s/q:.5};
  const jt=trads.map(t=>ja.get(t.join(' ')));
  const custo=(i,j,t)=>{const d=(acum[j]-acum[i])/tO-tT[t]/sT;return d*d*n*n*5+casa(i,j,t)*1.2+corte(j)-(jt[t]&&jt[t]===junta(w.slice(i,j))?3:0)};
  const C=Array.from({length:n+1},()=>Array(w.length+1).fill(Infinity)),V=C.map(x=>x.slice());C[0][0]=0;
  for(let t=0;t<n;t++)for(let i=0;i<w.length;i++){if(C[t][i]===Infinity)continue;for(let j=i+2;j<=w.length;j++){const c=C[t][i]+custo(i,j,t);if(c<C[t+1][j]){C[t+1][j]=c;V[t+1][j]=i}}}
  if(C[n][w.length]===Infinity)return null;const r=[];let j=w.length;for(let t=n;t>0;t--){const i=V[t][j];r.unshift(w.slice(i,j).join(' '));j=i}return r}
 function juntar(a,b,idioma){const r=[],ja=new Map(); // versos já reconhecidos ajudam nas repetições
  if(a.length===b.length)a.forEach((o,i)=>{const t=b[i],total=Texto.palavras(o).length;if(total<=14)return r.push([o,t]);const f=frasesDe(t).flatMap(curtas),p=repartir(o,f,idioma,ja);p?p.forEach((x,k)=>{r.push([x,f[k]]);ja.set(junta(Texto.palavras(f[k])),junta(Texto.palavras(x)))}):r.push([o,t])});
  else return null;return r}
 function ler(texto){
  const l=Texto.linhas(texto).filter(x=>!/^```/.test(x)),cab=l.map(cabeca),pt=cab.indexOf('pt'),or=cab.findIndex(x=>x&&x!=='pt');if(pt<0||or<0)return null;
  const rod=/^(fonte|source|quelle|obs|nota|observa[cç][aã]o)\s*[:.]/i,pega=i=>{const r=[];for(let k=i+1;k<l.length&&!cab[k]&&!rod.test(l[k]);k++)if(!/^\[.*\]$|^\(?\d+x\)?$/i.test(l[k]))r.push(l[k]);return r},a=pega(or),b=pega(pt);if(!a.length||!b.length)return null;
  const idioma=cab[or]!=='orig'?cab[or]:acharIdioma(a.join('\n')),v=juntar(a,b,idioma);let titulo='',artista='';if(Math.min(or,pt)>0){const p=semEnfeite(l[0]).split(/\s+[—–-]\s+/);titulo=p[0]||'';artista=p.slice(1).join(' - ')}
  return{titulo,artista,idioma,certo:!!v,linhas:v?v.map(([o,t])=>novaLinha(o,t)):a.map((o,i)=>novaLinha(o,b[i]||''))}}
 return{ler,LIGA}})();
// Cola a letra copiada numa música que já existe.
async function colarNaMusica(m){let x='';try{x=await navigator.clipboard.readText()}catch{}
 if(Texto.linhas(x).length<2||/^https?:\S+$/.test(x.trim()))return avisar('Copie primeiro a letra inteira, com a tradução se tiver.');
 const r=Bilingue.ler(x),faz=async()=>{const novas=r?r.linhas:separarColada(x);if(!novas.length)return avisar('Não achei a letra no que foi copiado.');if(novas.length===m.linhas.length)novas.forEach((l,i)=>{l.inicio=m.linhas[i].inicio;l.fim=m.linhas[i].fim});else delete m.manual;
   m.linhas=novas;m.conf=2;m.idioma=r?.idioma||acharIdioma(novas.map(l=>l.o).join('\n'))||m.idioma;if(r?.titulo&&(!m.titulo||m.titulo==='Sem título')){m.titulo=r.titulo;m.artista||=r.artista}
   colorirMusica(m);if(!m.listaMao)classificar(m);T.linha=-1;await salvar();if(location.hash==='#/m/'+m.id)desenhar();else ir('m/'+m.id);avisar(novas.length+' versos prontos.'+(r&&!r.certo?' A letra e a tradução têm números de estrofes diferentes: confira em Editar.':''));traduzirMusica(m)};
 if(r?.titulo&&m.titulo&&contem(r.titulo,m.titulo)<.5&&contem(m.titulo,r.titulo)<.5)return confirmar('A letra copiada é de “'+r.titulo+'”, mas esta música é “'+m.titulo+'”. Colar mesmo assim?','Colar aqui',faz);
 if(m.linhas.length)return confirmar('Trocar a letra de “'+m.titulo+'” pela que você copiou?','Trocar',faz);return faz()}
