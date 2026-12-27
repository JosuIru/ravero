#!/usr/bin/env bash
# ============================================================================
# Descarga de SFX atmosféricos CC0 desde Freesound para el motor de atmósfera.
# Mismo método que los 8 one-shots existentes (whale/owl/thunder-distant...):
# busca CC0, baja el preview-hq-mp3 (no necesita OAuth), convierte a mono 44.1k.
#
# El TOKEN no se commitea (credencial del usuario). Pásalo por entorno:
#   FREESOUND_TOKEN=tu_token_de_40_chars  bash scripts/ingest/freesound-atmosphere.sh
# (consíguelo en https://freesound.org/apiv2/apply/ — la cadena de 40 chars)
#
# Cada entrada: nombre_destino|query de búsqueda. Edita la lista a gusto.
# ============================================================================
set -euo pipefail

if [ -z "${FREESOUND_TOKEN:-}" ]; then
  echo "ERROR: falta FREESOUND_TOKEN. Uso: FREESOUND_TOKEN=xxx bash $0"
  exit 1
fi
TOKEN="$FREESOUND_TOKEN"
OUT="assets/atmosphere"
WEB="web-deploy/assets/atmosphere"
mkdir -p "$OUT" "$WEB"

# Samples que vienen bien a ingravidez/cósmico (todos filtrables a CC0 en la query).
# Más variedad de truenos + texturas "otra dimensión".
LISTA=$(cat <<'EOF'
thunder-roll|thunder rumble distant storm
thunder-crack|thunder clap close
singing-bowl|tibetan singing bowl resonant
gong-deep|gong deep resonant hit
choir-ethereal|choir aahs ambient pad ethereal
wind-cosmic|wind drone deep space rumble
EOF
)

descargadas=0
while IFS='|' read -r nombre query; do
  [ -z "$nombre" ] && continue
  echo "→ $nombre  («$query»)"
  # Buscar el primer resultado CC0 ordenado por rating, pidiendo el preview-hq-mp3.
  url=$(curl -fsS -G "https://freesound.org/apiv2/search/text/" \
    --data-urlencode "query=$query" \
    --data-urlencode "filter=license:\"Creative Commons 0\"" \
    --data-urlencode "sort=rating_desc" \
    --data-urlencode "page_size=1" \
    --data-urlencode "fields=previews" \
    --data-urlencode "token=$TOKEN" \
    | grep -o '"preview-hq-mp3": *"[^"]*"' | head -1 | sed 's/.*"preview-hq-mp3": *"//; s/"$//')
  if [ -z "$url" ]; then echo "  (sin resultado CC0)"; continue; fi
  raw="/tmp/fs_${nombre}.mp3"
  curl -fsSL "$url" -o "$raw"
  # Mono 44.1k, loudnorm suave (consistente con los one-shots existentes).
  ffmpeg -nostdin -y -loglevel error -i "$raw" -ac 1 -ar 44100 -af "loudnorm=I=-20:TP=-2" "$OUT/$nombre.mp3"
  cp "$OUT/$nombre.mp3" "$WEB/$nombre.mp3"
  descargadas=$((descargadas + 1))
done <<< "$LISTA"

echo "[freesound-atmosphere] $descargadas samples → $OUT (+ web-deploy)"
echo "Recuerda registrarlos en ONESHOT_FILES / el género en src/audio/atmosphere-layer.js"
