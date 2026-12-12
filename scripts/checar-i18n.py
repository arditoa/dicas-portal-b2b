#!/usr/bin/env python3
# 12/12/2026 — varredura de idioma do app (PT/EN/ES).
# 1) chaves que existem em PT e faltam em EN ou ES (src/lib/i18n.tsx);
# 2) textos em português escritos direto nas telas (fora do t()), por arquivo.
# Uso: python3 scripts/checar-i18n.py            (resumo)
#      python3 scripts/checar-i18n.py --tudo     (lista todas as linhas)
import os, re, sys
RAIZ = os.path.join(os.path.dirname(__file__), '..')
I18N = os.path.join(RAIZ, 'src/lib/i18n.tsx')
s = open(I18N, encoding='utf-8').read()
def chaves(nome):
    i = s.index(f'const {nome}: Dic = {{'); j = s.index('\n};', i)
    return set(re.findall(r"^\s*'([^']+)':", s[i:j], re.M))
pt, en, es = chaves('pt'), chaves('en'), chaves('es')
print(f'Chaves: PT {len(pt)} · EN {len(en)} · ES {len(es)}')
for nome, d in (('EN', en), ('ES', es)):
    falta = sorted(pt - d)
    print(f'\nFaltam em {nome}: {len(falta)}')
    for k in falta: print('  ', k)

# telas do público (o Modo parceiro e o Modo equipe ficam só em PT por enquanto)
PASTAS = ['src/app', 'src/components']
IGNORAR = ('src/app/adm', 'src/app/parceiro', 'src/components/parceiro', 'src/components/adm', 'src/app/business/cadastro')
ACENTO = re.compile(r"[ãõáéíóúâêôçÃÕÁÉÍÓÚÂÊÔÇ]")
PALAVRAS = re.compile(r"\b(você|não|para|com|sem|seu|sua|seus|suas|aqui|agora|hoje|lugar|lugares|Ver|Entrar|Sair|Salvar|Cancelar|Fechar|Voltar|Buscar|Cupons?|Festas?)\b")
TEXTO_JSX = re.compile(r">([^<>{}]*[A-Za-zÀ-ÿ][^<>{}]*)<")
LITERAL = re.compile(r"(?:titulo|title|label|placeholder|txt|rotulo|sub|accessibilityLabel)\s*[:=]\s*['\"`]([^'\"`]{3,})['\"`]")
achados = {}
for pasta in PASTAS:
    for raiz, _, arqs in os.walk(os.path.join(RAIZ, pasta)):
        rel_raiz = os.path.relpath(raiz, RAIZ)
        if rel_raiz.startswith(IGNORAR): continue
        for a in arqs:
            if not a.endswith('.tsx'): continue
            rel = os.path.join(rel_raiz, a)
            for n, linha in enumerate(open(os.path.join(raiz, a), encoding='utf-8'), 1):
                l = linha.strip()
                if l.startswith('//') or l.startswith('*') or l.startswith('{/*'): continue
                for m in list(TEXTO_JSX.finditer(linha)) + list(LITERAL.finditer(linha)):
                    txt = m.group(1).strip()
                    if txt and (ACENTO.search(txt) or PALAVRAS.search(txt)):
                        achados.setdefault(rel, []).append((n, txt[:80]))
total = sum(len(v) for v in achados.values())
print(f'\nTextos em português fora do t(): {total} em {len(achados)} arquivos (telas do público)')
for rel, itens in sorted(achados.items(), key=lambda x: -len(x[1])):
    print(f'  {len(itens):4d}  {rel}')
    if '--tudo' in sys.argv:
        for n, t in itens: print(f'          {n}: {t}')
