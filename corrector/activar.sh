#!/bin/bash
# Publica el corrector: sesión en Cloudflare, servicio y clave de Claude.
# Trabaja en una copia fuera de iCloud para no sincronizar miles de archivos.
set -e
raiz="$(cd "$(dirname "$0")/.." && pwd)"
copia="$HOME/Library/Caches/hello-corrector"
mkdir -p "$copia/js"
rsync -a --delete --exclude node_modules --exclude .wrangler "$raiz/corrector" "$copia/"
rsync -a --delete "$raiz/js/" "$copia/js/"
cd "$copia/corrector"
npm install --silent --no-fund --no-audit
export WRANGLER_SEND_METRICS=false WRANGLER_OUTPUT_FILE_PATH="$copia/salida.ndjson"
rm -f "$WRANGLER_OUTPUT_FILE_PATH"
if ! npx wrangler whoami 2>/dev/null | grep -q "Account ID"; then
  echo; echo "1 de 3. Se abre Cloudflare: entra con Google y pulsa Allow (Autorizar)."
  npx wrangler login
fi
echo; echo "2 de 3. Publicando el servicio."
npx wrangler deploy
echo; echo "3 de 3. Pega la clave de Claude y pulsa Intro. No se verá al pegarla."
npx wrangler secret put ANTHROPIC_API_KEY
echo; echo "Listo. Escríbele «listo» a Claude."
