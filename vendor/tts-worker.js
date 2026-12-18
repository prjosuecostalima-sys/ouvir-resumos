// Gera a voz Bella (Kokoro, Apache-2.0) dentro do aparelho. O modelo (~90 MB) é baixado do Hugging Face na 1ª vez e fica guardado.
// O motor (onnxruntime-web) fica aqui mesmo em vendor/, para poder usar vários núcleos quando a página está isolada.
const NT = new URL(import.meta.url).searchParams.get('nt') === '1';
if (NT) { try { self.SharedArrayBuffer = undefined; } catch (e) {} }   // 2ª tentativa: um núcleo só
let tts = null, loading = null;
async function load() {
  if (tts) return;
  if (!loading) loading = (async () => {
    const {KokoroTTS, env} = await import('./kokoro.web.js');
    env.wasmPaths = new URL('./', import.meta.url).href;
    tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', {dtype: 'q8', device: 'wasm',
      progress_callback: p => { if (p && p.status === 'progress') self.postMessage({type: 'progress', file: p.file, loaded: p.loaded, total: p.total}); }});
    self.postMessage({type: 'info', threads: !NT && !!self.crossOriginIsolated});
  })();
  await loading;
}
self.onmessage = async e => {
  const {id, type, text} = e.data;
  try {
    if (type === 'load') { await load(); self.postMessage({id, type: 'ready'}); }
    else if (type === 'gen') { await load(); const t0 = Date.now(); const a = await tts.generate(text, {voice: 'af_bella'}); self.postMessage({id, type: 'audio', blob: a.toBlob(), ms: Date.now() - t0}); }
  } catch (err) { loading = null; self.postMessage({id, type: 'error', msg: String((err && err.message) || err)}); }
};
