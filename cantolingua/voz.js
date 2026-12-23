// Transcreve no próprio aparelho (Whisper), num processo separado para não travar a tela.
import{pipeline,env}from'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';
env.allowLocalModels=false;env.backends.onnx.wasm.numThreads=1;
const LING={grego:'greek',hebraico:'hebrew',latim:'latin',alemao:'german',frances:'french',espanhol:'spanish',ingles:'english'};
async function abrir(nome){const baixou={};return pipeline('automatic-speech-recognition','onnx-community/whisper-'+nome,{dtype:'q8',device:'wasm',progress_callback(p){if(p.status==='progress'&&p.total){baixou[p.file]=[p.loaded,p.total];const v=Object.values(baixou),t=v.reduce((a,b)=>a+b[1],0);postMessage({fase:'baixando',pct:Math.round(v.reduce((a,b)=>a+b[0],0)/t*100),mb:Math.round(t/1048576)})}}})}
// Corta em pedaços de até 28 s, no ponto mais silencioso, para nenhuma palavra ficar partida.
function cortes(a){const S=16000,r=[];let i=0;while(i<a.length){let f=i+28*S;if(f>=a.length)f=a.length;else{let melhor=f,menor=Infinity;for(let k=i+18*S;k<f;k+=1600){let e=0;for(let j=k;j<k+3200&&j<a.length;j+=4)e+=a[j]*a[j];if(e<menor){menor=e;melhor=k+1600}}f=melhor}r.push([i,f]);i=f}return r}
onmessage=async({data:{audio,idioma}})=>{
 let t;try{try{t=await abrir('base')}catch{t=await abrir('tiny')}
  const c=cortes(audio),saida=[];for(const[n,[i,f]]of c.entries()){postMessage({fase:'ouvindo',pct:Math.round(n/c.length*100)});if(f-i<4000)continue;
   const p=audio.subarray(i,f);let e=0;for(let k=0;k<p.length;k+=16)e=Math.max(e,Math.abs(p[k]));if(e<.005)continue;
   const r=await t(p,{language:LING[idioma],task:'transcribe',return_timestamps:true}),dur=(f-i)/16000;
   for(const x of r.chunks||[{timestamp:[0,dur],text:r.text}]){const a=x.timestamp[0]??0,b=x.timestamp[1]??dur;saida.push({texto:x.text.trim(),de:i/16000+Math.min(a,dur),ate:i/16000+Math.min(Math.max(b,a+.3),dur)})}}
  postMessage({fase:'pronto',saida})}catch(e){postMessage({fase:'erro',erro:String(e?.message||e)})}finally{try{await t?.dispose()}catch{}}};
