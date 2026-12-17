#!/usr/bin/env python3
"""Grava com a voz Bella as frases que o Josué acrescentou no app.
uso: gen_add.py frases.txt <pasta do site>   (linhas "id|LIVRO|pág|texto", copiadas em ⚙︎ › Copiar frases que acrescentei)"""
import sys, os, json, subprocess, numpy as np
from kokoro_onnx import Kokoro
k = Kokoro('/tmp/kk/kokoro-v1.0.int8.onnx', '/tmp/kk/voices-v1.0.bin')
src, site = sys.argv[1], sys.argv[2]
out = os.path.join(site, 'audio', 'ADD'); os.makedirs(out, exist_ok=True)
idx_p = os.path.join(out, 'index.json')
idx = set(json.load(open(idx_p))) if os.path.exists(idx_p) else set()
SR = 24000
def mp3(audio, path):
    pcm = (np.clip(audio, -1, 1) * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '32k', path], input=pcm, check=True)
for line in open(src, encoding='utf-8'):
    parts = line.rstrip('\n').split('|', 3)
    if len(parts) != 4 or not parts[0].startswith('a'): continue
    hid, book, page, text = parts
    a, _ = k.create(text, voice='af_bella', lang='en-us')
    h, _ = k.create(f'Page {page}.', voice='af_bella', lang='en-us')
    pad = np.zeros(int(SR * 0.25), dtype=np.float32)
    mp3(np.concatenate([a, pad]), os.path.join(out, hid + '.mp3'))
    mp3(np.concatenate([h, np.zeros(int(SR * 0.55), dtype=np.float32), a, pad]), os.path.join(out, hid + 'p.mp3'))
    idx.add(hid); print('ok', hid, book, page)
json.dump(sorted(idx), open(idx_p, 'w'))
