#!/usr/bin/env python3
"""Junta audio/<CODE>/<pag>.json em audio/<CODE>/t.json e marca o livro em books/index.json.
uso: mk_audio.py <pasta do site>"""
import json, os, sys, hashlib
site = sys.argv[1]
idx_p = os.path.join(site, 'books', 'index.json')
idx = json.load(open(idx_p, encoding='utf-8'))
aroot = os.path.join(site, 'audio')
for b in idx:
    d = os.path.join(aroot, b['code'])
    b.pop('a', None)
    if not os.path.isdir(d): continue
    T = {}
    for f in os.listdir(d):
        if f.endswith('.json') and f != 't.json' and os.path.exists(os.path.join(d, f[:-5] + '.mp3')):
            j = json.load(open(os.path.join(d, f), encoding='utf-8'))
            T[f[:-5]] = {'t': j['t'], 'd': j['d']}
    if not T: continue
    T = dict(sorted(T.items(), key=lambda kv: int(kv[0])))
    data = json.dumps(T, separators=(',', ':'))
    open(os.path.join(d, 't.json'), 'w').write(data)
    b['a'] = hashlib.md5(data.encode()).hexdigest()[:8]
    print(b['code'], len(T), 'páginas com áudio')
json.dump(idx, open(idx_p, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
