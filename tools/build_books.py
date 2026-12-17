#!/usr/bin/env python3
"""Converte rico/*.md em books/<code>.json + books/index.json para o app."""
import json, re, sys, os, hashlib

src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
skip = {'PROGRESSO.md', 'DA_amostra.md'}
idx = []
# códigos conferidos no biblia.com (biblioteca do Josué, 17/12/2026); '' = livro não está no Logos dele
LOGOS = {'SKE': 'iv-exv', 'SUP': 'iv-exv54', 'LS1888': 'iv-ls88', 'MCV': 'iv-mc', 'STE': 'iv-spted', 'PUB': 'iv-pm',
         'PM': '', 'RCH': '', 'CSA': '', 'HDL': '', 'HV': '', 'MTC': '', 'NE': '', 'PR': '', 'TR': ''}
TITLE = re.compile(r'^#\s+(.*?)(?:\s+\((.*)\))?(?:\s+—\s+(.*))?$')
for fn in sorted(os.listdir(src)):
    if not fn.endswith('.md') or fn in skip:
        continue
    code = fn[:-3]
    lines = open(os.path.join(src, fn), encoding='utf-8').read().splitlines()
    head = lines[0].lstrip('# ').strip()
    # "EN (PT) — local" ; PT pode conter parênteses
    loc = ''
    if ' — ' in head:
        head, loc = head.split(' — ', 1)
    m = re.match(r'^(.*?) \((.*)\)$', head)
    en, pt = (m.group(1), m.group(2)) if m else (head, '')
    chapters, pages = [], []
    for ln in lines[1:]:
        if ln.startswith('## '):
            chapters.append([ln[3:].strip(), len(pages)])
            continue
        m = re.match(r'^(\d+)-\s+(.*)$', ln)
        if not m:
            continue
        n, rest = int(m.group(1)), m.group(2)
        w = ''
        mw = re.match(r'^((?:[^\s.]+ ){0,2}[^\s.]+)\.\s+(.*)$', rest)
        if mw:
            w, rest = mw.group(1), mw.group(2)
        pages.append([n, w, rest.strip()])
    book = {'code': code, 'title': en, 'pt': pt, 'loc': loc, 'cat': 'egw',
            'logos': LOGOS.get(code, 'iv-' + code.lower()), 'chapters': chapters, 'pages': pages}
    data = json.dumps(book, ensure_ascii=False, separators=(',', ':'))
    open(os.path.join(out, code + '.json'), 'w', encoding='utf-8').write(data)
    idx.append({'code': code, 'title': en, 'pt': pt, 'cat': 'egw', 'n': len(pages),
                'first': pages[0][0] if pages else 0, 'last': pages[-1][0] if pages else 0,
                'v': hashlib.md5(data.encode()).hexdigest()[:8]})
key = lambda b: re.sub(r'^(The|A|An) ', '', b['title']).lower()
idx.sort(key=key)
json.dump(idx, open(os.path.join(out, 'index.json'), 'w', encoding='utf-8'),
          ensure_ascii=False, separators=(',', ':'))
print(len(idx), 'livros')
