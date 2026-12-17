#!/usr/bin/env python3
"""Converte resumo em PDF no formato 'N — Código' + frases (linhas quebradas) e 'CHAPTER N — TÍTULO'
em sources/teo/<CODE>.md ('## capítulo' e '**N** — texto'). uso: pdf_paginas.py texto.txt saida.md"""
import re, sys
lines = [l.replace('\f', '').rstrip() for l in open(sys.argv[1], encoding='utf-8')]
out, cur, chap = [], None, None
PG = re.compile(r'^([0-9]+|[ivxlc]+) — (\S.{0,40})$')
def flush():
    global cur
    if cur: out.append(f"**{cur[0]}** — [{cur[1]}] " + ' '.join(cur[2]).replace('  ', ' ')); cur = None
i = 0
while i < len(lines):
    l = lines[i].strip()
    if l.startswith('CHAPTER '):
        flush(); t = l
        while i + 1 < len(lines) and lines[i+1].strip().isupper() and not PG.match(lines[i+1].strip()):
            i += 1; t += ' ' + lines[i].strip()
        out.append('## ' + t.title().replace('Chapter', 'Chapter')); i += 1; continue
    m = PG.match(l)
    if m and not l.endswith('.'):
        flush(); cur = [m.group(1), m.group(2), []]
    elif cur and l:
        cur[2].append(l)
    i += 1
flush()
open(sys.argv[2], 'w', encoding='utf-8').write('# ' + lines[0] + '\n\n' + '\n\n'.join(out) + '\n')
print(sum(1 for o in out if o.startswith('**')), 'páginas')
