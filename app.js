{
'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const now = () => Date.now();
const SS = window.speechSynthesis;

// ---------- estado salvo ----------
const KEY = 'ouvir.v1';
const DEF = {prefs:{voice:'',rate:1,readNum:true,readWord:false,showWord:true,wake:true,link:'biblia',engine:'iphone',pao:false},
  pos:{}, cats:{}, logos:{}, hl:{}, ub:{}, cut:{}, sup:{}, gh:{token:'',gist:'',last:0}};
let S;
try { S = Object.assign(structuredClone(DEF), JSON.parse(localStorage.getItem(KEY) || '{}')); }
catch (e) { S = structuredClone(DEF); }
S.prefs = Object.assign({}, DEF.prefs, S.prefs); S.cut = S.cut || {}; S.sup = S.sup || {};
const save = (sync = true) => {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
  if (sync) syncSoon();
};

// ---------- IndexedDB para livros adicionados ----------
const idb = new Promise((res, rej) => {
  const r = indexedDB.open('ouvir', 2);
  r.onupgradeneeded = () => { const db = r.result; if (!db.objectStoreNames.contains('books')) db.createObjectStore('books'); if (!db.objectStoreNames.contains('pics')) db.createObjectStore('pics'); };
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
const dbDo = (mode, fn, store = 'books') => idb.then(db => new Promise((res, rej) => {
  const t = db.transaction(store, mode), st = t.objectStore(store); const r = fn(st);
  t.oncomplete = () => res(r && r.result); t.onerror = () => rej(t.error);
}));
const ubGet = code => dbDo('readonly', st => st.get(code));
const ubPut = book => dbDo('readwrite', st => st.put(book, book.code));
const ubDel = code => dbDo('readwrite', st => st.delete(code));
const picGet = code => dbDo('readonly', st => st.get(code), 'pics');
const picPut = (code, v) => dbDo('readwrite', st => st.put(v, code), 'pics');
const picDel = code => dbDo('readwrite', st => st.delete(code), 'pics');

// ---------- dados ----------
let INDEX = [];
let OFFLINE_AUDIO = null;
async function audioManifest() {
  if (!OFFLINE_AUDIO) { const r = await fetch('offline-audio.json'); if (!r.ok) throw Error('Lista de áudios indisponível'); OFFLINE_AUDIO = await r.json(); }
  return OFFLINE_AUDIO;
}          // livros embutidos
let BOOK = null;         // livro aberto
let TAB = 'egw';
const allBooks = () => {
  const user = Object.entries(S.ub).filter(([, v]) => !v.del).map(([code, v]) =>
    ({code, title: v.title, pt: v.pt || '', cat: v.cat, n: v.n, first: v.first, last: v.last, user: true}));
  return INDEX.concat(user).map(b => Object.assign({}, b, {cat: (S.cats[b.code] && S.cats[b.code].v) || b.cat}));
};
async function loadIndex() {
  try { const r = await fetch('books/index.json', {cache: 'no-cache'}); if (!r.ok) throw 0; INDEX = await r.json(); }
  catch (e) { try { const r = await caches.match('books/index.json', {ignoreSearch: true}); INDEX = r ? await r.json() : []; } catch (e2) { INDEX = []; } }
  try { const m = await audioManifest(); INDEX = INDEX.map(b => !b.a && m.timing[b.code] ? {...b, a:m.timing[b.code]} : b); } catch(e) {}
}
async function loadBook(code) {
  if (S.ub[code]) return await ubGet(code);
  const meta = INDEX.find(b => b.code === code);
  const r = await fetch('books/' + code + '.json?v=' + (meta ? meta.v : ''));
  return r.json();
}

// ---------- frases ----------
function sentences(t) {
  const out = t.match(/[^.!?]+(?:[.!?]+[”’"')\]]*)+\s*|[^.!?]+$/g) || [t];
  const res = [];
  for (const s of out) { const x = s.trim(); if (!x) continue;
    if (res.length && x.length < 4) res[res.length - 1] += ' ' + x; else res.push(x); }
  return res;
}

// ---------- telas ----------
const main = $('#main');
function setTab(t) {
  TAB = t;
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
  showLibrary();
}
function header(inBook) {
  $('#back').hidden = !inBook; $('#tabs').hidden = inBook; $('#bookbar').hidden = !inBook;
  showPhoto(inBook ? BOOK.code : null);
  $('#ttl').textContent = inBook ? BOOK.title : 'Ouvir Resumos';
}
function showLibrary() {
  if (HLM) { stop(); HLM = null; }
  stopIfLeaving();
  BOOK = null; header(false); $('#player').hidden = true; $('#supdock').hidden = true; if (TAB !== 'sup') { SUP_INDEX=0; SUP_CURRENT=null; }
  if (location.hash) history.replaceState(null, '', location.pathname);
  if (TAB === 'hl') return showHighlights();
  if (TAB === 'sup') return showSupra();
  const list = allBooks().filter(b => b.cat === TAB);
  const recent = list.filter(b => S.pos[b.code]).sort((a, b) => S.pos[b.code].t - S.pos[a.code].t).slice(0, 3);
  const card = b => {
    const p = S.pos[b.code];
    return `<button class="bk" data-code="${esc(b.code)}"><span class="cd">${esc(b.code.length > 5 ? b.code.slice(0, 4) : b.code)}</span>
      <span><b>${esc(b.title)}</b><small>${esc(b.pt)}${b.pt ? ' · ' : ''}${b.n} páginas${b.a ? ' · <b class="vz">voz gravada</b>' : ''}</small></span>
      <span class="pr">${p ? 'pág. ' + esc(p.n) : ''}</span></button>`;
  };
  main.innerHTML = `<div class="lib">
    ${recent.length ? '<h2>Continuar ouvindo</h2>' + recent.map(card).join('') + '<h2>Todos os livros</h2>' : ''}
    ${list.length ? list.map(card).join('') : (!INDEX.length ? '<p class="empty">Não consegui carregar a lista de livros.</p><div class="add" style="justify-content:center"><button class="btn pri" id="reidx">Tentar de novo</button></div>' : '<p class="empty">Nenhum livro nesta aba ainda.</p>')}
    <div class="add"><button class="btn pri" id="addbk">+ Adicionar livro</button></div></div>`;
  window.scrollTo(0, 0);
}

async function loadTimings(code) {
  const meta = INDEX.find(x => x.code === code);
  if (!meta || !meta.a) return undefined;
  try {
    const u = `${abase(code)}${code}/t.json?v=${meta.a}`, c = await caches.open('audio-' + code);
    let r = await c.match(u); if (!r) { r = await fetch(u); if (r.ok) c.put(u, r.clone()); }
    if (r.ok) return await r.json();
  } catch (e) {}
  return undefined;
}
async function openBook(code, pageN, opts = {}) {
  let b;
  try { b = await loadBook(code); } catch (e) { toast('Este livro ainda não foi baixado para uso offline.'); return; }
  if (!b) return toast('Livro não encontrado.');
  stopIfLeaving(code);
  if (!BOOK || BOOK.code !== code) { REP = false; SI = -1; }
  HLM = null; $('#supdock').hidden = true;
  BOOK = b; BOOK.sent = b.pages.map(p => sentences(p[2]));
  BOOK.audioT = await loadTimings(code);
  AUI = -1;
  header(true);
  if (location.hash !== '#' + code) history.pushState(null, '', '#' + code);
  $('#chap').innerHTML = b.chapters.map((c, i) => `<option value="${c[1]}">${esc(c[0])}</option>`).join('');
  renderBook();
  const p = pageN != null ? b.pages.findIndex(x => x[0] >= pageN) : (S.pos[code] ? S.pos[code].i : 0);
  setCur(Math.max(0, Math.min(p < 0 ? 0 : p, b.pages.length - 1)), true, opts.flash);
  $('#player').hidden = false; updPlayer();
}

// imagens PAO (opcional, ligado em ⚙︎): o arquivo de imagens fica só no aparelho (IndexedDB), nunca no site
let PAOURL = null;
async function loadPao() { if (PAOURL) URL.revokeObjectURL(PAOURL); PAOURL = null; try { const b = await picGet('__pao'); if (b) PAOURL = URL.createObjectURL(b); } catch (e) {}
  document.documentElement.style.setProperty('--paourl', PAOURL ? `url(${PAOURL})` : 'none'); }
const paoIdx = k => k >= 1 && k <= 100 ? k - 1 : (k % 100 === 0 && k >= 200 && k <= 1000 ? 98 + k / 100 : -1);
const paoFace = (k, cls) => { const i = paoIdx(k); return i < 0 ? '' : `<span class="pao ${cls}" style="background-position:${(i % 10) / 9 * 100}% ${Math.floor(i / 10) / 10 * 100}%"></span>`; };
function paoHTML(n) {
  if (!S.prefs.pao || !PAOURL) return ''; const v = parseInt(n, 10); if (!(v > 0) || String(v) !== String(n).trim()) return '';
  const two = v % 100, hund = Math.min(1000, v - two);
  return '<span class="paos">' + (two ? paoFace(two, 'big') + (hund >= 100 ? paoFace(hund, 'sm') : '') : paoFace(v >= 1000 ? 1000 : hund, 'big')) + '</span>';
}
function pageHTML(p, i) {
  const [n, w, t] = p;
  const rp = replMap(BOOK.code, n);
  const sent = BOOK.sent[i].map((s, k) => isCut(BOOK.code, n, k) ? `<s data-s="${k}" class="cut">${esc(s)}</s>` : rp[k] ? `<s data-s="${k}" class="rp">${esc(s)}</s><mark class="${esc(rp[k].c)} ad" data-id="${esc(rp[k].id)}">${esc(rp[k].text)}</mark>` : `<s data-s="${k}">${esc(s)}</s>`).join(' ');
  return `<div class="pg" id="p${i}" data-i="${i}">
    <div class="pn"><a href="${esc(logosUrl(BOOK.code, n) || '#')}" target="_blank" rel="noopener" data-n="${n}"${logosUrl(BOOK.code, n) ? '' : ' data-nolink="1"'}>${n}</a>
    ${S.prefs.showWord && w ? `<i>${esc(w)}</i>` : ''}${paoHTML(n)}<button class="supw page-sup" data-page-sup="${i}">★ Supra</button><button class="supw page-sup" data-original-sup="${i}">Original</button><button class="addf" data-addf="${i}" aria-label="Adicionar frase">+ frase</button></div>
    <div class="tx">${sent}${pageAdds(BOOK.code, n).map(h => ` <mark class="${esc(h.c)} ad" data-id="${esc(h.id)}">${esc(h.text)}</mark>`).join('')}</div></div>`;
}
// frases que o Josué acrescentou (destaques com ad:1)
const pageAdds = (code, n) => Object.values(S.hl).filter(h => h.ad && !h.del && h.rep == null && h.book === code && h.page === n).sort((a, b) => a.t - b.t);
function replMap(code, n) { const m = {}; for (const h of Object.values(S.hl)) if (h.ad && !h.del && h.rep != null && h.book === code && h.page === n && (!m[h.rep] || m[h.rep].t < h.t)) m[h.rep] = h; return m; }
// frases que o Josué apagou do resumo (somem da tela e da voz; dá para restaurar em ⚙︎)
const cutKey = (code, n, k) => code + '|' + n + '|' + k;
const isCut = (code, n, k) => { const c = S.cut[cutKey(code, n, k)]; return !!(c && c.v); };
function addPhrase(i) {
  const n = BOOK.pages[i][0];
  sheet(`<h3>Acrescentar frase · pág. ${n}</h3>
    <p class="note">Copie a frase no Logos/biblia.com e cole aqui. Ela pode entrar no fim da página ou no lugar de uma das frases do resumo, e vai também para os seus destaques. Para desfazer, toque na frase e escolha “Remover destaque”.</p>
    <textarea id="f-txt" style="font-family:ui-serif,Georgia,serif;font-size:17px"></textarea>
    <label for="f-where">Onde a frase entra</label>
    <select id="f-where"><option value="">Acrescentar no fim da página</option>${BOOK.sent[i].map((x, k) => `<option value="${k}">Trocar: “${esc(x.length > 60 ? x.slice(0, 60) + '…' : x)}”</option>`).join('')}</select>
    <div class="row">${['y', 'g', 'b', 'p'].map(c => `<button class="sw ${c}" data-fc="${c}" aria-label="Cor"${c === 'y' ? ' style="outline:3px solid var(--acc)"' : ''}></button>`).join('')}</div>
    <div class="row"><button class="btn pri" id="f-ok">Acrescentar</button><button class="btn" data-close>Cancelar</button></div>`);
  let c = 'y';
  $('#sheetin').onclick = e => {
    const t = e.target;
    if (t.dataset.fc) { c = t.dataset.fc; document.querySelectorAll('[data-fc]').forEach(b => b.style.outline = b === t ? '3px solid var(--acc)' : ''); }
    else if ('close' in t.dataset) closeSheet();
    else if (t.id === 'f-ok') {
      const text = $('#f-txt').value.replace(/\s+/g, ' ').replace(/^["“]|["”]$/g, '').trim();
      if (!text) return toast('Cole a frase primeiro.');
      const id = 'a' + now().toString(36) + Math.random().toString(36).slice(2, 6);
      const wv = $('#f-where').value;
      S.hl[id] = {id, book: BOOK.code, title: BOOK.title, page: n, a: -1, b: -1, text, c, ad: 1, t: now(), u: now()};
      if (wv !== '') S.hl[id].rep = +wv;
      save(); closeSheet(); repaint(i); toast(wv !== '' ? 'Frase trocada na página ' + n + '.' : 'Frase acrescentada à página ' + n + '.');
    }
  };
}
let ADDIDX = new Set();
async function loadAddIdx() {
  try { const r = await fetch('audio/ADD/index.json', {cache: 'no-cache'}); if (r.ok) { ADDIDX = new Set(await r.json()); (await caches.open('audio-ADD')).put('audio/ADD/index.json', new Response(JSON.stringify([...ADDIDX]))); return; } } catch (e) {}
  try { const r = await (await caches.open('audio-ADD')).match('audio/ADD/index.json'); if (r) ADDIDX = new Set(await r.json()); } catch (e) {}
}
async function addBlob(name) {
  const url = `audio/ADD/${name}.mp3`;
  try { const c = await caches.open('audio-ADD'); let r = await c.match(url);
    if (!r) { r = await fetch(url); if (!r.ok) return null; c.put(url, r.clone()); }
    return URL.createObjectURL(await r.blob()); } catch (e) { return null; }
}
let ADDP = false;
function auOnce(url) {
  return new Promise(res => {
    ADDP = true; HURL = null; AU.loop = false; AU.src = url; AU.playbackRate = S.prefs.rate; AU.preservesPitch = true; AUI = -1;
    const end = () => { AU.removeEventListener('ended', end); ADDP = false; res(); };
    AU.addEventListener('ended', end); AU.play().catch(() => { ADDP = false; res(); });
  });
}
// ---------- Bella ao vivo (Kokoro no aparelho) ----------
const LIVE = {w: null, nt: false, pend: new Map(), id: 0, cb: new Map(), cache: new Map(), state: 'off', pct: 0, err: ''};
const useLive = () => S.prefs.engine === 'bella' && LIVE.state !== 'fail';
function liveWorker() {
  if (LIVE.w) return LIVE.w;
  try { LIVE.w = new Worker('vendor/tts-worker.js' + (LIVE.nt ? '?nt=1' : ''), {type: 'module'}); } catch (e) { LIVE.state = 'fail'; LIVE.err = 'Este aparelho não roda a voz.'; return null; }
  LIVE.state = 'loading';
  LIVE.w.onmessage = e => {
    const m = e.data;
    if (m.type === 'progress') { if (m.total && /\.onnx$/.test(m.file || '')) { LIVE.pct = Math.round(100 * m.loaded / m.total); liveStatus(); } return; }
    if (m.type === 'ready' || m.type === 'audio') { if (LIVE.state !== 'ready') { LIVE.state = 'ready'; liveStatus(); } }
    if (m.type === 'error' && LIVE.state !== 'ready' && !LIVE.nt && self.crossOriginIsolated) {
      // vários núcleos não deram certo: tenta de novo com um só
      LIVE.nt = true; LIVE.w.terminate(); LIVE.w = null; const w = liveWorker(); if (w) for (const [id, msg] of LIVE.pend) w.postMessage(msg); return;
    }
    if (m.type === 'error' && LIVE.state !== 'ready') { LIVE.state = 'fail'; LIVE.err = m.msg; liveStatus(); toast('Bella não carregou. Usando a Samantha.'); }
    const f = LIVE.cb.get(m.id); LIVE.pend.delete(m.id); if (f) { LIVE.cb.delete(m.id); f(m); }
  };
  LIVE.w.onerror = () => { LIVE.state = 'fail'; LIVE.err = 'Erro ao iniciar a voz.'; liveStatus(); for (const f of LIVE.cb.values()) f({type: 'error'}); LIVE.cb.clear(); };
  return LIVE.w;
}
function liveCall(msg) { return new Promise(res => { const w = liveWorker(); if (!w) return res({type: 'error'}); const id = ++LIVE.id, mm = Object.assign({id}, msg); LIVE.cb.set(id, res); LIVE.pend.set(id, mm); w.postMessage(mm); }); }
function liveGet(text) {
  let p = LIVE.cache.get(text);
  if (!p) {
    p = liveCall({type: 'gen', text}).then(m => m.type === 'audio' ? URL.createObjectURL(m.blob) : null);
    LIVE.cache.set(text, p);
    while (LIVE.cache.size > 24) { const k = LIVE.cache.keys().next().value; LIVE.cache.get(k).then(u => u && URL.revokeObjectURL(u)); LIVE.cache.delete(k); }
  }
  return p;
}
function liveStatus() {
  const e = document.getElementById('s-lst'); if (!e) return;
  e.textContent = S.prefs.engine !== 'bella' ? 'A Bella ao vivo está desligada.' :
    LIVE.state === 'ready' ? 'Bella pronta neste aparelho.' :
    LIVE.state === 'fail' ? 'Não funcionou neste aparelho (' + LIVE.err + '). Usando a Samantha.' :
    'Baixando a voz Bella… ' + (LIVE.pct ? LIVE.pct + '%' : '') + ' (só na primeira vez, ~90 MB)';
}
// toca um texto com a Bella ao vivo; devolve false se não deu
async function liveSay(text, g) {
  const url = await liveGet(text);
  if (!url) return false;
  if (g != null && (g !== GEN || !PLAY)) return true;
  await auOnce(url); return true;
}
// libera o áudio no iPhone durante o toque (a Bella demora um pouco para gerar)
const SILENT = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=';
function unlockAU() { if (!useLive() || hasAudio()) return; try { AU.src = SILENT; AU.play().catch(() => {}); } catch (e) {} }
function ttsOnce(text) {
  if (useLive()) return liveSay(text, null).then(ok => ok || ttsNative(text));
  return ttsNative(text);
}
function ttsNative(text) {
  return new Promise(res => {
    if (!SS) return res(); const u = new SpeechSynthesisUtterance(text), v = pickVoice();
    if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-US';
    u.rate = S.prefs.rate; u.onend = res; u.onerror = res; SS.speak(u);
  });
}
async function playAdds(adds, withPage, n, g) {
  for (const h of adds) {
    if (g !== GEN || !PLAY) return false;
    const url = ADDIDX.has(h.id) ? await addBlob(h.id + (withPage ? 'p' : '')) : null;
    if (g !== GEN || !PLAY) { if (url) URL.revokeObjectURL(url); return false; }
    if (url) { await auOnce(url); URL.revokeObjectURL(url); }
    else await ttsOnce((withPage ? 'Page ' + String(n).toUpperCase() + '. ' : '') + h.text);
  }
  return g === GEN && PLAY;
}
function renderBook() {
  const ch = new Map(BOOK.chapters.map(c => [c[1], c[0]]));
  main.innerHTML = BOOK.pages.map((p, i) => (ch.has(i) ? `<h3 class="ch" id="c${i}">${esc(ch.get(i))}</h3>` : '') + pageHTML(p, i)).join('');
  BOOK.pages.forEach((p, i) => paintHL(i));
}
function logosUrl(code, n) { return BOOK && BOOK.code === code ? logosFor(BOOK, n) : logosFor({code}, n); }
function logosRes(b) {
  if (S.logos[b.code] && S.logos[b.code].v) return S.logos[b.code].v;
  if (b.logos === '') return '';
  return b.logos || ('iv-' + b.code.toLowerCase());
}

// ---------- página atual ----------
let CUR = 0;
function setCur(i, scroll, flash) {
  const old = document.getElementById('p' + CUR); if (old) old.classList.remove('cur');
  const lp = old && old.querySelector('.loop'); if (lp) lp.remove();
  CUR = i;
  const el = document.getElementById('p' + i);
  if (el) { el.classList.add('cur'); if (REP) loopMark(el); if (scroll) el.scrollIntoView({block: flash ? 'center' : 'start'}); }
  const ch = BOOK.chapters.filter(c => c[1] <= i).pop(); if (ch) $('#chap').value = ch[1];
  S.pos[BOOK.code] = {i, n: BOOK.pages[i][0], t: now()}; save(false); syncSoon(30000);
  updPlayer();
}
function loopMark(el) { if (!el.querySelector('.loop')) el.querySelector('.pn').insertAdjacentHTML('beforeend', '<span class="loop">∞</span>'); }

// ---------- leitura em voz alta ----------
let PLAY = false, REP = false, SI = -1, GEN = 0, voices = [], wakeLock = null, sleepT = null, userScroll = 0;
const NOVELTY = /^(albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|ralph|kathy|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley)\b/i;
const vq = v => { const u = (v.voiceURI || '') + ' ' + v.name;
  return /premium/i.test(u) ? 3 : /enhanced|improved/i.test(u) ? 2 : /siri/i.test(u) ? 2 : /compact/i.test(u) ? 0 : 1; };
const vqLabel = v => ['básica', '', 'melhorada', 'premium'][vq(v)];
function loadVoices() {
  voices = SS ? SS.getVoices().filter(v => /^en/i.test(v.lang) && !NOVELTY.test(v.name)) : [];
  const score = v => vq(v) * 10
    + (/ava|zoe|samantha|allison|susan|serena|karen|moira|tessa|kate|fiona|joelle|nicky|evelyn|female|aria|jenny|libby|sonia/i.test(v.name) ? 2 : 0)
    + (/en-US/i.test(v.lang) ? 1 : 0) + (v.localService ? 0.5 : 0);
  voices.sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name));
  // pedido do Josué: só a Samantha (a melhorada primeiro); se o aparelho não tiver, mantém as outras
  const sam = voices.filter(v => /samantha/i.test(v.name)); if (sam.length) { voices = sam; if (!sam.some(v => v.voiceURI === S.prefs.voice)) { S.prefs.voice = sam[0].voiceURI; save(false); } }
  // se a voz escolhida é a básica e existe a melhorada com o mesmo nome, usa a melhorada
  const cur = voices.find(v => v.voiceURI === S.prefs.voice);
  if (cur) { const up = voices.find(v => v.name === cur.name && v.lang === cur.lang && vq(v) > vq(cur)); if (up) { S.prefs.voice = up.voiceURI; save(false); } }
}
if (SS) { loadVoices(); SS.addEventListener && SS.addEventListener('voiceschanged', loadVoices); }
const pickVoice = () => { const list = navigator.onLine ? voices : voices.filter(v => v.localService); return list.find(v => v.voiceURI === S.prefs.voice) || list[0] || null; };

function chunkText(i, s) {
  const [n, w] = BOOK.pages[i];
  if (s === -1) return (S.prefs.readNum ? 'Page ' + String(n).toUpperCase() + '. ' : '') + (S.prefs.readWord && w ? w + '. ' : '');
  if (s >= 0 && s < BOOK.sent[i].length && isCut(BOOK.code, n, s)) return '';
  { const r = replMap(BOOK.code, n)[s]; if (r) return r.text; }
  if (s >= BOOK.sent[i].length) { const ad = pageAdds(BOOK.code, n)[s - BOOK.sent[i].length]; return ad ? ad.text : ''; }
  return BOOK.sent[i][s];
}
function markSent(i, s) {
  document.querySelectorAll('.tx s.now').forEach(e => e.classList.remove('now'));
  if (s < 0) return;
  const e = document.querySelector(`#p${i} s[data-s="${s}"]`);
  if (e) { e.classList.add('now'); if (now() - userScroll > 6000) {
    const r = e.getBoundingClientRect(), top = $('#top').offsetHeight, bot = innerHeight - $('#player').offsetHeight;
    if (r.top < top + 10 || r.bottom > bot - 20) e.scrollIntoView({block: 'center', behavior: 'smooth'}); } }
}
function speakStep() {
  if (!PLAY || !BOOK) return;
  const g = GEN, txt = chunkText(CUR, SI);
  markSent(CUR, SI);
  if (!txt || !txt.trim()) return advance(g);
  if (useLive()) {
    for (let k = 1; k <= 6; k++) { const nx = peekText(CUR, SI + k); if (nx) liveGet(nx); }
    liveSay(txt, g).then(ok => { if (g !== GEN || !PLAY) return; if (ok) advance(g); else { speakNative(txt, g); } });
    return;
  }
  speakNative(txt, g);
}
function peekText(i, s) { const n = BOOK.sent[i].length + pageAdds(BOOK.code, BOOK.pages[i][0]).length; if (s < n) return (chunkText(i, s) || '').trim(); if (REP || i + 1 >= BOOK.pages.length) return ''; return chunkText(i + 1, -1 + (s - n)).trim(); }
function speakNative(txt, g) {
  if (!SS) return advance(g);
  const u = new SpeechSynthesisUtterance(txt);
  const v = pickVoice(); if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-US';
  u.rate = S.prefs.rate;
  u.onend = () => advance(g);
  u.onerror = e => { if (e.error !== 'interrupted' && e.error !== 'canceled') advance(g); };
  SS.speak(u);
}
function advance(g) {
  if (g !== GEN || !PLAY) return;
  SI++;
  if (SI >= BOOK.sent[CUR].length + pageAdds(BOOK.code, BOOK.pages[CUR][0]).length) {
    if (REP) SI = -1;
    else if (CUR + 1 < BOOK.pages.length) { setCur(CUR + 1, false); SI = -1; }
    else { stop(); toast('Fim do livro.'); return; }
    setTimeout(() => { if (g === GEN) { if (hasAudio() && !REP) play(-1); else speakStep(); } }, REP ? 900 : 350);
    return;
  }
  speakStep();
}
// ---------- áudio gravado (voz neural) ----------
const AU = new Audio(); AU.preload = 'auto';
let AUI = -1, curURL = null, PRE = null;
const abase = code => ((INDEX.find(b => b.code === code) || {}).ab || 'audio/');
const hasAudio = () => !!(BOOK && BOOK.audioT && BOOK.pages[CUR] && BOOK.audioT[BOOK.pages[CUR][0]]);
// 'v' muda quando a página é regravada; assim o aparelho troca a gravação antiga que estava guardada
const auUrl = (code, n, T) => `${abase(code)}${code}/${n}.mp3` + (T && T.v ? '?v=' + T.v : '');
async function audioBlob(code, n, T) {
  const url = auUrl(code, n, T);
  try {
    const c = await caches.open('audio-' + code); let r = await c.match(url);
    if (!r) { r = await fetch(url); if (!r.ok) return null; await c.delete(url, {ignoreSearch: true}); c.put(url, r.clone()); }
    return URL.createObjectURL(await r.blob());
  } catch (e) {
    try { const r = await fetch(url); if (r.ok) return URL.createObjectURL(await r.blob()); } catch (e2) {}
    return null;
  }
}
function prefetch(i) {
  if (!BOOK || !BOOK.audioT || i >= BOOK.pages.length) return;
  const n = BOOK.pages[i][0]; if (!BOOK.audioT[n]) return;
  PRE = {code: BOOK.code, i, p: audioBlob(BOOK.code, n, BOOK.audioT[n])};
}
async function auPlay(i, k) {
  const g = ++GEN, n = BOOK.pages[i][0], code = BOOK.code;
  let url = null;
  if (BOOK.audioT[n]) url = (PRE && PRE.i === i && PRE.code === code) ? await PRE.p : await audioBlob(code, n, BOOK.audioT[n]);
  PRE = null;
  if (g !== GEN || !PLAY) { if (url) URL.revokeObjectURL(url); return; }
  if (!url) {
    toast('Gravação indisponível; usando a voz do aparelho.'); return playNative(k);
  }
  if (curURL) URL.revokeObjectURL(curURL); curURL = url; AUI = i;
  AU.src = url; AU.loop = false; AU.playbackRate = S.prefs.rate; AU.preservesPitch = true;
  const T = BOOK.audioT[n];
  if (k >= 0 && T && T.t[k + 1] != null) AU.addEventListener('loadedmetadata', () => { AU.currentTime = T.t[k + 1]; }, {once: true});
  try { await AU.play(); } catch (e) { PLAY = false; updPlayer(); toast('Toque em ▶ para tocar.'); return; }
  mediaMeta(n); prefetch(i + 1);
}
AU.addEventListener('ended', async () => {
  if (ADDP) return;
  if (HLM) { if (PLAY) hlDone(); return; }
  if (!PLAY || !hasAudio()) return;
  pageEnd();
});
async function pageEnd() {
  const g = GEN, adds = pageAdds(BOOK.code, BOOK.pages[CUR][0]);
  if (adds.length && !(await playAdds(adds, false, 0, g))) return;
  if (g !== GEN || !PLAY) return;
  if (REP) return auPlay(CUR, -1);
  if (CUR + 1 < BOOK.pages.length) { setCur(CUR + 1, false); play(-1); } else { stop(); toast('Fim do livro.'); }
}
let REPL = false;
async function doRepl(s, h) {
  if (REPL) return; REPL = true;
  const g = ++GEN; AU.pause();
  const ok = await playAdds([h], false, 0, g); REPL = false;
  if (!ok) return;
  if (s + 1 < BOOK.sent[CUR].length) auPlay(CUR, s + 1); else pageEnd();
}
AU.addEventListener('timeupdate', () => {
  if (ADDP) return;
  if (HLM) return hlTick();
  if (!hasAudio() || AUI !== CUR) return;
  const T = BOOK.audioT[BOOK.pages[CUR][0]]; if (!T) return;
  let k = 0; while (k + 1 < T.t.length && T.t[k + 1] <= AU.currentTime + 0.05) k++;
  const s = k - 1;
  if (PLAY && s >= 0 && s < BOOK.sent[CUR].length && isCut(BOOK.code, BOOK.pages[CUR][0], s)) {
    // pula a frase apagada: vai para o começo da próxima frase não apagada (ou para o fim da página)
    let j = s + 1; while (j < BOOK.sent[CUR].length && isCut(BOOK.code, BOOK.pages[CUR][0], j)) j++;
    const to = T.t[j + 1]; if (to != null) AU.currentTime = to; else if (AU.duration) AU.currentTime = AU.duration; return;
  }
  if (PLAY && s >= 0) { const r = replMap(BOOK.code, BOOK.pages[CUR][0])[s]; if (r) { markSent.last = s; return doRepl(s, r); } }
  if (s !== markSent.last) { markSent.last = s; if (T.t.length - 1 === BOOK.sent[CUR].length) markSent(CUR, s); }
});
function mediaMeta(n) {
  if (!('mediaSession' in navigator)) return;
  try { navigator.mediaSession.metadata = new MediaMetadata({title: 'Page ' + n, artist: BOOK.title, album: 'Ouvir Resumos',
    artwork: [{src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png'}]}); } catch (e) {}
}
if ('mediaSession' in navigator) {
  const ms = navigator.mediaSession, h = (a, f) => { try { ms.setActionHandler(a, f); } catch (e) {} };
  h('play', () => { if (!PLAY) { if (TAB === 'sup' && !BOOK) supPlay(SUP_INDEX); else $('#play').click(); } });
  h('pause', () => { if (PLAY) stop(); });
  h('nexttrack', () => jump(1));
  h('previoustrack', () => jump(-1));
}

function play(fromSent) {
  if (hasAudio()) {
    if (SS) SS.cancel(); AU.pause();
    PLAY = true; SI = fromSent != null ? fromSent : -1; setCur(CUR, false); updPlayer();
    return auPlay(CUR, SI);
  }
  return playNative(fromSent);
}
function playNative(fromSent) {
  AU.pause(); AUI = -1;
  if (!SS && !useLive()) return toast('Este navegador não tem voz.');
  unlockAU(); GEN++; if (SS) SS.cancel(); PLAY = true;
  SI = fromSent != null ? fromSent : -1;
  setCur(CUR, false); keepAwake(true); updPlayer();
  speakStep();
}
function stop() { SUPP = false; GEN++; PLAY = false; if (SUP_CANCEL) SUP_CANCEL(); AU.pause(); if (SS) SS.cancel(); markSent(-1, -1); document.querySelectorAll('.sup.now').forEach(el => el.classList.remove('now')); keepAwake(false); updPlayer(); supBtn(); }
function stopIfLeaving(code) { if (PLAY && (!BOOK || BOOK.code !== code)) stop(); }
function jump(d) {
  if (HLM) return hlGo(HLM.k + d);
  if (!BOOK) return;
  const i = Math.max(0, Math.min(BOOK.pages.length - 1, CUR + d));
  setCur(i, true); if (PLAY) play(-1);
}
async function keepAwake(on) {
  try {
    if (on && S.prefs.wake && 'wakeLock' in navigator) { if (!wakeLock) wakeLock = await navigator.wakeLock.request('screen'); }
    else if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch (e) { wakeLock = null; }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (wakeLock) wakeLock = null;
  if (PLAY && !SUPP && !hasAudio() && !HLM) { keepAwake(true); if (!useLive() && SS && !SS.speaking) { GEN++; SS.cancel(); speakStep(); } }
  syncSoon(500);
});
function updPlayer() {
  if (HLM) {
    const it = HLM.list[HLM.k];
    $('#play').textContent = PLAY ? '❚❚' : '▶'; $('#play').setAttribute('aria-label', PLAY ? 'Pausar' : 'Tocar');
    $('#rep').classList.toggle('on', REP); $('#rate').textContent = String(+S.prefs.rate.toFixed(2)) + '×';
    $('#nowpg').textContent = it ? `Destaque ${HLM.k + 1} de ${HLM.list.length} · pág. ${it.n}` + (REP ? ' · repetindo' : '') : '';
    $('#nowbk').textContent = it ? it.b.title : ''; return;
  }
  if (!BOOK) return;
  $('#play').textContent = PLAY ? '❚❚' : '▶'; $('#play').setAttribute('aria-label', PLAY ? 'Pausar' : 'Tocar');
  $('#rep').classList.toggle('on', REP);
  $('#rate').textContent = String(+S.prefs.rate.toFixed(2)) + '×';
  $('#nowpg').textContent = 'Página ' + BOOK.pages[CUR][0] + (REP ? ' · repetindo' : '');
  $('#nowbk').textContent = BOOK.title;
}

// ---------- destaques ----------
function textOffset(root, node, off) {
  const r = document.createRange(); r.setStart(root, 0); r.setEnd(node, off); return r.toString().length;
}
function paintHL(i) {
  const tx = document.querySelector(`#p${i} .tx`); if (!tx) return;
  const n = BOOK.pages[i][0];
  const list = Object.values(S.hl).filter(h => !h.del && !h.ad && h.book === BOOK.code && h.page === n);
  if (!list.length) return;
  const full = tx.textContent;
  for (const h of list) {
    let a = h.a, b = h.b;
    if (full.slice(a, b) !== h.text) { a = full.indexOf(h.text); b = a + h.text.length; }
    if (a < 0) continue;
    wrapRange(tx, a, b, h);
  }
}
function wrapRange(root, a, b, h) {
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let pos = 0; const parts = [];
  for (let t; (t = walk.nextNode());) {
    const L = t.data.length, s = Math.max(a, pos), e = Math.min(b, pos + L);
    if (s < e) parts.push([t, s - pos, e - pos]);
    pos += L; if (pos >= b) break;
  }
  for (const [t, s, e] of parts) {
    const r = document.createRange(); r.setStart(t, s); r.setEnd(t, e);
    const m = document.createElement('mark'); m.className = h.c; m.dataset.id = h.id;
    try { r.surroundContents(m); } catch (err) {}
  }
}
function repaint(i) {
  const el = document.getElementById('p' + i); if (!el) return;
  const tmp = document.createElement('div'); tmp.innerHTML = pageHTML(BOOK.pages[i], i);
  el.replaceWith(tmp.firstElementChild); paintHL(i);
  if (i === CUR) { document.getElementById('p' + i).classList.add('cur'); if (REP) loopMark(document.getElementById('p' + i)); }
}
let SEL = null;
document.addEventListener('selectionchange', () => {
  const s = getSelection();
  if (!s.rangeCount || s.isCollapsed) { SEL = null; $('#selbar').hidden = true; return; }
  if (!BOOK) {
    // fora do livro (aba Destaques ou "Ouvir destaques"): só dá para mandar para o Supra sumo
    const r = s.getRangeAt(0), el = r.commonAncestorContainer.nodeType === 3 ? r.commonAncestorContainer.parentElement : r.commonAncestorContainer;
    const it = el.closest && el.closest('[data-sb]'); const text = s.toString().replace(/\s+/g, ' ').trim();
    if (!it || !text) { SEL = null; $('#selbar').hidden = true; return; }
    SEL = {sup: 1, book: it.dataset.sb, page: it.dataset.sp, text, context: it.querySelector('mark')?.textContent || text}; $('#selbar').classList.add('only'); $('#selbar').hidden = false; return;
  }
  $('#selbar').classList.remove('only');
  const r = s.getRangeAt(0);
  const tx = (r.startContainer.parentElement || r.startContainer).closest && (r.startContainer.nodeType === 3 ? r.startContainer.parentElement : r.startContainer).closest('.tx');
  const tx2 = (r.endContainer.nodeType === 3 ? r.endContainer.parentElement : r.endContainer).closest('.tx');
  if (!tx || tx !== tx2) { SEL = null; $('#selbar').hidden = true; return; }
  const a = textOffset(tx, r.startContainer, r.startOffset), b = textOffset(tx, r.endContainer, r.endOffset);
  const i = +tx.parentElement.dataset.i;
  SEL = {i, a, b, text: tx.textContent.slice(a, b), ss: [...tx.querySelectorAll('s[data-s]:not(.cut):not(.rp)')].filter(el => r.intersectsNode(el)).map(el => +el.dataset.s)};
  $('#selbar').hidden = !SEL.text.trim();
});
$('#selbar').addEventListener('click', e => {
  if (e.target.closest('#supbtn') && SEL) {
    const current = SEL, text = current.text.replace(/\s+/g, ' ').trim();
    if (!text) return;
    getSelection().removeAllRanges(); $('#selbar').hidden = true;
    if (!current.sup && BOOK) return pageSup(current.i, text);
    const h = allBooks().find(x => x.code === current.book);
    return supComposer({book: current.book, title: h ? h.title : current.book, page: current.page, source:'destaque'}, current.context || text, text);
  }
  if (e.target.closest('#cutbtn') && SEL) {
    const {i, ss} = SEL, n = BOOK.pages[i][0]; if (!ss.length) return toast('Selecione a frase que quer apagar.');
    ss.forEach(k => { S.cut[cutKey(BOOK.code, n, k)] = {v: 1, t: now()}; });
    save(); getSelection().removeAllRanges(); $('#selbar').hidden = true; repaint(i);
    toast(ss.length > 1 ? ss.length + ' frases apagadas. Para trazer de volta: ⚙︎ › Frases apagadas.' : 'Frase apagada. Para trazer de volta: ⚙︎ › Frases apagadas.', 3500); return;
  }
  const c = e.target.dataset.c; if (!c || !SEL) return;
  let {i, a, b, text} = SEL;
  while (text.startsWith(' ')) { text = text.slice(1); a++; } while (text.endsWith(' ')) { text = text.slice(0, -1); b--; }
  const id = 'h' + now().toString(36) + Math.random().toString(36).slice(2, 6);
  S.hl[id] = {id, book: BOOK.code, title: BOOK.title, page: BOOK.pages[i][0], a, b, text, c, t: now(), u: now()};
  save(); getSelection().removeAllRanges(); $('#selbar').hidden = true; repaint(i);
});
function hlMenu(id) {
  const h = S.hl[id]; if (!h) return;
  sheet(`<h3>Destaque · pág. ${esc(h.page)}</h3><p class="hl" style="cursor:default">${esc(h.text)}</p>
    <div class="row">${['y', 'g', 'b', 'p'].map(c => `<button class="sw ${c}" data-hc="${c}" aria-label="Cor"></button>`).join('')}</div>
    <div class="row"><button class="btn" data-hdel="${esc(id)}">Remover destaque</button><button class="btn" data-close>Fechar</button></div>`);
  $('#sheetin').onclick = e => {
    const t = e.target;
    if (t.dataset.hc) { h.c = t.dataset.hc; h.u = now(); save(); closeSheet(); refreshHL(h); }
    else if (t.dataset.hdel) { h.del = 1; h.u = now(); save(); closeSheet(); refreshHL(h); }
    else if ('close' in t.dataset) closeSheet();
  };
}
function refreshHL(h) {
  if (BOOK && BOOK.code === h.book) { const i = BOOK.pages.findIndex(p => p[0] === h.page); if (i >= 0) repaint(i); }
  else if (TAB === 'hl' && !BOOK) showHighlights();
}
// ---------- Supra sumo: seleção múltipla, player fixo e grupos por livro/página ----------
let SUPP = false, SUP_INDEX = 0, SUP_CURRENT = null, SUP_CANCEL = null;
const supPage = page => String(page).trim();
const supKey = h => JSON.stringify([h.book, supPage(h.page)]);
const supList = () => {
  const order = new Map(allBooks().map((b, i) => [b.code, i]));
  return Object.values(S.sup).filter(h => h && !h.del).sort((a, b) =>
    (order.get(a.book) ?? 1e9) - (order.get(b.book) ?? 1e9) ||
    String(a.book).localeCompare(String(b.book)) ||
    supPage(a.page).localeCompare(supPage(b.page), undefined, {numeric: true}) ||
    (a.t || 0) - (b.t || 0) || String(a.id).localeCompare(String(b.id)));
};
const supId = () => 's' + now().toString(36) + Math.random().toString(36).slice(2, 9);
function supBtn() {
  const dock = $('#supdock'), btn = $('#supall'); if (!dock || !btn) return;
  const active = TAB === 'sup' && !BOOK && !HLM, L = supList(), h = SUP_CURRENT;
  dock.hidden = !active || !L.length;
  btn.textContent = SUPP ? '■ Parar' : '▶ Ouvir Supra sumo';
  $('#supstatus').textContent = SUPP && h ? (h.title || h.book) + ' · pág. ' + h.page + ' · ' + (SUP_INDEX + 1) + '/' + L.length : L.length + (L.length === 1 ? ' item' : ' itens');
  $('#supprev').disabled = !L.length || SUP_INDEX <= 0;
  $('#supnext').disabled = !L.length || SUP_INDEX >= L.length - 1;
}
function showSupra() {
  const L = supList(), groups = new Map(); SUP_INDEX=Math.max(0,Math.min(SUP_INDEX,L.length-1));
  if (!L.length) { main.innerHTML = '<p class="empty">Nada aqui ainda. Em qualquer página do livro, toque em ★ Supra, escolha as palavras e salve.</p>'; supBtn(); return; }
  L.forEach((h, k) => {
    if (!groups.has(h.book)) groups.set(h.book, new Map());
    const g = groups.get(h.book), p = supPage(h.page);
    if (!g.has(p)) g.set(p, []); g.get(p).push([h, k]);
  });
  main.innerHTML = [...groups].map(([book, pages]) => {
    const h0 = pages.values().next().value[0][0];
    return '<section class="supbook"><h2 class="hh">' + esc(h0.title || book) + '</h2>' +
      [...pages].map(([page, items]) => '<section class="suppage"><div class="suppage-head"><strong>Página ' + esc(page) + '</strong>' + paoHTML(page) +
        (items.length > 1 ? '<button class="pill" data-supmerge="' + esc(items[0][0].id) + '">Unir itens</button>' : '') +
        '<button class="pill" data-supgo="' + esc(items[0][0].id) + '">Abrir página</button></div>' +
        items.map(([h,k]) => '<div class="hl sup' + (SUPP && SUP_CURRENT?.id === h.id ? ' now' : '') + '" id="su' + k + '" data-supk="' + k + '">' +
          '<div class="sup-row"><small>' + (h.source === 'original' ? 'Original' : h.source === 'resumo' ? 'Resumo' : h.source === 'destaque' ? 'Destaque' : 'Supra sumo') + '</small><span class="sup-spacer"></span>' +
          '<button class="pill" data-supedit="' + esc(h.id) + '" aria-label="Editar Supra sumo">Editar</button><button class="supx" data-supx="' + esc(h.id) + '" aria-label="Tirar">✕</button></div><b>' + esc(h.text) + '</b></div>').join('') + '</section>').join('') + '</section>';
  }).join('');
  supBtn();
}
function supSpeech(text, g) {
  const valid = () => g === GEN && PLAY && SUPP;
  const native = () => new Promise(resolve => {
    if (!SS || !valid()) return resolve();
    const u = new SpeechSynthesisUtterance(text), v = pickVoice(); if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-US';
    u.rate = S.prefs.rate;
    const done = () => { if (SUP_CANCEL === done) SUP_CANCEL = null; u.onend = u.onerror = null; resolve(); };
    SUP_CANCEL = done; u.onend = u.onerror = done; SS.speak(u);
  });
  if (!useLive()) return native();
  return liveGet(text).then(url => {
    if (!valid()) return;
    if (!url) return native();
    return new Promise(resolve => {
      const done = () => { AU.removeEventListener('ended', done); AU.removeEventListener('error', done); if (SUP_CANCEL === done) SUP_CANCEL = null; ADDP = false; resolve(); };
      SUP_CANCEL = done; ADDP = true; HURL = null; AU.loop = false; AU.src = url; AU.playbackRate = S.prefs.rate; AU.preservesPitch = true; AUI = -1;
      AU.addEventListener('ended', done); AU.addEventListener('error', done); AU.play().catch(done);
    });
  }).catch(() => valid() ? native() : undefined);
}
async function supPlay(k0) {
  stop(); const L = supList(); if (!L.length) return;
  k0 = Math.max(0, Math.min(L.length - 1, Number(k0) || 0));
  PLAY = true; SUPP = true; const g = GEN; keepAwake(true); unlockAU();
  for (let k = k0; k < L.length; k++) {
    if (g !== GEN || !PLAY) break;
    SUP_INDEX = k; SUP_CURRENT = L[k]; supBtn();
    document.querySelectorAll('.sup.now').forEach(e => e.classList.remove('now'));
    const el = document.getElementById('su' + k); if (el) { el.classList.add('now'); el.scrollIntoView({block:'center', behavior:'smooth'}); }
    const h = L[k]; await supSpeech('Page ' + String(h.page).toUpperCase() + '. ' + h.text, g);
    if (g !== GEN || !PLAY) break; await new Promise(r => setTimeout(r, 700));
  }
  if (g === GEN) { stop(); SUP_INDEX = 0; SUP_CURRENT = null; supBtn(); }
}
function supSave(ctx, text, old, extra = {}) {
  const id = old ? old.id : supId(), t = now();
  S.sup[id] = Object.assign({}, old || {}, ctx, extra, {id, page: isNaN(+ctx.page) ? ctx.page : +ctx.page, text, t: old ? old.t : t, u:t});
  save(); return id;
}
function supComposer(ctx, raw, initial = '') {
  if (PLAY) stop();
  const words = String(raw || '').trim().split(/\s+/).filter(Boolean), sel = new Set();
  if (!words.length) return toast('Não há texto para selecionar.');
  if (initial) {
    const want = initial.trim().split(/\s+/), at = words.findIndex((_, k) => want.every((w, j) => words[k+j] === w));
    if (at >= 0) want.forEach((_, j) => sel.add(at+j));
  }
  sheet('<h3>Supra sumo · pág. ' + esc(ctx.page) + '</h3><p class="note">Toque em qualquer palavra, mesmo distante das outras. A seleção só será salva quando você confirmar.</p>' +
    '<div class="wchips sup-chips">' + words.map((w,k) => '<button class="wc' + (sel.has(k) ? ' on' : '') + '" aria-pressed="' + sel.has(k) + '" data-wk="' + k + '">' + esc(w) + '</button>').join(' ') + '</div>' +
    '<div class="sup-compose-foot"><div id="wprev" aria-live="polite"></div><div class="row"><button class="btn pri" id="wsave">Salvar novo</button><button class="btn" id="wclear">Limpar</button><button class="btn" data-close>Fechar</button></div></div>');
  const prev = () => { $('#wprev').textContent = [...sel].sort((a,b) => a-b).map(k => words[k]).join(' ') || 'Nenhuma palavra selecionada'; $('#wsave').disabled = !sel.size; };
  prev();
  $('#sheetin').onclick = e => {
    const t = e.target.closest('button'); if (!t) return;
    if ('close' in t.dataset) return closeSheet();
    if (t.dataset.wk != null) { const k = +t.dataset.wk; sel.has(k) ? sel.delete(k) : sel.add(k); t.classList.toggle('on',sel.has(k)); t.setAttribute('aria-pressed', String(sel.has(k))); prev(); return; }
    if (t.id === 'wclear') { sel.clear(); $('#sheetin').querySelectorAll('.wc.on').forEach(el => {el.classList.remove('on'); el.setAttribute('aria-pressed','false');}); prev(); return; }
    if (t.id === 'wsave' && sel.size) {
      const w = [...sel].sort((a,b) => a-b), text = w.map(k => words[k]).join(' ').trim();
      supSave(ctx,text,null,{w}); closeSheet(); if (TAB === 'sup' && !BOOK) showSupra(); toast('Supra sumo salvo. Você pode criar outro da mesma página.');
    }
  };
}
function pageSup(i, initial = '') {
  if (!BOOK || !BOOK.pages[i]) return;
  const tx = document.querySelector('#p' + i + ' .tx');
  const copy = tx?.cloneNode(true); copy?.querySelectorAll('.cut,.rp').forEach(e => e.remove());
  const raw = copy ? copy.textContent : BOOK.pages[i][2];
  supComposer({book:BOOK.code,title:BOOK.title,page:BOOK.pages[i][0],source:'resumo'},raw,initial);
}
function originalSup(ctx, url) {
  if (PLAY) stop();
  sheet('<h3>Texto original · pág. ' + esc(ctx.page) + '</h3><p class="note">Abra o original, copie o texto e cole abaixo. Só as palavras escolhidas serão guardadas.</p>' +
    (url ? '<p><a class="btn" target="_blank" rel="noopener" href="' + esc(url) + '">Abrir texto original ↗</a></p>' : '') +
    '<label for="sup-original-text">Texto da página</label><textarea id="sup-original-text" placeholder="Cole o texto original aqui"></textarea><div class="row"><button class="btn pri" id="sup-original-choose">Escolher palavras</button><button class="btn" data-close>Fechar</button></div>');
  $('#sheetin').onclick = e => { const t=e.target; if ('close' in t.dataset) return closeSheet(); if (t.id === 'sup-original-choose') { const text=$('#sup-original-text').value.trim(); if (!text) return toast('Cole o texto da página.'); supComposer({...ctx,source:'original'},text); } };
}
function supWords(hid) {
  const h = S.hl[hid]; if (!h || h.del) return;
  supComposer({book:h.book,title:h.title || h.book,page:h.page,source:'destaque',hid},h.text);
}
function supEdit(id) {
  const h = S.sup[id]; if (!h || h.del) return;
  if (SUPP) stop();
  sheet('<h3>Editar Supra sumo · pág. ' + esc(h.page) + '</h3><label for="sup-edit-text">Palavras</label><textarea id="sup-edit-text">' + esc(h.text) + '</textarea><div class="row"><button class="btn pri" id="sup-edit-save">Salvar alterações</button><button class="btn" data-close>Cancelar</button></div>');
  $('#sheetin').onclick = e => { const t=e.target; if ('close' in t.dataset) return closeSheet(); if (t.id === 'sup-edit-save') { const text=$('#sup-edit-text').value.trim(); if (!text) return toast('Digite as palavras.'); supSave(h,text,h,{w:null}); closeSheet(); showSupra(); } };
}
function supMerge(id) {
  const h=S.sup[id]; if (!h || h.del) return;
  if (SUPP) stop();
  const items=supList().filter(x => supKey(x)===supKey(h));
  sheet('<h3>Unir itens · pág. ' + esc(h.page) + '</h3><p class="note">Marque apenas os itens que devem virar um só. Os outros continuarão separados.</p>' +
    items.map(x => '<label class="sup-merge-line"><input type="checkbox" data-merge-id="' + esc(x.id) + '"> ' + esc(x.text) + '</label>').join('') +
    '<label for="sup-merge-text">Resultado (editável)</label><textarea id="sup-merge-text"></textarea><div class="row"><button class="btn pri" id="sup-merge-save">Unir selecionados</button><button class="btn" data-close>Cancelar</button></div>');
  const selected=()=>items.filter(x => [...$('#sheetin').querySelectorAll('[data-merge-id]:checked')].some(e=>e.dataset.mergeId===x.id));
  $('#sheetin').onchange = e => { if (e.target.matches('[data-merge-id]')) $('#sup-merge-text').value=selected().map(x=>x.text).join(' '); };
  $('#sheetin').onclick = e => { const t=e.target; if ('close' in t.dataset) return closeSheet(); if (t.id === 'sup-merge-save') {
    const picked=selected(), text=$('#sup-merge-text').value.trim(); if (picked.length<2 || !text) return toast('Marque pelo menos dois itens.');
    const first=picked[0], time=now(), newId=supId();
    S.sup[newId]={id:newId,book:first.book,title:first.title,page:first.page,text,source:picked.every(x=>x.source===first.source)?first.source:'',t:first.t,u:time,mergedFrom:picked.map(x=>x.id)};
    picked.forEach(x=>{x.del=1;x.u=time;}); save(); closeSheet(); showSupra(); toast('Itens unidos. Os demais foram preservados.');
  } };
}
function showHighlights() {
  const all = Object.values(S.hl).filter(h => !h.del).sort((a, b) => b.t - a.t);
  if (!all.length) { main.innerHTML = '<p class="empty">Nenhum destaque ainda. Dentro de um livro, segure o dedo sobre o texto, selecione e escolha uma cor.</p>'; return; }
  const by = {}; all.forEach(h => (by[h.book] = by[h.book] || []).push(h));
  main.innerHTML = `<div class="add" style="margin:4px 0 8px"><button class="btn pri" data-hlplay="">▶ Ouvir todos os meus destaques</button></div>` +
    Object.entries(by).map(([code, hs]) => `<div class="sec"><h2 class="hh"><span>${esc(hs[0].title || code)} · ${hs.length}</span><button class="pill" data-hlplay="${esc(code)}">▶ Ouvir</button></h2>` +
    hs.map(h => `<div class="hl" data-go="${esc(h.book)}" data-pg="${h.page}" data-sb="${esc(h.book)}" data-sp="${esc(h.page)}">${paoHTML(h.page)}<small>Página ${esc(h.page)} <button class="supw" data-supw="${esc(h.id)}" aria-label="Escolher palavras para o Supra sumo">★ palavras</button><button class="supw" data-original-h="${esc(h.id)}">Original</button></small><mark class="${esc(h.c)}">${esc(h.text)}</mark></div>`).join('') + '</div>').join('');
}

// ---------- ouvir só os destaques ----------
let HLM = null;
const BC = {};
async function bookFull(code) {
  if (BC[code]) return BC[code];
  const b = await loadBook(code); if (!b) return null;
  b.sent = b.pages.map(p => sentences(p[2])); b.audioT = await loadTimings(code);
  return (BC[code] = b);
}
function hlSentences(b, i, h) {
  const ss = b.sent[i], full = ss.join(' ');
  let a = h.a, z = h.b;
  if (full.slice(a, z) !== h.text) { a = full.indexOf(h.text); z = a + h.text.length; }
  if (a < 0) return null;
  let pos = 0, k0 = -1, k1 = -1;
  ss.forEach((s, k) => { const e = pos + s.length; if (e > a && pos < z) { if (k0 < 0) k0 = k; k1 = k; } pos = e + 1; });
  return k0 < 0 ? null : [k0, k1];
}
async function startHL(code) {
  const hs = Object.values(S.hl).filter(h => !h.del && (!code || h.book === code));
  if (!hs.length) return toast('Nenhum destaque' + (code ? ' neste livro.' : '.'));
  stop(); toast('Preparando seus destaques…', 1500);
  const order = new Map(allBooks().map((b, i) => [b.code, i])), list = [];
  hs.sort((x, y) => (order.get(x.book) ?? 1e9) - (order.get(y.book) ?? 1e9) || (x.t - y.t));
  for (const h of hs) {
    let b; try { b = await bookFull(h.book); } catch (e) { b = null; } if (!b) continue;
    const i = b.pages.findIndex(p => p[0] === h.page); if (i < 0) continue;
    if (h.ad) { list.push({h, b, i, n: h.page, w: b.pages[i][1], ad: true}); continue; }
    const r = hlSentences(b, i, h); if (!r) continue;
    list.push({h, b, i, n: h.page, w: b.pages[i][1], r});
  }
  list.sort((x, y) => (order.get(x.b.code) ?? 1e9) - (order.get(y.b.code) ?? 1e9) || x.i - y.i || ((x.h.a < 0 ? 1e9 : x.h.a) - (y.h.a < 0 ? 1e9 : y.h.a)));
  if (!list.length) return toast('Não achei o texto dos destaques.');
  BOOK = null; HLM = {list, k: 0, code}; REP = false;
  $('#back').hidden = false; $('#tabs').hidden = true; $('#bookbar').hidden = true; showPhoto(null);
  $('#ttl').textContent = code ? 'Destaques · ' + list[0].b.title : 'Meus destaques';
  main.innerHTML = list.map((it, k) => `<div class="pg" id="h${k}" data-hk="${k}" data-sb="${esc(it.b.code)}" data-sp="${esc(it.n)}">
    <div class="pn"><a href="${esc(logosFor(it.b, it.n) || '#')}" target="_blank" rel="noopener"${logosFor(it.b, it.n) ? '' : ' data-nolink="1"'}>${it.n}</a>${S.prefs.showWord && it.w ? `<i>${esc(it.w)}</i>` : ''}${paoHTML(it.n)}<button class="supw" data-supw="${esc(it.h.id)}">★ Supra</button><button class="supw" data-original-h="${esc(it.h.id)}">Original</button></div>
    <div class="tx">${code ? '' : `<small class="hb">${esc(it.b.title)}</small>`}<mark class="${esc(it.h.c)}">${esc(it.h.text)}</mark></div></div>`).join('');
  window.scrollTo(0, 0);
  $('#player').hidden = false; updPlayer(); hlGo(0);
}
function logosFor(b, n) {
  const res = logosRes(b); if (!res) return '';
  return S.prefs.link === 'logos' ? `https://ref.ly/logosres/${encodeURIComponent(res)}?ref=Page.p+${n}` : `https://biblia.com/books/${encodeURIComponent(res)}/Page.p_${n}`;
}
function hlMarkCur(k) {
  document.querySelectorAll('#main .pg.cur').forEach(e => e.classList.remove('cur'));
  const el = document.getElementById('h' + k);
  if (el) { el.classList.add('cur'); if (now() - userScroll > 6000) el.scrollIntoView({block: 'center', behavior: 'smooth'}); }
}
function hlSegs(it) {
  const T = it.b.audioT && it.b.audioT[it.n];
  if (!T || T.t.length - 1 !== it.b.sent[it.i].length) return null;
  const end = j => (T.t[j] != null ? T.t[j] - 0.12 : T.d);
  const segs = [];
  if (S.prefs.readNum) segs.push([T.t[0], end(1)]);
  segs.push([T.t[it.r[0] + 1], end(it.r[1] + 2)]);
  return segs;
}
let HSEG = null, HJ = 0, HURL = null;
async function hlGo(k) {
  if (!HLM) return;
  if (k < 0 || k >= HLM.list.length) { if (k >= HLM.list.length) { stop(); toast('Fim dos destaques.'); } return; }
  HLM.k = k; hlMarkCur(k); PLAY = true; updPlayer();
  const g = ++GEN, it = HLM.list[k];
  AU.pause(); if (SS) SS.cancel();
  if (it.ad) { HSEG = null; HURL = null; if (await playAdds([it.h], S.prefs.readNum, it.n, g)) setTimeout(() => g === GEN && hlDone(), 500); return; }
  const segs = hlSegs(it);
  if (segs) {
    if (!(HURL && HURL.key === it.b.code + it.n)) {
      const url = await audioBlob(it.b.code, it.n, it.b.audioT[it.n]);
      if (g !== GEN) { if (url) URL.revokeObjectURL(url); return; }
      if (url) { if (HURL) URL.revokeObjectURL(HURL.url); HURL = {key: it.b.code + it.n, url}; AU.src = url; AUI = -1; }
      else return hlSpeak(it, g);
    }
    HSEG = segs; HJ = 0; AU.loop = false; AU.playbackRate = S.prefs.rate; AU.preservesPitch = true;
    const seek = () => { AU.currentTime = segs[0][0]; };
    if (AU.readyState >= 1) seek(); else AU.addEventListener('loadedmetadata', seek, {once: true});
    try { await AU.play(); } catch (e) { PLAY = false; updPlayer(); toast('Toque em ▶ para tocar.'); return; }
    try { navigator.mediaSession.metadata = new MediaMetadata({title: 'Page ' + it.n, artist: it.b.title, album: 'Meus destaques', artwork: [{src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png'}]}); } catch (e) {}
  } else hlSpeak(it, g);
}
function hlSpeak(it, g) {
  HSEG = null;
  if (useLive()) { const txt = (S.prefs.readNum ? 'Page ' + String(it.n).toUpperCase() + '. ' : '') + it.b.sent[it.i].slice(it.r[0], it.r[1] + 1).join(' ');
    keepAwake(true); ttsOnce(txt).then(() => { if (g === GEN && PLAY) setTimeout(() => g === GEN && hlDone(), 500); }); return; }
  if (!SS) return toast('Sem voz neste aparelho.');
  const txt = (S.prefs.readNum ? 'Page ' + String(it.n).toUpperCase() + '. ' : '') + it.b.sent[it.i].slice(it.r[0], it.r[1] + 1).join(' ');
  const u = new SpeechSynthesisUtterance(txt), v = pickVoice(); if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-US';
  u.rate = S.prefs.rate; u.onend = () => { if (g === GEN && PLAY) setTimeout(() => g === GEN && hlDone(), 500); };
  keepAwake(true); SS.speak(u);
}
function hlTick() {
  if (!PLAY || !HSEG) return;
  if (AU.currentTime >= HSEG[HJ][1]) {
    if (HJ + 1 < HSEG.length) { HJ++; AU.currentTime = HSEG[HJ][0]; }
    else { AU.pause(); HSEG = null; const g = GEN; setTimeout(() => g === GEN && hlDone(), 600); }
  }
}
function hlDone() {
  if (!HLM || !PLAY) return;
  if (REP) return hlGo(HLM.k);
  hlGo(HLM.k + 1);
}
function hlResume() {
  if (HSEG && AU.src && AU.currentTime > 0 && AU.currentTime < HSEG[HSEG.length - 1][1]) { PLAY = true; GEN++; AU.play().catch(() => {}); updPlayer(); }
  else hlGo(HLM.k);
}

// ---------- folha de ajustes ----------
function sheet(html) { $('#sheetin').innerHTML = html; $('#sheet').hidden = false; $('#sheetin').onclick = null; $('#sheetin').onchange = null; }
function closeSheet() { $('#sheet').hidden = true; }
$('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') closeSheet(); });
// ---------- foto de memorização (uma por livro, fica fixa no alto) ----------
let PURL = [];
async function showPhoto(code) {
  const box = $('#photo'); PURL.forEach(u => URL.revokeObjectURL(u)); PURL = [];
  if (!code) { box.hidden = true; box.innerHTML = ''; return; }
  let pic = null; try { pic = await picGet(code); } catch (e) {}
  if (!BOOK || BOOK.code !== code) return;
  box.hidden = false; box.dataset.code = code;
  if (!pic) { box.className = 'empty'; box.innerHTML = '<button class="add" id="ph-add">＋ Foto para memorizar este livro</button>'; return; }
  const u1 = URL.createObjectURL(pic.orig), u2 = pic.draw ? URL.createObjectURL(pic.draw) : null; PURL = [u1, u2].filter(Boolean);
  box.className = ''; if (box.zoomReset) setTimeout(box.zoomReset);
  box.innerHTML = `<div class="pz"><img class="ph" src="${u1}" alt="">${u2 ? `<img class="ph" src="${u2}" alt="">` : ''}</div>
    <div class="pbtn"><button id="ph-paint" aria-label="Pintar na foto">✎ Pintar</button><button id="ph-swap" aria-label="Trocar foto">Trocar</button></div>`;
}
function shrinkImage(file, max = 1600) {
  return new Promise((res, rej) => {
    const u = URL.createObjectURL(file), im = new Image();
    im.onload = () => { const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
      c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
      c.toBlob(b => b ? res({b, w: c.width, h: c.height}) : rej(), 'image/jpeg', 0.87); };
    im.onerror = () => { URL.revokeObjectURL(u); rej(); }; im.src = u;
  });
}
// zoom com dois dedos (e arrastar) só dentro da foto; o texto não mexe. Dois toques voltam ao normal.
function attachZoom(box, onTap) {
  const P = new Map(); let z = {s: 1, x: 0, y: 0}, g = null, tap = null, lastTap = 0;
  const inner = () => box.querySelector('.pz');
  const apply = () => { const el = inner(); if (el) el.style.transform = `translate(${z.x}px,${z.y}px) scale(${z.s})`; };
  box.zoomReset = () => { z = {s: 1, x: 0, y: 0}; apply(); };
  const clamp = () => { z.s = Math.min(6, Math.max(1, z.s)); const w = box.clientWidth, h = box.clientHeight;
    const mx = (z.s - 1) * w / 2, my = (z.s - 1) * h / 2; z.x = Math.min(mx, Math.max(-mx, z.x)); z.y = Math.min(my, Math.max(-my, z.y)); };
  const st = () => { const v = [...P.values()]; if (v.length >= 2) { const [a, b] = v; g = {d: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, z: Object.assign({}, z)}; }
    else if (v.length === 1) g = {px: v[0].x, py: v[0].y, z: Object.assign({}, z)}; else g = null; };
  box.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; box.setPointerCapture(e.pointerId); P.set(e.pointerId, {x: e.clientX, y: e.clientY});
    tap = P.size === 1 ? {x: e.clientX, y: e.clientY, t: now()} : null; st(); });
  box.addEventListener('pointermove', e => { if (!P.has(e.pointerId)) return; P.set(e.pointerId, {x: e.clientX, y: e.clientY});
    if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 8) tap = null;
    const v = [...P.values()];
    if (v.length >= 2 && g && g.d) { const [a, b] = v, d = Math.hypot(a.x - b.x, a.y - b.y), r = box.getBoundingClientRect();
      const cx = (a.x + b.x) / 2 - r.left - r.width / 2, cy = (a.y + b.y) / 2 - r.top - r.height / 2, ox = g.cx - r.left - r.width / 2, oy = g.cy - r.top - r.height / 2;
      const s = g.z.s * d / g.d, k = s / g.z.s; z = {s, x: cx - (ox - g.z.x) * k, y: cy - (oy - g.z.y) * k}; clamp(); apply(); }
    else if (v.length === 1 && g && g.px != null && z.s > 1) { z.x = g.z.x + v[0].x - g.px; z.y = g.z.y + v[0].y - g.py; clamp(); apply(); } });
  const up = e => { if (!P.has(e.pointerId)) return; P.delete(e.pointerId); st();
    if (tap && !P.size && now() - tap.t < 350) { if (now() - lastTap < 320) { lastTap = 0; box.zoomReset(); clearTimeout(box.tapT); } else { lastTap = now(); const tt = e.target; box.tapT = setTimeout(() => onTap && onTap(tt), 330); } } tap = null; };
  box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
  box.addEventListener('wheel', e => { e.preventDefault(); z.s *= e.deltaY < 0 ? 1.1 : 0.9; clamp(); apply(); }, {passive: false});
  ['gesturestart', 'gesturechange'].forEach(ev => box.addEventListener(ev, e => e.preventDefault()));
}
$('#photo').addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.id === 'ph-add' || t.id === 'ph-swap') { $('#pfile').value = ''; $('#pfile').click(); }
  else if (t.id === 'ph-paint') openPaint();
});
attachZoom($('#photo'), t => { if (!t.closest('img.ph, .pz')) return; const v = $('#pview');
  v.innerHTML = `<div class="pz">${[...$('#photo').querySelectorAll('img.ph')].map(i => `<img src="${i.src}" alt="">`).join('')}</div><button id="pv-x" aria-label="Fechar">✕</button>`; v.hidden = false; v.zoomReset(); });
attachZoom($('#pview'), null);
$('#pview').addEventListener('click', e => { if (e.target.id === 'pv-x') { $('#pview').hidden = true; $('#pview').innerHTML = ''; } });
$('#pfile').addEventListener('change', async e => {
  const f = e.target.files[0], code = $('#photo').dataset.code; if (!f || !code) return;
  try { const r = await shrinkImage(f); await picPut(code, {orig: r.b, draw: null, w: r.w, h: r.h, t: now()}); await showPhoto(code); toast('Foto guardada neste aparelho.'); }
  catch (err) { toast('Não consegui abrir essa imagem.'); }
});
// pintar: o desenho fica numa camada separada, então dá para apagar sem estragar a foto
const PT = {pic: null, color: '#e53935', size: 0.006, erase: false, undo: [], drawing: false, last: null};
async function openPaint() {
  const code = $('#photo').dataset.code, pic = await picGet(code); if (!pic) return;
  PT.pic = pic; PT.code = code; PT.undo = [];
  const base = $('#pbase'), draw = $('#pdraw'); $('#paint').hidden = false;
  base.width = draw.width = pic.w; base.height = draw.height = pic.h;
  const box = $('#pcv').getBoundingClientRect(), k = Math.min(box.width / pic.w, box.height / pic.h);
  [base, draw].forEach(c => { c.style.width = pic.w * k + 'px'; c.style.height = pic.h * k + 'px'; });
  const bi = await createImageBitmap(pic.orig); base.getContext('2d').drawImage(bi, 0, 0);
  const dc = draw.getContext('2d'); dc.clearRect(0, 0, pic.w, pic.h);
  if (pic.draw) dc.drawImage(await createImageBitmap(pic.draw), 0, 0);
}
function ptPos(e) { const c = $('#pdraw'), r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height]; }
$('#pdraw').addEventListener('pointerdown', e => {
  const c = $('#pdraw'), x = c.getContext('2d'); c.setPointerCapture(e.pointerId);
  PT.undo.push(x.getImageData(0, 0, c.width, c.height)); if (PT.undo.length > 25) PT.undo.shift();
  PT.drawing = true; PT.last = ptPos(e);
  x.globalCompositeOperation = PT.erase ? 'destination-out' : 'source-over';
  x.strokeStyle = x.fillStyle = PT.color; x.lineCap = x.lineJoin = 'round'; x.lineWidth = Math.max(c.width, c.height) * (PT.erase ? PT.size * 3 : PT.size);
  x.beginPath(); x.arc(PT.last[0], PT.last[1], x.lineWidth / 2, 0, 7); x.fill();
});
$('#pdraw').addEventListener('pointermove', e => {
  if (!PT.drawing) return; const x = $('#pdraw').getContext('2d'), p = ptPos(e);
  x.beginPath(); x.moveTo(PT.last[0], PT.last[1]); x.lineTo(p[0], p[1]); x.stroke(); PT.last = p;
});
['pointerup', 'pointercancel'].forEach(ev => $('#pdraw').addEventListener(ev, () => { PT.drawing = false; }));
$('#ptools').addEventListener('click', async e => {
  const t = e.target.closest('button'); if (!t) return;
  const c = $('#pdraw'), x = c.getContext('2d');
  if (t.dataset.pc) { PT.color = t.dataset.pc; PT.erase = false; $('#perase').classList.remove('on'); document.querySelectorAll('#ptools .pc').forEach(b => b.classList.toggle('on', b === t)); }
  else if (t.id === 'psz') { const z = [[0.006, 'Fino'], [0.014, 'Médio'], [0.03, 'Grosso']], i = (z.findIndex(v => v[0] === PT.size) + 1) % z.length; PT.size = z[i][0]; t.textContent = z[i][1]; }
  else if (t.id === 'perase') { PT.erase = !PT.erase; t.classList.toggle('on', PT.erase); }
  else if (t.id === 'pundo') { const d = PT.undo.pop(); if (d) x.putImageData(d, 0, 0); }
  else if (t.id === 'pclear') { PT.undo.push(x.getImageData(0, 0, c.width, c.height)); x.clearRect(0, 0, c.width, c.height); }
  else if (t.id === 'pcancel') $('#paint').hidden = true;
  else if (t.id === 'psave') {
    const empty = !x.getImageData(0, 0, c.width, c.height).data.some((v, i) => i % 4 === 3 && v);
    const draw = empty ? null : await new Promise(r => c.toBlob(r, 'image/png'));
    await picPut(PT.code, Object.assign({}, PT.pic, {draw, t: now()})); $('#paint').hidden = true; showPhoto(PT.code); toast('Desenho salvo.');
  }
});
function toast(m, ms = 2600) { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, ms); }

function settings() {
  loadVoices();
  const p = S.prefs, cur = pickVoice();
  const vopts = voices.map(v => `<option value="${esc(v.voiceURI)}" ${cur && v.voiceURI === cur.voiceURI ? 'selected' : ''}>${esc(v.name)} (${esc(v.lang)})${vqLabel(v) ? ' · ' + vqLabel(v) : ''}</option>`).join('');
  const bk = BOOK ? `<h3 style="margin-top:26px">Este livro</h3>
    <label for="s-logos">Código do livro no Logos/biblia.com</label>
    <input type="text" id="s-logos" value="${esc(logosRes(BOOK))}" placeholder="ex.: iv-da" autocapitalize="off" autocomplete="off">
    <p class="note">Se o link da página abrir o livro errado, abra o livro no biblia.com e copie o trecho do endereço depois de /books/ (ex.: iv-da).</p>
    <label for="s-cat">Aba</label><select id="s-cat"><option value="egw">Ellen White</option><option value="teo">Teologia e outros</option></select>
    ${(() => { const cl = Object.entries(S.cut).filter(([k, v]) => v.v && k.startsWith(BOOK.code + '|')).map(([k]) => { const [, n, j] = k.split('|'), i = BOOK.pages.findIndex(p => String(p[0]) === n); return i < 0 ? '' : `<p class="note cutl"><b>p. ${esc(n)}</b> ${esc(BOOK.sent[i][+j] || '')} <button class="btn" data-uncut="${esc(k)}">Restaurar</button></p>`; }).join('');
      return cl ? '<label>Frases apagadas</label>' + cl : ''; })()}
    <div class="row"><button class="btn pri" data-hlplay="${esc(BOOK.code)}" id="s-hlp">▶ Ouvir só meus destaques deste livro</button></div>
    ${BOOK.audioT ? '<label>Voz gravada (Bella)</label><p class="note" id="s-aust">Verificando…</p><div class="row"><button class="btn pri" id="s-audl">Baixar áudio deste livro</button><button class="btn" id="s-aurm">Apagar áudio do aparelho</button></div>' : ''}
    ${S.ub[BOOK.code] ? '<div class="row"><button class="btn" id="s-delbk">Apagar este livro</button></div>' : ''}` : '';
  sheet(`<h3>Ajustes</h3>
    <label for="s-eng">Voz para os livros sem voz gravada</label>
    <select id="s-eng"><option value="iphone" ${p.engine !== 'bella' ? 'selected' : ''}>Samantha (voz do iPhone)</option><option value="bella" ${p.engine === 'bella' ? 'selected' : ''}>Bella no aparelho (experimental)</option></select>
    <p class="note" id="s-lst"></p>
    <label for="s-voice">Voz do iPhone</label>
    <select id="s-voice">${vopts || '<option>Nenhuma voz encontrada</option>'}</select>
    <div class="row"><button class="btn" id="s-test">Ouvir amostra</button></div>
    <p class="note">A voz do iPhone só é usada nos livros sem voz gravada, quando a Bella no aparelho está desligada. Os livros marcados “voz gravada” usam a voz Bella, que toca também com a tela bloqueada.</p>
    <label for="s-rate">Velocidade: <span id="s-rv">${p.rate}</span>×</label>
    <input type="range" id="s-rate" min="0.6" max="1.6" step="0.05" value="${p.rate}" style="width:100%">
    <label class="chk"><input type="checkbox" id="s-num" ${p.readNum ? 'checked' : ''}> Ler o número da página</label>
    <label class="chk"><input type="checkbox" id="s-word" ${p.readWord ? 'checked' : ''}> Ler também a palavra-código (PAO)</label>
    <label class="chk"><input type="checkbox" id="s-sword" ${p.showWord ? 'checked' : ''}> Mostrar a palavra-código na tela</label>
    <label class="chk"><input type="checkbox" id="s-wake" ${p.wake ? 'checked' : ''}> Manter a tela acesa enquanto toca</label>
    <label for="s-link">Ao tocar no número da página, abrir</label>
    <select id="s-link"><option value="biblia" ${p.link === 'biblia' ? 'selected' : ''}>biblia.com (Logos na web)</option><option value="logos" ${p.link === 'logos' ? 'selected' : ''}>App Logos (ref.ly)</option></select>
    <label for="s-sleep">Desligar sozinho depois de</label>
    <select id="s-sleep"><option value="0">Nunca</option><option value="15">15 min</option><option value="30">30 min</option><option value="60">1 hora</option></select>
    ${bk}
    <h3 style="margin-top:26px">Sincronizar destaques (iPhone, iPad, Mac)</h3>
    <p class="note">Use a mesma chave do GitHub em cada aparelho. Os destaques, livros adicionados e a última página ouvida ficam num Gist privado seu.</p>
    <label for="s-tok">Chave do GitHub (token com permissão “gist”)</label>
    <input type="password" id="s-tok" value="${esc(S.gh.token)}" autocomplete="off" autocapitalize="off">
    <div class="row"><button class="btn pri" id="s-sync">Sincronizar agora</button><span class="note" id="s-ss">${S.gh.last ? 'Última: ' + new Date(S.gh.last).toLocaleString('pt-BR') : 'Ainda não sincronizado'}</span></div>
    <h3 style="margin-top:26px">Uso sem internet</h3>
    <p class="note" id="s-off" role="status" aria-live="polite">Verificando…</p>
    <p class="note" id="s-offaudio" role="status" aria-live="polite">Verificando gravações…</p><div class="row"><button class="btn pri" id="s-allau">Baixar todos os áudios gravados</button><button class="btn" id="s-stopau" hidden>Parar</button></div><p class="note">Para páginas sem gravação, instale e teste a voz inglesa do iPhone. A sincronização e links externos precisam de internet. Mantenha o aplicativo aberto ao baixar pelo Wi-Fi.</p>
    <div class="row"><button class="btn" id="s-dl">Baixar todos os livros agora</button><button class="btn" id="s-copy">Copiar destaques (texto)</button><button class="btn" id="s-cpad">Copiar frases que acrescentei</button></div>
    <div class="row"><button class="btn" data-close>Fechar</button></div>
    <div class="tiny"><span style="float:left">Versão 27</span><label><input type="checkbox" id="s-pao" ${p.pao ? 'checked' : ''}> img</label>${p.pao ? ` <button id="s-paoload">${PAOURL ? 'trocar arquivo' : 'carregar arquivo'}</button>` : ''}</div>`);
  if (BOOK) $('#s-cat').value = (S.cats[BOOK.code] && S.cats[BOOK.code].v) || (S.ub[BOOK.code] ? S.ub[BOOK.code].cat : BOOK.cat || 'egw');
  $('#s-sleep').value = sleepT ? sleepT.min : '0';
  offlineStatus(); audioStatus(); liveStatus(); allAudioStatus();
  $('#sheetin').onchange = e => {
    const t = e.target, id = t.id;
    if (id === 's-voice') S.prefs.voice = t.value;
    else if (id === 's-pao') { S.prefs.pao = t.checked; save(false); if (BOOK) { renderBook(); setCur(CUR, false); } settings(); return; }
    else if (id === 's-eng') { S.prefs.engine = t.value; save(false); if (t.value === 'bella' && !self.crossOriginIsolated && navigator.serviceWorker && navigator.serviceWorker.controller) { location.reload(); return; } if (t.value === 'bella') { if (LIVE.state === 'fail') { LIVE.state = 'off'; LIVE.w = null; } liveCall({type: 'load'}); } liveStatus(); }
    else if (id === 's-num') S.prefs.readNum = t.checked;
    else if (id === 's-word') S.prefs.readWord = t.checked;
    else if (id === 's-sword') { S.prefs.showWord = t.checked; if (BOOK) { renderBook(); setCur(CUR, false); } }
    else if (id === 's-wake') S.prefs.wake = t.checked;
    else if (id === 's-link') { S.prefs.link = t.value; if (BOOK) renderBook(), setCur(CUR, false); }
    else if (id === 's-rate') { S.prefs.rate = +t.value; AU.playbackRate = S.prefs.rate; updPlayer(); }
    else if (id === 's-logos') { S.logos[BOOK.code] = {v: t.value.trim(), t: now()}; save(); renderBook(); setCur(CUR, false); return; }
    else if (id === 's-cat') { setCat(BOOK.code, t.value); return; }
    else if (id === 's-tok') { S.gh.token = t.value.trim(); save(false); return; }
    else if (id === 's-sleep') { setSleep(+t.value); return; }
    save(false);
  };
  $('#s-rate').oninput = e => { $('#s-rv').textContent = e.target.value; };
  $('#sheetin').onclick = async e => {
    const t = e.target;
    if ('close' in t.dataset) closeSheet();
    else if (t.id === 's-test' && useLive()) { stop(); unlockAU(); toast(LIVE.state === 'ready' ? 'Gerando…' : 'Carregando a Bella… pode levar alguns minutos na 1ª vez.'); ttsOnce('Page nineteen. He was the Word of God, God’s thought made audible.'); }
    else if (t.id === 's-test') { if (!SS) return; SS.cancel(); const u = new SpeechSynthesisUtterance('Page nineteen. He was the Word of God, God’s thought made audible.'); const v = pickVoice(); if (v) { u.voice = v; u.lang = v.lang; } u.rate = S.prefs.rate; SS.speak(u); }
    else if (t.id === 's-sync') { S.gh.token = $('#s-tok').value.trim(); save(false); $('#s-ss').textContent = 'Sincronizando…'; $('#s-ss').textContent = await syncNow(true); }
    else if (t.id === 's-dl') downloadAll(true);
    else if (t.id === 's-allau') downloadAllAudio();
    else if (t.id === 's-stopau') audioPackStop = true;
    else if (t.id === 's-copy') copyHL();
    else if (t.id === 's-cpad') { const l = Object.values(S.hl).filter(h => h.ad && !h.del && !ADDIDX.has(h.id)).map(h => `${h.id}|${h.book}|${h.page}|${h.text}`).join('\n');
      if (!l) return toast('Todas as frases acrescentadas já têm a voz Bella.'); navigator.clipboard.writeText('FRASES PARA GRAVAR\n' + l).then(() => toast('Copiado. Cole na conversa para eu gravar com a Bella.'), () => toast('Não consegui copiar.')); }
    else if (t.id === 's-hlp') { closeSheet(); startHL(BOOK.code); }
    else if (t.id === 's-paoload') { $('#paofile').value = ''; $('#paofile').click(); }
    else if (t.dataset.uncut) { S.cut[t.dataset.uncut] = {v: 0, t: now()}; save(); t.closest('p').remove(); const n = t.dataset.uncut.split('|')[1], i = BOOK.pages.findIndex(p => String(p[0]) === n); if (i >= 0) repaint(i); toast('Frase restaurada.'); }
    else if (t.id === 's-audl') downloadAudio();
    else if (t.id === 's-aurm') { await caches.delete('audio-' + BOOK.code); audioStatus(); toast('Áudio apagado do aparelho.'); }
    else if (t.id === 's-delbk') { if (t.dataset.ok) { const c = BOOK.code; S.ub[c] = {del: 1, t: now()}; save(); await ubDel(c); closeSheet(); showLibrary(); } else { t.dataset.ok = 1; t.textContent = 'Toque de novo para apagar'; } }
  };
}
function setCat(code, v) {
  if (S.ub[code] && !S.ub[code].del) { S.ub[code].cat = v; S.ub[code].t = now(); }
  S.cats[code] = {v, t: now()}; save();
}
function setSleep(min) {
  if (sleepT) clearTimeout(sleepT.id); sleepT = null;
  if (min) sleepT = {min, id: setTimeout(() => { stop(); sleepT = null; toast('Desligado pelo temporizador.'); }, min * 60000)};
}
function copyHL() {
  const all = Object.values(S.hl).filter(h => !h.del).sort((a, b) => (a.title || '').localeCompare(b.title || '') || a.page - b.page);
  const txt = all.map(h => `${h.title || h.book}, p. ${h.page}: ${h.text}`).join('\n\n');
  navigator.clipboard.writeText(txt).then(() => toast('Destaques copiados.'), () => toast('Não consegui copiar.'));
}

// ---------- adicionar livro ----------
function addBook() {
  sheet(`<h3>Adicionar livro</h3>
    <p class="note">Escolha um arquivo .md ou .txt, ou cole o texto. Formato igual ao dos resumos: uma linha por página começando com o número (ex.: <b>19- texto…</b> ou <b>[19] texto…</b>). Linhas com <b>## </b> viram capítulos. Sem números, cada parágrafo vira uma página.</p>
    <div class="row"><button class="btn" id="a-file">Escolher arquivo…</button><span class="note" id="a-fn"></span></div>
    <label for="a-txt">Ou cole o texto</label><textarea id="a-txt"></textarea>
    <label for="a-title">Título</label><input type="text" id="a-title">
    <label for="a-pt">Subtítulo (opcional)</label><input type="text" id="a-pt">
    <label for="a-logos">Código no Logos/biblia.com (opcional, ex.: iv-da)</label><input type="text" id="a-logos" autocapitalize="off">
    <label for="a-cat">Aba</label><select id="a-cat"><option value="egw">Ellen White</option><option value="teo">Teologia e outros</option></select>
    <div class="row"><button class="btn pri" id="a-ok">Adicionar</button><button class="btn" data-close>Cancelar</button></div>`);
  $('#a-cat').value = TAB === 'teo' ? 'teo' : 'egw';
  $('#sheetin').onclick = async e => {
    const t = e.target;
    if ('close' in t.dataset) closeSheet();
    else if (t.id === 'a-file') $('#file').click();
    else if (t.id === 'a-ok') {
      const b = parseBook($('#a-txt').value, $('#a-title').value.trim(), $('#a-pt').value.trim());
      if (!b.pages.length) return toast('Não encontrei texto.');
      b.cat = $('#a-cat').value; b.logos = $('#a-logos').value.trim() || '';
      b.code = 'U' + now().toString(36).toUpperCase();
      await ubPut(b);
      S.ub[b.code] = {title: b.title, pt: b.pt, cat: b.cat, n: b.pages.length, first: b.pages[0][0], last: b.pages.at(-1)[0], t: now()};
      if (b.logos) S.logos[b.code] = {v: b.logos, t: now()};
      save(); closeSheet(); TAB = b.cat; setTab(b.cat); toast('Livro adicionado: ' + b.title);
    }
  };
}
$('#file').addEventListener('change', async e => {
  const f = e.target.files[0]; if (!f) return;
  const txt = await f.text(); $('#a-txt').value = txt; $('#a-fn').textContent = f.name;
  const h = txt.match(/^#\s+(.+)$/m);
  if (h && !$('#a-title').value) {
    let head = h[1].split(' — ')[0]; const m = head.match(/^(.*?) \((.*)\)$/);
    $('#a-title').value = m ? m[1] : head; if (m) $('#a-pt').value = m[2];
  } else if (!$('#a-title').value) $('#a-title').value = f.name.replace(/\.\w+$/, '');
  e.target.value = '';
});
function parseBook(txt, title, pt) {
  const lines = txt.replace(/\r/g, '').split('\n'), chapters = [], pages = [];
  let numbered = lines.some(l => /^\s*(\[\d+\]|\d+[-.)])\s+\S/.test(l));
  if (numbered) {
    for (const l of lines) {
      if (/^##\s+/.test(l)) { chapters.push([l.replace(/^##\s+/, '').trim(), pages.length]); continue; }
      const m = l.match(/^\s*(?:\[(\d+)\]|(\d+)[-.)])\s+(.*)$/); if (!m) { if (pages.length && l.trim() && !/^#/.test(l)) pages.at(-1)[2] += ' ' + l.trim(); continue; }
      let rest = m[3], w = '';
      const mw = rest.match(/^((?:[^\s.]+ ){0,2}[^\s.]+)\.\s+(.*)$/);
      if (mw && /^\p{Lu}/u.test(mw[1]) && mw[1].length < 25 && /^[\p{L} ]+$/u.test(mw[1]) && mw[1].split(' ').length <= 2 && !/^(I|A|The|He|She|It|We|They|God|Christ)$/.test(mw[1])) { w = mw[1]; rest = mw[2]; }
      pages.push([+(m[1] || m[2]), w, rest.trim()]);
    }
  } else {
    txt.split(/\n\s*\n/).map(p => p.replace(/\s+/g, ' ').trim()).filter(p => p && !/^#/.test(p)).forEach((p, i) => pages.push([i + 1, '', p]));
  }
  if (!chapters.length) chapters.push([title || 'Texto', 0]);
  return {title: title || 'Livro sem título', pt, chapters, pages};
}

// ---------- offline ----------
async function audioStatus() {
  const el = $('#s-aust'); if (!el || !BOOK || !BOOK.audioT) return;
  const c = await caches.open('audio-' + BOOK.code), keys = new Set((await c.keys()).map(r => r.url.split('/').pop()));
  const all = Object.keys(BOOK.audioT), ok = all.filter(n => keys.has(auUrl(BOOK.code, n, BOOK.audioT[n]).split('/').pop())).length;
  el.textContent = `${ok} de ${all.length} páginas no aparelho.` + (ok === all.length ? ' Pronto para ouvir sem internet.' : ` (O livro inteiro tem uns ${Math.round(all.length * 0.14)} MB.)`);
}
let adl = false;
async function downloadAudio() {
  if (adl || !BOOK || !BOOK.audioT) return; if (!navigator.onLine) return toast('Sem internet agora.');
  adl = true; const code = BOOK.code, c = await caches.open('audio-' + code), T = BOOK.audioT, all = Object.keys(T); let k = 0, fail = 0;
  for (const n of all) {
    const u = auUrl(code, n, T[n]);
    if (!(await c.match(u))) { try { const r = await fetch(u); if (r.ok) { await c.delete(u, {ignoreSearch: true}); await c.put(u, r); } else fail++; } catch (e) { fail++; } }
    if (++k % 10 === 0) { const el = $('#s-aust'); if (el) el.textContent = `Baixando… ${k} de ${all.length}`; }
  }
  adl = false; audioStatus(); toast(fail ? `Terminou, mas ${fail} páginas falharam. Toque de novo para tentar.` : 'Áudio do livro baixado.');
}

async function offlineStatus() {
  const el = $('#s-off'); if (!el) return;
  if (!('caches' in window)) { el.textContent = 'Este navegador não guarda arquivos offline.'; return; }
  try {
    let ok = 0; const c = await caches.open('books');
    for (const b of INDEX) if (await c.match('books/' + b.code + '.json?v=' + b.v)) ok++;
    el.textContent = INDEX.length ? `${ok} de ${INDEX.length} livros guardados no aparelho.` + (ok === INDEX.length ? ' Textos prontos para ler sem internet.' : '') : 'Índice de livros indisponível; conecte à internet.';
    if (!navigator.serviceWorker?.controller) el.textContent += ' Reabra o aplicativo conectado para ativar o modo offline.';
  } catch(e) { el.textContent = 'Não consegui verificar os livros.'; }
}
let dl = false;
async function downloadAll(manual) {
  if (dl || !('caches' in window) || !navigator.onLine) { if (manual && !navigator.onLine) toast('Sem internet agora.'); if(manual && dl) toast('Download de livros já em andamento.'); return; }
  dl = true; let n = 0, fail = 0;
  try {
    if(manual && navigator.storage?.persist) await navigator.storage.persist().catch(()=>false);
    const c = await caches.open('books');
    for (const b of INDEX) {
      const u = 'books/' + b.code + '.json?v=' + b.v;
      if (!(await c.match(u))) {
        try { const r = await fetch(u,{cache:'reload',headers:{'X-Offline-Download':'1'}}); if(!r.ok || !/json/i.test(r.headers.get('Content-Type')||'')) throw Error('HTTP '+r.status); await c.put(u,r); n++; } catch(e) { fail++; }
      }
      if(manual && $('#s-off')) $('#s-off').textContent = 'Baixando livros… ' + b.code;
    }
  } catch(e) { fail++; }
  finally { dl = false; if (manual) toast(fail ? fail + ' falha(s); toque novamente para retomar.' : INDEX.length ? n ? n+' livros baixados.' : 'Todos os livros já estão no aparelho.' : 'Índice indisponível.'); await offlineStatus(); }
}
let audioPackBusy = false, audioPackStop = false, audioPackMessage = '';
function audioPackUI() {
  const s=$('#s-offaudio'), b=$('#s-allau'), p=$('#s-stopau');
  if(s) s.textContent=audioPackMessage;
  if(b) b.disabled=audioPackBusy;
  if(p) p.hidden=!audioPackBusy;
}
async function allAudioStatus() {
  if(audioPackBusy){audioPackUI();return;}
  try{
    const m=await audioManifest(), groups=new Map(); let ok=0;
    for(const f of m.files){if(!groups.has(f.cache)) groups.set(f.cache,new Set((await (await caches.open(f.cache)).keys()).map(r=>r.url)));if(groups.get(f.cache).has(new URL(f.url,document.baseURI).href))ok++;}
    audioPackMessage=ok+' de '+m.files.length+' arquivos de gravação guardados ('+Math.ceil(m.bytes/1e6)+' MB no total). '+(ok===m.files.length?'Gravações disponíveis offline.':'Baixe ou retome com Wi-Fi.');
  }catch(e){audioPackMessage='Não consegui verificar as gravações: '+e.message;}
  audioPackUI();
}
async function downloadAllAudio(){
  if(audioPackBusy)return;
  if(!navigator.onLine){toast('Conecte-se à internet para baixar.');return;}
  audioPackBusy=true;audioPackStop=false;audioPackMessage='Preparando…';audioPackUI();
  let fail=0;
  try{
    if(navigator.storage?.persist)await navigator.storage.persist().catch(()=>false);
    const m=await audioManifest(), pending=[...m.files];let done=0;
    async function worker(){
      while(!audioPackStop && pending.length){
        const f=pending.shift();
        try{
          const c=await caches.open(f.cache);
          if(!(await c.match(f.url))){
            const r=await fetch(f.url,{cache:'reload',headers:{'X-Offline-Download':'1'}});
            const type=r.headers.get('Content-Type')||'';
            if(!r.ok || /text\/html/i.test(type))throw Error('HTTP '+r.status);
            await c.delete(f.url,{ignoreSearch:true});await c.put(f.url,r);
          }
        }catch(e){fail++;}
        done++;audioPackMessage='Baixando gravações: '+done+'/'+m.files.length+' · '+fail+' falha(s).';audioPackUI();
      }
    }
    await Promise.all([worker(),worker(),worker()]);
  }catch(e){fail++;}
  finally{audioPackBusy=false;await allAudioStatus();await audioStatus().catch(()=>{});if(fail)toast(fail+' falha(s); toque novamente para retomar.');else if(audioPackStop)toast('Download pausado. Você pode retomar.');}
}

// ---------- sincronização (GitHub Gist) ----------
const GH = 'https://api.github.com', GDESC = 'ouvir-resumos-sync';
let syncTimer = null, syncing = false;
function syncSoon(ms = 4000) { if (!S.gh.token) return; clearTimeout(syncTimer); syncTimer = setTimeout(() => syncNow(false), ms); }
const ghf = (path, opt = {}) => fetch(GH + path, Object.assign({}, opt, {headers: {Authorization: 'Bearer ' + S.gh.token, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json'}}));
function mergeMap(a = {}, b = {}, k = 'u') { const o = Object.assign({}, a); for (const [id, v] of Object.entries(b)) if (!o[id] || (v[k] || v.t || 0) > (o[id][k] || o[id].t || 0)) o[id] = v; return o; }
async function syncNow(manual) {
  if (!S.gh.token || syncing || !navigator.onLine) return manual ? (navigator.onLine ? 'Coloque a chave primeiro.' : 'Sem internet agora.') : '';
  syncing = true;
  try {
    let gist = null;
    if (S.gh.gist) { const r = await ghf('/gists/' + S.gh.gist); if (r.ok) gist = await r.json(); }
    if (!gist) {
      const r = await ghf('/gists?per_page=100'); if (r.status === 401) throw new Error('Chave inválida.');
      const l = r.ok ? await r.json() : [];
      const f = l.find(g => g.description === GDESC);
      if (f) gist = await (await ghf('/gists/' + f.id)).json();
    }
    let remote = {};
    const getFile = async f => f ? (f.truncated ? await (await fetch(f.raw_url)).text() : f.content) : null;
    if (gist) { const c = await getFile(gist.files['data.json']); if (c) remote = JSON.parse(c); }
    S.hl = mergeMap(S.hl, remote.hl, 'u');
    S.pos = mergeMap(S.pos, remote.pos, 't');
    S.cats = mergeMap(S.cats, remote.cats, 't');
    S.logos = mergeMap(S.logos, remote.logos, 't');
    const before = Object.assign({}, S.ub);
    S.ub = mergeMap(S.ub, remote.ub, 't');
    S.cut = mergeMap(S.cut, remote.cut, 't');
    S.sup = mergeMap(S.sup, remote.sup, 'u');
    const files = {};
    // livros adicionados: baixa os que faltam, envia os novos
    for (const [code, v] of Object.entries(S.ub)) {
      const fname = 'book-' + code + '.json', has = gist && gist.files[fname];
      if (v.del) { if (has) files[fname] = null; await ubDel(code); continue; }
      const local = await ubGet(code);
      if (!local && has) { const c = await getFile(gist.files[fname]); if (c) await ubPut(JSON.parse(c)); }
      else if (local && (!has || (before[code] && remote.ub && remote.ub[code] && before[code].t > remote.ub[code].t))) files[fname] = {content: JSON.stringify(local)};
      else if (local && !has) files[fname] = {content: JSON.stringify(local)};
    }
    const data = {hl: S.hl, pos: S.pos, cats: S.cats, logos: S.logos, ub: S.ub, cut: S.cut, sup: S.sup, v: 1};
    files['data.json'] = {content: JSON.stringify(data)};
    let r;
    if (gist) r = await ghf('/gists/' + gist.id, {method: 'PATCH', body: JSON.stringify({files})});
    else { for (const k in files) if (files[k] === null) delete files[k];
      r = await ghf('/gists', {method: 'POST', body: JSON.stringify({description: GDESC, public: false, files})}); }
    if (!r.ok) throw new Error(r.status === 401 || r.status === 403 || r.status === 404 ? 'A chave precisa da permissão “gist”.' : 'Erro ' + r.status);
    const g = await r.json(); S.gh.gist = g.id; S.gh.last = now(); save(false);
    if (!BOOK) { if (!SUPP) showLibrary(); } else BOOK.pages.forEach((p, i) => repaint(i));
    return 'Sincronizado agora.';
  } catch (e) { if (manual) return 'Falhou: ' + e.message; return ''; }
  finally { syncing = false; }
}
addEventListener('online', () => { syncSoon(1000); downloadAll(false); });

// ---------- eventos ----------
$('#supall').addEventListener('click', () => { if (SUPP) stop(); else supPlay(SUP_INDEX); });
$('#supprev').addEventListener('click', () => supPlay(SUP_INDEX-1));
$('#supnext').addEventListener('click', () => supPlay(SUP_INDEX+1));
$('#tabs').addEventListener('click', e => { const t = e.target.dataset.tab; if (t) setTab(t); });
$('#back').addEventListener('click', () => { if (HLM) { stop(); HLM = null; TAB = 'hl'; document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === 'hl')); }
  if (PLAY) stop(); history.pushState(null, '', location.pathname); showLibrary(); });
$('#gear').addEventListener('click', settings);
$('#chap').addEventListener('change', e => { const i = +e.target.value; setCur(i, false); const c = document.getElementById('c' + i); (c || document.getElementById('p' + i)).scrollIntoView(); if (PLAY) play(-1); });
$('#goto').addEventListener('submit', e => { e.preventDefault(); const n = +$('#gopg').value; if (!n || !BOOK) return; const i = BOOK.pages.findIndex(p => p[0] >= n); if (i < 0) return toast('Página não encontrada.'); setCur(i, true, true); if (BOOK.pages[i][0] !== n) toast('A página ' + n + ' não tem resumo; fui para a ' + BOOK.pages[i][0] + '.'); $('#gopg').blur(); if (PLAY) play(-1); });
$('#play').addEventListener('click', () => {
  if (PLAY) return stop();
  if (HLM) return hlResume();
  if (hasAudio() && AUI === CUR && curURL && AU.currentTime > 0 && !AU.ended) { PLAY = true; GEN++; AU.play().catch(() => {}); updPlayer(); return; }
  play(SI >= 0 ? SI : -1);
});
$('#prev').addEventListener('click', () => jump(-1));
$('#next').addEventListener('click', () => jump(1));
$('#rep').addEventListener('click', () => {
  if (HLM) { REP = !REP; toast(REP ? 'Repetindo este destaque sem parar.' : 'Repetição desligada.'); updPlayer(); return; }
  REP = !REP; const el = document.getElementById('p' + CUR);
  if (el) { if (REP) loopMark(el); else { const l = el.querySelector('.loop'); if (l) l.remove(); } }
  toast(REP ? 'Repetindo a página ' + BOOK.pages[CUR][0] + ' sem parar.' : 'Repetição desligada.'); updPlayer();
});
const RATES = [0.8, 0.9, 1, 1.1, 1.2, 1.35, 1.5];
$('#rate').addEventListener('click', () => { const i = RATES.findIndex(r => r >= S.prefs.rate - 0.001); S.prefs.rate = RATES[(i + 1) % RATES.length]; AU.playbackRate = S.prefs.rate; save(false); updPlayer(); toast('Velocidade ' + S.prefs.rate + '× (vale a partir da próxima frase)'); });
main.addEventListener('click', e => {
  const t = e.target;
  const bk = t.closest('.bk'); if (bk) return openBook(bk.dataset.code);
  if (t.id === 'addbk') return addBook();
  if (t.id === 'reidx') { loadIndex().then(() => showLibrary()); return; }
  const ps = t.closest('[data-page-sup]'); if (ps) return pageSup(+ps.dataset.pageSup);
  const os = t.closest('[data-original-sup]'); if (os && BOOK) { const n=BOOK.pages[+os.dataset.originalSup][0]; return originalSup({book:BOOK.code,title:BOOK.title,page:n}, logosUrl(BOOK.code,n)); }
  const oh=t.closest('[data-original-h]'); if (oh) { const h=S.hl[oh.dataset.originalH]; if (h) return originalSup({book:h.book,title:h.title || h.book,page:h.page},logosUrl(h.book,h.page)); }
  const sm=t.closest('[data-supmerge]'); if (sm) return supMerge(sm.dataset.supmerge);
  const se=t.closest('[data-supedit]'); if (se) return supEdit(se.dataset.supedit);
  const sg=t.closest('[data-supgo]'); if (sg) { const h=S.sup[sg.dataset.supgo]; if (h) return openBook(h.book,h.page,{flash:true}); }
  const sw = t.closest('[data-supw]'); if (sw) return supWords(sw.dataset.supw);
  const sx = t.closest('[data-supx]'); if (sx) { const h = S.sup[sx.dataset.supx]; if (h) { if (SUPP) stop(); h.del = 1; h.u = now(); save(); showSupra(); toast('Tirado do Supra sumo.'); } return; }
  const sp = t.closest('[data-supk]'); if (sp) { if (getSelection().isCollapsed) supPlay(+sp.dataset.supk); return; }
  const go = t.closest('[data-go]'); if (go) { if (!getSelection().isCollapsed) return; return openBook(go.dataset.go, +go.dataset.pg, {flash: true}); }
  const a = t.closest('.pn a'); if (a) { if (a.dataset.nolink) { e.preventDefault(); toast('Este livro ainda não tem o link do Logos. Toque em ⚙︎ e cole o código do livro no biblia.com.', 4000); return; } if (!navigator.onLine) { e.preventDefault(); toast('Sem internet: o link do Logos abre quando estiver online.'); } return; }
  const af = t.closest('[data-addf]'); if (af) return addPhrase(+af.dataset.addf);
  const hp = t.closest('[data-hlplay]'); if (hp) return startHL(hp.dataset.hlplay || null);
  const hk = t.closest('[data-hk]'); if (hk) { if (getSelection().isCollapsed) hlGo(+hk.dataset.hk); return; }
  const m = t.closest('mark'); if (m && getSelection().isCollapsed) return hlMenu(m.dataset.id);
  const s = t.closest('.tx s'), pg = t.closest('.pg');
  if (pg && getSelection().isCollapsed) { const i = +pg.dataset.i; const k = s ? +s.dataset.s : -1;
    if (PLAY) { setCur(i, false); play(k); } else { setCur(i, false); SI = k; markSent(i, k); } }
});
['touchmove', 'wheel'].forEach(ev => addEventListener(ev, () => { userScroll = now(); }, {passive: true}));
addEventListener('popstate', () => { const c = location.hash.slice(1); if (c) openBook(c); else showLibrary(); });

$('#paofile').addEventListener('change', async e => {
  const f = e.target.files[0]; if (!f) return;
  try { const bm = await createImageBitmap(f), ar = bm.width / bm.height;
    // aceita o arquivo mesmo se o iPhone mudou o tamanho ou o formato (ex.: salvo em Photos); só confere a proporção
    if (Math.abs(ar - 960 / 1056) > 0.03 || bm.width < 300) return toast('Esse não é o arquivo de imagens certo. Use o imagens-pao.jpg que mandei na conversa.', 4500);
    const c = document.createElement('canvas'); c.width = 960; c.height = 1056; c.getContext('2d').drawImage(bm, 0, 0, 960, 1056);
    const jb = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.9));
    await picPut('__pao', jb); await loadPao(); if (BOOK) { renderBook(); setCur(CUR, false); } closeSheet(); toast('Imagens carregadas neste aparelho.'); }
  catch (err) { toast('Não consegui abrir esse arquivo.'); }
});
try { new ResizeObserver(() => document.documentElement.style.setProperty('--toph', $('#top').offsetHeight + 'px')).observe($('#top')); } catch (e) {}
// ---------- início ----------
(async () => {
  await loadIndex(); await loadPao();
  for (let k = 0; !INDEX.length && k < 3; k++) { await new Promise(r => setTimeout(r, 1500)); await loadIndex(); }
  const c = location.hash.slice(1);
  if (c && (INDEX.some(b => b.code === c) || S.ub[c])) openBook(c); else showLibrary();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  setTimeout(() => downloadAll(false), 3000);
  loadAddIdx();
  syncSoon(1500);
  if (S.prefs.engine === 'bella') {
    // com a página isolada a Bella usa vários núcleos; recarrega uma vez quando o service worker já controla a página
    if (!self.crossOriginIsolated && navigator.serviceWorker && navigator.serviceWorker.controller && !sessionStorage.getItem('coi')) { sessionStorage.setItem('coi', '1'); location.reload(); return; }
    setTimeout(() => liveCall({type: 'load'}), 4000);
  }
})();
}

