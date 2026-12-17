#!/usr/bin/env python3
"""Livros de outros autores (aba Teologia e outros): sources/teo/<CODE>.md + livros.json -> books/<CODE>.json, e entra no books/index.json.
Formato aceito: '**N** — texto' ou 'N — texto' (N pode ser romano), '## ' = capítulo."""
import json, os, re, sys, hashlib
site = sys.argv[1]
src = os.path.join(site, 'sources', 'teo')
conf = json.load(open(os.path.join(src, 'livros.json'), encoding='utf-8'))
idx_p = os.path.join(site, 'books', 'index.json')
idx = [b for b in json.load(open(idx_p, encoding='utf-8')) if b['code'] not in conf]
RX = re.compile(r'^(?:\*\*([0-9ivxlcdm]+)\*\*|([0-9ivxlcdm]+))\s+—\s+(.*)$', re.I)
for code, c in conf.items():
    chapters, pages = [], []
    for ln in open(os.path.join(src, code + '.md'), encoding='utf-8'):
        ln = ln.rstrip('\n')
        if ln.startswith('## '): chapters.append([ln[3:].strip(), len(pages)]); continue
        m = RX.match(ln)
        if not m: continue
        n = m.group(1) or m.group(2)
        txt, w = m.group(3).strip(), ''
        mw = re.match(r'^\[([^\]]{1,30})\]\s+(.*)$', txt)
        if mw: w, txt = mw.group(1), mw.group(2)
        pages.append([int(n) if n.isdigit() else n.lower(), w, txt])
    if not chapters or chapters[0][1] != 0: chapters.insert(0, [c['title'], 0])
    book = {'code': code, 'title': c['title'], 'pt': c['pt'], 'loc': '', 'cat': 'teo', 'logos': c.get('logos', ''), 'chapters': chapters, 'pages': pages}
    data = json.dumps(book, ensure_ascii=False, separators=(',', ':'))
    open(os.path.join(site, 'books', code + '.json'), 'w', encoding='utf-8').write(data)
    idx.append({'code': code, 'title': c['title'], 'pt': c['pt'], 'cat': 'teo', 'n': len(pages), 'first': pages[0][0], 'last': pages[-1][0], 'v': hashlib.md5(data.encode()).hexdigest()[:8]})
    print(code, len(pages), 'páginas', len(chapters), 'capítulos')
key = lambda b: re.sub(r'^(The|A|An) ', '', b['title']).lower()
idx.sort(key=key)
json.dump(idx, open(idx_p, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
