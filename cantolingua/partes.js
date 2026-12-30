'use strict';
/* Divide uma frase longa em pedaços curtos, cada um com a parte certa da tradução. A música guardada não muda. */
const Partes=(()=>{
 const PT='o a os as um uma de do da dos das no na nos nas em ao aos à às com por para pelo pela e que se me te meu minha teu tua seu sua não mais tão como'.split(' ');
 const guarda=new WeakMap(),inteira=(o,t)=>[{o:[0,o.length],t:[0,t.length],f:0}];
 function calcular(l,idioma){
  const o=Texto.palavras(l.o),t=Texto.palavras(l.t),n=o.length,k=t.length;
  if(n<6&&l.o.length<30||n<4||n>60||k&&k<3)return inteira(o,t);
  const no=o.map(Texto.norma),nt=t.map(Texto.norma),b=base(idioma),liga=new Set((Bilingue.LIGA[idioma]||'').split(' ').map(Texto.norma)),ligaT=new Set(PT.map(Texto.norma));
  // Pares de palavras: pela cor igual ou pelo dicionário do app.
  const po=o.map((_,i)=>{const c=l.co[i];let r=c==null?[]:t.map((_,j)=>j).filter(j=>l.ct[j]===c);if(!r.length&&!liga.has(no[i])){const d=[...(b['_'+no[i]]||[]),...(D.dic?.[idioma+'_'+no[i]]||[])].map(Texto.norma);r=nt.map((x,j)=>d.includes(x)?j:-1).filter(j=>j>=0)}return r});
  const pt=t.map((_,j)=>po.flatMap((r,i)=>r.includes(j)?[i]:[]));
  const ac=[0],at=[0];for(const x of o)ac.push(ac.at(-1)+x.length+1);for(const x of t)at.push(at.at(-1)+x.length+1);
  const corte=(p,w,i,s)=>i===w.length?0:/[.!?…;:,·]["”»)]?$/.test(p[i-1])?-.6:s.has(w[i-1])?1.4:.3;
  const fora=(r,x,y)=>r.length>0&&!r.some(q=>q>=x&&q<y);
  // Sem palavras ligadas nem pontuação que confirme o corte, a frase fica inteira: melhor longa do que com a tradução errada.
  const pontua=(p,i)=>i===0||i===p.length||/[.!?…;:,]["”»)]?$/.test(p[i-1]),conteudo=no.map((x,i)=>x.length>=4&&!liga.has(x)||po[i].length>0&&!liga.has(x));
  const duvida=(i,x,j,y)=>{if(pontua(o,i)&&pontua(t,j)&&pontua(o,x)&&pontua(t,y))return 0;let q=0,s=0;for(let a=i;a<x;a++)if(conteudo[a]){q++;if(po[a].some(z=>z>=j&&z<y))s++}return s===0?7:s/q<.5?3:0};
  const C=Array.from({length:n+1},()=>Array(k+1).fill(Infinity)),V=C.map(x=>x.slice());C[0][0]=0;
  for(let i=0;i<n;i++)for(let j=0;j<=k;j++){if(C[i][j]===Infinity)continue;
   for(let x=i+1;x<=Math.min(n,i+16);x++){const w=x-i,ch=ac[x]-ac[i];let c1=.8+Math.max(0,w-4)**2*.3+(w===1?2:w===2?.3:0)+Math.max(0,ch-26)*.07+corte(o,no,x,liga);
    for(let y=k?j+1:0;y<=(k?Math.min(k,j+w*2+3):0);y++){let c=c1;
     if(k){const d=(at[y]-at[j])/at[k]*ac[n]-ch;c+=(d/9)**2*.5+Math.max(0,y-j-6)*.4+corte(t,nt,y,ligaT)*.7;for(let q=i;q<x;q++)if(fora(po[q],j,y))c+=5;for(let q=j;q<y;q++)if(fora(pt[q],i,x))c+=5;c+=duvida(i,x,j,y)}
     c+=C[i][j];if(c<C[x][y]){C[x][y]=c;V[x][y]=[i,j]}}}}
  if(C[n][k]===Infinity)return inteira(o,t);
  const r=[];for(let i=n,j=k;i>0;){const[a,c]=V[i][j];r.unshift({o:[a,i],t:[c,j],f:ac[a]/ac[n]});i=a;j=c}return r}
 function de(l,idioma){if(D.op.partes===false)return inteira(Texto.palavras(l.o),Texto.palavras(l.t));
  const s=JSON.stringify([idioma,l.o,l.t,l.co,l.ct]),g=guarda.get(l);if(g?.s===s)return g.r;const r=calcular(l,idioma);guarda.set(l,{s,r});return r}
 // Ritmo da música (segundos por letra), para não esticar a frase por cima de um trecho só instrumental.
 function ritmo(ls){const r=[];ls.forEach((l,i)=>{const p=ls[i+1];if(l.inicio!=null&&p?.inicio>l.inicio&&l.o)r.push((p.inicio-l.inicio)/l.o.length)});r.sort((a,b)=>a-b);return r.length?r[(r.length-1)>>1]:0}
 // Pedaço que está sendo cantado agora; -1 mostra a frase inteira (na vez de a pessoa cantar).
 function atual(){const i=Math.max(0,T.linha),l=T.ls[i];if(!l)return 0;const p=de(l,T.m.idioma);if(p.length<2||T.linha<0)return 0;if(T.suaVez)return -1;
  if(T.manual)return Math.min(T.parte,p.length-1);let f;
  if(T.tipo==='voz')f=T.car/Math.max(1,l.o.length);
  else{let d=T.fim(i)-l.inicio;const m=ritmo(T.ls)*l.o.length*1.35;if(m&&!(d<m))d=m;f=isFinite(d)&&d>0?(T.tempo()+.15-l.inicio)/d:0}
  let r=0;p.forEach((x,k)=>{if(x.f<=f+1e-6)r=k});return r}
 const pega=(l,p,qual)=>{const[a,b]=p[qual],c=qual==='o'?l.co:l.ct,cs={};for(let i=a;i<b;i++)if(c[i]!=null)cs[i-a]=c[i];return[Texto.palavras(qual==='o'?l.o:l.t).slice(a,b).join(' '),cs]};
 // O pedaço cantado logo antes, só no original: menor e apagado.
 function antes(i,k){const id=T.m.idioma;let l=T.ls[i],p;if(k>0)p=de(l,id)[k-1];else if(k===0&&i>0){l=T.ls[i-1];p=de(l,id).at(-1)}else return null;return h('div',{className:'original'},frase(...pega(l,p,'o'),id))}
 // Num verso já desenhado, deixa visível só o pedaço k.
 function mostrar(verso,l,k){const p=k<0?null:de(l,T.m.idioma)[k];for(const[c,q]of[['.original','o'],['.traducao','t']])verso.querySelectorAll(c+' .palavra').forEach((e,n)=>e.classList.toggle('fora',!!p&&(n<p[q][0]||n>=p[q][1])))}
 return{de,atual,antes,mostrar}})();
