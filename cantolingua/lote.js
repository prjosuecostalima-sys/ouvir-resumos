'use strict';
/* Vários vídeos salvos de uma vez. Primeiro guarda só o som de todos; depois ouve, escreve, traduz e colore, um por um.
   Com o som guardado, a fila continua de onde parou se o app fechar. */
const Lote=(()=>{
 const REDE=[['tiktok','TikTok'],['instagram','Instagram'],['facebook','Facebook'],['link','Outro']];
 let rodando=false,parar=false,guardando='',agora='',frase='',trava=null,pinta=null,op={rede:'tiktok',idioma:'',nome:''};
 const itens=()=>D.lote?.itens||[],falta=x=>x.s==='ouvir'||x.s==='traduz',pendentes=()=>itens().filter(falta).length,mostra=()=>{if(!folha.open)pinta?.()};
 async function fora(x,por){x.s='fora';x.por=por;D.musicas=D.musicas.filter(m=>m.id!==x.id);D.playlists.forEach(p=>p.ids=p.ids.filter(i=>i!==x.id));await gravar('audios',x.id).catch(()=>{})}
 async function receber(arquivos){
  D.lote??={itens:[]};let pl=null;const nome=op.nome.trim();if(nome){pl=D.playlists.find(p=>p.nome===nome);if(!pl){pl={id:novoId(),nome,ids:[]};D.playlists.push(pl)}}
  const a=[...arquivos];let cheio=false;
  for(let i=0;i<a.length;i++){guardando='Guardando o som: '+(i+1)+' de '+a.length;mostra();
   let som=null;try{const f=await Som.extrair(a[i]);som=f&&Som.m4a(f)}catch{}som||=a[i];
   const limpo=a[i].name.replace(/\.[^.]+$/,''),m={id:novoId(),titulo:limpo,artista:'',idioma:op.idioma,fonte:{tipo:'arquivo',ref:'',nome:REDES[op.rede]||'Vídeo'},rede:op.rede,linhas:[],dur:0};
   try{await gravar('audios',m.id,som)}catch{cheio=true;break}
   classificar(m);D.musicas.push(m);pl?.ids.push(m.id);D.lote.itens.push({id:m.id,nome:limpo,s:'ouvir'});await salvar()}
  guardando='';mostra();if(cheio)avisar('Faltou espaço no iPhone. Os que couberam estão na fila.');rodar()}
 // A tela de um vídeo só usa o mesmo ouvinte: se ela o tomar, esta fila para e continua depois.
 const escutar=(som,idioma)=>new Promise((ok,no)=>{const p=transcrever(som,idioma,t=>{frase=t;mostra()}),meu=ouvinte,t=setInterval(()=>{if(meu&&ouvinte&&ouvinte!==meu){clearInterval(t);no(Error('ocupado'))}},500);p.then(ok,no).finally(()=>clearInterval(t))});
 async function ouvir(x,m){
  const b=await ler('audios',x.id);if(!b)return fora(x,'o som sumiu do aparelho');
  let s;try{s=await somDoArquivo(b)}catch{return fora(x,'não consegui abrir o som')}
  if(s.dur>1200)return fora(x,'passa de 20 minutos');
  const l=frasesDaFala(await escutar(s.som,m.idioma));if(!l.length)return fora(x,'não ouvi nenhuma fala');
  m.linhas=l;m.dur=s.dur;m.titulo=x.nome=Texto.palavras(l[0].o).slice(0,6).join(' ');colorirMusica(m);x.s='traduz'}
 async function rodar(){
  if(rodando||!pendentes())return;rodando=true;parar=false;D.lote.parada=false;let erro=false;try{trava=await navigator.wakeLock?.request('screen')}catch{}
  try{for(let x;!parar&&(x=itens().find(y=>y.s==='ouvir'));){const m=musica(x.id);agora=x.id;frase='';mostra();
    if(!m){x.s='fora';x.por='apagado'}
    else try{await ouvir(x,m)}catch(e){if(e.message==='ocupado'||!navigator.onLine){erro=true;break}x.n=(x.n||0)+1;if(x.n>1)await fora(x,'não consegui transcrever');else{erro=true;await salvar();break}}
    await salvar();mostra()}
   for(const x of[...itens()]){if(parar||!navigator.onLine)break;if(x.s!=='traduz')continue;const m=musica(x.id);if(!m){x.s='fora';x.por='apagado';continue}
    if(noLimite()&&!D.op.claude)break;agora=x.id;frase='Traduzindo…';mostra();while(traduzindo.has(m.id))await new Promise(r=>setTimeout(r,500));
    await traduzirMusica(m).catch(()=>{});if(!m.linhas.some(l=>!l.t))x.s='ok';else if(!noLimite()&&navigator.onLine&&(x.t=(x.t||0)+1)>2){x.s='ok';x.por='algumas frases sem tradução'}
    await salvar();mostra()}
  }finally{rodando=false;agora='';trava?.release?.().catch(()=>{});trava=null;await salvar();mostra();if(!location.hash.replace(/^#\/?/,'')&&!folha.open)desenhar()}
  if(erro)avisar('Parei um pouco. Confira a internet e toque em Continuar.');else if(itens().length&&!pendentes())avisar('Pronto: '+itens().filter(x=>x.s==='ok').length+' vídeos.')}
 TELAS.lote=function(){
  T.fechar();op.idioma||=D.op.filtro||'';
  const arq=h('input',{type:'file',multiple:true,accept:'video/*,audio/*,.mp3,.m4a,.mp4,.mov',hidden:true,onchange(){const a=[...arq.files];arq.value='';if(a.length)receber(a)}}),
   langs=segmentos(Object.entries(IDIOMAS).map(([k,v])=>[k,v.nome]),op.idioma,v=>op.idioma=v),redes=segmentos(REDE,op.rede,v=>op.rede=v),nome=h('input',{type:'text',value:op.nome,placeholder:'Por exemplo: Francês do TikTok',oninput(){op.nome=nome.value}}),area=h('div');langs.className='chips quebra';
  tela.append(topo('Vários vídeos','nova'),h('div',{className:'rolar'},h('p',{},h('b',{},'Em que língua se fala?')),langs,h('p',{},h('b',{},'De onde são?')),redes,h('label',{className:'campo'},h('span',{},'Juntar numa playlist (opcional)'),nome),
   bt('Escolher os vídeos salvos',()=>{if(!op.idioma)return avisar('Escolha primeiro a língua dos vídeos.');if(guardando)return avisar('Espere eu guardar os que você já escolheu.');arq.click()},'agora forte'),arq,area));
  pinta=()=>{const q=itens(),n=s=>q.filter(x=>x.s===s).length,resta=pendentes(),lim=noLimite()&&!D.op.claude&&!n('ouvir')&&n('traduz')>0&&!rodando;
   area.replaceChildren(...[guardando&&h('p',{role:'status',style:'font-weight:700'},guardando+'. Não feche o app.'),
    !q.length&&!guardando&&h('p',{className:'fraco'},'Marque quantos quiser. O vídeo não sai do iPhone. Na primeira vez, o app baixa cerca de 80 MB: prefira o Wi-Fi.'),
    q.length>0&&h('p',{role:'status',style:'font-size:22px;font-weight:700'},n('ok')+' de '+q.length+' prontos'),
    lim?h('p',{className:'alerta'},'O tradutor grátis parou por hoje. Abra o app amanhã, e ele continua sozinho.'):resta>0&&h('p',{className:'fraco'},rodando?'Deixe o app aberto com a tela ligada. Se fechar, ele continua quando você abrir.':'Parado. Toque em Continuar.'),
    resta>0&&(rodando?bt('Parar',()=>{parar=true;D.lote.parada=true;salvar();avisar('Paro no fim deste vídeo.')},'largo'):bt('Continuar',()=>{if(lim)D.op.limite='';rodar();mostra()},'largo forte')),
    lim&&!D.op.email&&h('div',{className:'carta'},h('b',{},'Para traduzir mais por dia'),campoEmail(()=>{rodar();mostra()})),h('br'),
    ...q.map(x=>h('div',{className:'item'},bt([h('b',{},x.nome),h('small',{},x.id===agora&&rodando?frase||'Abrindo o som…':x.s==='fora'?'ficou de fora: '+x.por:{ouvir:'na fila',traduz:'falta traduzir',ok:'✓ pronto'}[x.s]+(x.por?', '+x.por:''))],()=>{if(musica(x.id)?.linhas.length)abrirMusica(x.id,q.map(y=>y.id).filter(i=>musica(i)?.linhas.length))},'abrir'))),
    q.length>0&&!resta&&bt('Limpar esta lista',()=>{D.lote=null;salvar();mostra()},'largo')].filter(Boolean))};
  pinta();return()=>{pinta=null}};
 const cartao=()=>pendentes()?h('div',{className:'item'},bt([h('b',{},'Preparando os vídeos'),h('small',{},itens().filter(x=>x.s==='ok').length+' de '+itens().length+' prontos')],()=>ir('lote'),'abrir')):'';
 const retomar=()=>{if(D.lote&&!D.lote.parada&&!guardando)rodar()};
 addEventListener('online',retomar);document.addEventListener('visibilitychange',()=>{if(!document.hidden)retomar()});
 return{retomar,cartao}})();
