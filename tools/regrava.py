#!/usr/bin/env python3
"""Refaz os áudios de um livro cujo texto mudou: aproveita as frases já gravadas e junta as novas (voz Bella).
uso: regrava.py <LIVRO> <dif.json> <pasta com as frases novas em .npy> [--gravar]
dif.json: {LIVRO:{dif:[{p:página, s:[frases na ordem do app]}]}}"""
import json, os, sys, glob, hashlib, subprocess, numpy as np
from concurrent.futures import ThreadPoolExecutor
SR = 24000; code, dif, wav = sys.argv[1:4]; D = f'audio/{code}'
num = lambda f: os.path.basename(f)[:-5]
old = {num(f): json.load(open(f)) for f in glob.glob(D + '/*.json') if not f.endswith('/t.json')}
where = {}
for n, a in old.items():
    e = a['t'][2:] + [a['d']]
    for s, x, y in zip(a['s'], a['t'][1:], e): where[s] = (n, x, y)
def dec(n):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{D}/{n}.mp3', '-f', 's16le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True)
    return np.frombuffer(r.stdout, '<i2')
with ThreadPoolExecutor(4) as x: pcm = dict(zip(old, x.map(dec, old)))
cut = lambda n, a, b: pcm[n][round(a * SR):round(b * SR)]
pages = {str(p['p']): p['s'] for p in json.load(open(dif))[code]['dif']}
def faz(it):
    n, ss = it; t = [0.0]; parts = [cut(n, 0, old[n]['t'][1])]; novas = 0
    for s in ss:
        t.append(round(sum(map(len, parts)) / SR, 2))
        if s in where: parts.append(cut(*where[s]))
        else:
            a = np.load(f'{wav}/{hashlib.md5(s.encode()).hexdigest()}.npy'); novas += 1
            parts += [(np.clip(a, -1, 1) * 32767).astype('<i2'), np.zeros(int(SR * .24), '<i2')]
    au = np.concatenate(parts)
    if '--gravar' in sys.argv:
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '48k', f'{D}/{n}.mp3'], input=au.tobytes(), check=True)
        json.dump({'s': ss, 't': t, 'd': round(len(au) / SR, 2)}, open(f'{D}/{n}.json', 'w'), ensure_ascii=False)
    return n, hashlib.md5(au.tobytes()).hexdigest()[:8], novas
with ThreadPoolExecutor(4) as x: R = list(x.map(faz, pages.items()))
print(code, len(R), 'páginas,', sum(r[2] for r in R), 'frases novas')
if '--gravar' in sys.argv:
    T = json.load(open(D + '/t.json'))
    for n, v, _ in R: j = json.load(open(f'{D}/{n}.json')); T[n] = {'t': j['t'], 'd': j['d'], 'v': v}
    data = json.dumps(T, separators=(',', ':')); open(D + '/t.json', 'w').write(data)
    m = json.load(open('offline-audio.json')); h = hashlib.md5(data.encode()).hexdigest()[:8]; m['timing'][code] = h
    for f in m['files']:
        b = f['url'].split('?')[0]
        if not b.startswith(D + '/'): continue
        n = b.split('/')[-1].split('.')[0]
        f['url'] = b + ('?v=' + h if n == 't' else '?v=' + T[n]['v'] if T[n].get('v') else '')
    m['bytes'] = sum(os.path.getsize(f['url'].split('?')[0]) for f in m['files'])
    json.dump(m, open('offline-audio.json', 'w'), indent=2, ensure_ascii=False)
