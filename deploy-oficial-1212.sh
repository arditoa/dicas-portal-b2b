#!/bin/bash
# 12/12/2026 — Deploy oficial: tudo o que foi feito de 09 a 12/12 (login Apple/Google, Conta com grupos que abrem e fecham,
# busca nova, cores dos banners e das faixas, Casas parceiras, Carnaval fofinho, Viaje/Museu desligáveis no Modo equipe).
# O que vai PELO AR (sem Apple/Google): telas, textos, cores, regras. O que NÃO vai pelo ar: mudança nativa.
# Neste pacote há uma mudança nativa no app.json (Android: bloqueio das permissões de fotos/vídeos) — ela só vale na
# PRÓXIMA versão da loja. Para a loja, depois deste script: eas build --platform all --profile production
# Uso: bash ~/Projetos/meu-app-isolado/deploy-oficial-1212.sh
cd "$(dirname "$0")" || exit 1

echo "=== 1/4 Conferindo o código do app ==="
ERROS=$(npx tsc --noEmit -p . 2>&1 | grep -E "^src/")
if [ -n "$ERROS" ]; then echo "$ERROS"; echo "Erro no código. Nada foi enviado. Me mande o print desta tela."; exit 1; fi
echo "Código ok."

echo "=== 2/4 Guardando no histórico ==="
git add src app.json scripts supabase-migration assets/images/fundos *.sh gerar-segredo-apple.py 2>/dev/null
git commit -q -m "App 12/12: login Apple/Google, Conta com grupos recolhíveis, busca com hoje na cidade, Carnaval mais fofo, Casas parceiras padronizadas, cartões Viaje/Museu desligáveis, mapa com localização real e categorias, fundo da cidade na Home (foto de SP), categoria Espiritualidade" && echo "Guardado." || echo "Nada novo para guardar."

echo "=== 3/4 Enviando para o GitHub (main) ==="
git push origin HEAD:main || echo "Aviso: o envio ao GitHub falhou (o app sobe mesmo assim no passo 4)."

echo "=== 4/4 Enviando para quem tem o app (iPhone e Android) ==="
read -p "Já testou no Expo Go (login Apple/Google, Conta, busca, Home)? Enviar agora? (s/n) " r
[ "$r" = "s" ] && bash ./atualizar-app.sh "Login com Apple e Google, Conta mais limpa, busca nova, Carnaval, ajustes de cores e telas"
echo "Pronto. Feche e abra o app duas vezes para pegar a atualização."
