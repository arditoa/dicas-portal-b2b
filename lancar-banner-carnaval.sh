#!/bin/bash
# 09/12/2026 — Coloca em produção o banner "CARNAVAL 2027 · VEM AÍ" (Home e Trip).
# O banner já está no banco (migration 183, "No ar" no Modo equipe › Vitrine). O que falta é o app
# publicado saber tratar o toque "Quero ser avisada(o)" (aviso:carnaval2027) — isso sobe aqui, pelo ar, sem Apple.
# 09/12 (2ª versão): cartão próprio do Carnaval — contagem regressiva, AVISE-ME que grava e janela "O que vem por aí".
# Atenção: a atualização pelo ar leva tudo o que está pronto no app hoje (não só o banner).
# Uso: bash ~/Projetos/meu-app-isolado/lancar-banner-carnaval.sh
cd "$(dirname "$0")" || exit 1

echo "=== 1/3 Conferindo o app ==="
# Confere só o código do app (src/); a pasta antiga _removido_arquitetura_antiga tem erros e não vai para o app.
ERROS=$(npx tsc --noEmit -p . 2>&1 | grep -E "^src/")
if [ -n "$ERROS" ]; then echo "$ERROS"; echo "Erro no código do app. Nada foi enviado. Me mande o print desta tela."; exit 1; fi
echo "Código ok."

echo "=== 2/3 Guardando no histórico ==="
git add src lancar-banner-carnaval.sh atualizar-app.sh supabase-migration/183_banner_carnaval_vem_ai.sql 2>/dev/null
git commit -q -m "Banner Carnaval 2027 em clima de festa: confete caindo, serpentinas, máscara, blocos passando, contagem, Avise-me funcionando e janela O que vem por ai + ajustes do app de 09/12" && echo "Guardado." || echo "Nada novo para guardar."

echo "=== 3/3 Enviando para quem tem o app (iPhone e Android) ==="
bash ./atualizar-app.sh "Carnaval 2027 em clima de festa: confete caindo, serpentinas, máscara, blocos passando, contagem, Avise-me e O que vem por aí + ajustes de 09/12"
echo ""
echo "Para conferir quantas pessoas pediram aviso, rode no Supabase:"
echo "  select alvo, count(*) from avisos_interesse where alvo = 'carnaval2027' group by alvo;"
