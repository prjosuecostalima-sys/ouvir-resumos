'use strict';
/* Tira a faixa de som (AAC) de vídeos .mov e .mp4, sem recodificar, lendo só o necessário do arquivo. */
const Som=(()=>{
 const txt=(v,p)=>String.fromCharCode(v.getUint8(p),v.getUint8(p+1),v.getUint8(p+2),v.getUint8(p+3));
 function*caixas(v,a,b){while(a+8<=b){let n=v.getUint32(a),c=8;if(n===1){n=Number(v.getBigUint64(a+8));c=16}else if(n===0)n=b-a;if(n<c||a+n>b)return;yield{t:txt(v,a+4),a:a+c,b:a+n};a+=n}}
 const acha=(v,p,...nomes)=>{for(const t of nomes){let r=null;for(const x of caixas(v,p.a,p.b))if(x.t===t){r=x;break}if(!r)return null;p=r}return p};
 async function moov(f){let p=0;while(p+8<=f.size){const v=new DataView(await f.slice(p,p+16).arrayBuffer());let n=v.getUint32(0);if(n===1)n=Number(v.getBigUint64(8));else if(n===0)n=f.size-p;if(n<8)return null;if(txt(v,4)==='moov')return new DataView(await f.slice(p,p+n).arrayBuffer());p+=n}return null}
 // Configuração do AAC: procura a etiqueta 5 dentro de "esds", onde quer que ela esteja.
 function config(v,s){for(let i=s.a;i<s.b-8;i++)if(txt(v,i)==='esds'){let p=i+8;const tam=()=>{let n=0,x;do{x=v.getUint8(p++);n=n<<7|x&127}while(x&128);return n};
   while(p<s.b){const tag=v.getUint8(p++),n=tam();if(tag===3){const fl=v.getUint8(p+2);p+=3+(fl&128?2:0)+(fl&64?1+v.getUint8(p+3):0)+(fl&32?2:0)}else if(tag===4){if(v.getUint8(p)!==0x40)return null;p+=13}else if(tag===5)return new Uint8Array(v.buffer.slice(v.byteOffset+p,v.byteOffset+p+n));else p+=n}}
  return null}
 async function extrair(f){
  const v=await moov(f);if(!v)return null;const raiz=acha(v,{a:0,b:v.byteLength},'moov');if(!raiz)return null;
  for(const t of caixas(v,raiz.a,raiz.b)){if(t.t!=='trak')continue;const md=acha(v,t,'mdia'),hd=md&&acha(v,md,'hdlr');if(!hd||txt(v,hd.a+8)!=='soun')continue;
   const st=acha(v,md,'minf','stbl'),q=n=>acha(v,st,n);if(!st)continue;const sd=q('stsd'),sz=q('stsz'),sc=q('stsc'),co=q('stco')||q('co64');if(!sd||!sz||!sc||!co)continue;
   const asc=config(v,sd);if(!asc||asc.length<2)continue;
   const fixo=v.getUint32(sz.a+4),n=v.getUint32(sz.a+8),tam=i=>fixo||v.getUint32(sz.a+12+i*4),largo=co.t==='co64',nc=v.getUint32(co.a+4),off=i=>largo?Number(v.getBigUint64(co.a+8+i*8)):v.getUint32(co.a+8+i*4),ns=v.getUint32(sc.a+4),faixa=[];if(!n)continue;
   let k=0,s=0;for(let c=0;c<nc&&k<n;c++){while(s+1<ns&&v.getUint32(sc.a+8+(s+1)*12)<=c+1)s++;const por=v.getUint32(sc.a+12+s*12);let o=off(c);for(let j=0;j<por&&k<n;j++,k++){const l=tam(k);faixa.push([o,l]);o+=l}}
   // Junta pedaços vizinhos para ler poucas vezes.
   const total=faixa.reduce((a,x)=>a+x[1],0),dados=new Uint8Array(total);let p=0;
   for(let i=0;i<faixa.length;){let j=i,ini=faixa[i][0],fim=ini+faixa[i][1];while(j+1<faixa.length&&faixa[j+1][0]>=fim&&faixa[j+1][0]-fim<65536&&faixa[j+1][0]-ini<4194304){j++;fim=faixa[j][0]+faixa[j][1]}
    const b=new Uint8Array(await f.slice(ini,fim).arrayBuffer());for(;i<=j;i++){dados.set(b.subarray(faixa[i][0]-ini,faixa[i][0]-ini+faixa[i][1]),p);p+=faixa[i][1]}}
   return{asc,dados,tam:faixa.map(x=>x[1])}}
  return null}
 const HZ=[96000,88200,64000,48000,44100,32000,24000,22050,16000,12000,11025,8000,7350];
 const info=asc=>({indice:(asc[0]&7)<<1|asc[1]>>7,canais:asc[1]>>3&15});
 function adts(x){const{indice,canais}=info(x.asc);if(indice>12||!canais)return null;const r=new Uint8Array(x.dados.length+x.tam.length*7);let p=0,o=0;
  for(const n of x.tam){const l=n+7;r.set([255,241,1<<6|indice<<2|canais>>2,(canais&3)<<6|l>>11,l>>3&255,(l&7)<<5|31,252],p);r.set(x.dados.subarray(o,o+n),p+7);p+=l;o+=n}return new Blob([r],{type:'audio/aac'})}
 // Arquivo .m4a só com o som, para guardar e tocar no app.
 function m4a(x){
  const{indice,canais}=info(x.asc),hz=HZ[indice];if(!hz)return null;
  const u4=n=>[n>>>24&255,n>>>16&255,n>>>8&255,n&255],u2=n=>[n>>8&255,n&255],s=t=>[...t].map(c=>c.charCodeAt(0)),z=n=>Array(n).fill(0),cx=(t,...c)=>{const d=c.flat();return[...u4(d.length+8),...s(t),...d]};
  const nq=x.tam.length,dur=nq*1024,mat=[...u4(65536),...z(12),...u4(65536),...z(12),...u4(1073741824)],a=[...x.asc];
  const esds=cx('esds',z(4),3,23+a.length+0,0,0,0,4,15+a.length,0x40,0x15,z(3),z(4),z(4),5,a.length,a,6,1,2);
  const monta=pos=>cx('moov',cx('mvhd',z(12),u4(hz),u4(dur),u4(65536),u2(256),z(10),mat,z(24),u4(2)),cx('trak',cx('tkhd',[0,0,0,7],z(8),u4(1),z(4),u4(dur),z(8),z(4),u2(256),z(2),mat,z(8)),cx('mdia',cx('mdhd',z(12),u4(hz),u4(dur),u2(0x55c4),z(2)),cx('hdlr',z(8),s('soun'),z(13)),cx('minf',cx('smhd',z(8)),cx('dinf',cx('dref',z(4),u4(1),cx('url ',[0,0,0,1]))),cx('stbl',cx('stsd',z(4),u4(1),cx('mp4a',z(6),u2(1),z(8),u2(canais||2),u2(16),z(4),u4(hz*65536>>>0),esds)),cx('stts',z(4),u4(1),u4(nq),u4(1024)),cx('stsc',z(4),u4(1),u4(1),u4(nq),u4(1)),cx('stsz',z(8),u4(nq),x.tam.flatMap(u4)),cx('stco',z(4),u4(1),u4(pos)))))));
  const ft=cx('ftyp',s('M4A '),z(4),s('M4A mp42isom')),mv=monta(ft.length+monta(0).length+8);
  return new Blob([new Uint8Array(ft),new Uint8Array(mv),new Uint8Array([...u4(x.dados.length+8),...s('mdat')]),x.dados],{type:'audio/mp4'})}
 return{extrair,adts,m4a}})();
