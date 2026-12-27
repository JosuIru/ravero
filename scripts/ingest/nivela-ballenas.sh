#!/usr/bin/env bash
# ============================================================================
# NIVELADO DE LAS BALLENAS VETERANAS a la referencia whale-low.mp3.
#
# Oído 2026-07-30: "súbele a las demás para que se escuchen bien". whale-low estaba
# 14 dB por encima del resto de ballenas del repo —de ahí que fuera la única que se
# oía—, y las que se descargaron después se habían normalizado a la referencia
# EQUIVOCADA (la media −33 dB de whale-song, que es la que nadie oía).
#
# Las voces de NOAA se regeneran desde su fuente (scripts/ingest/noaa-whales.sh, sin
# pérdida añadida). Estas cinco no: whale-song/whale-low vinieron de Freesound (haría
# falta el token del usuario) y las del NPS llevan un recorte curado a mano en julio
# que re-descargar destruiría. Así que se les sube la ganancia sobre el mp3 y se
# reencodean a 128 kbps —por encima de los 96k originales— para que la segunda
# generación no se note. Son reversibles: están versionadas (git checkout).
#
# Criterio de nivel idéntico al de noaa-whales.sh: se sube hasta tocar el primero de
# los dos topes (media −19 dB o pico −8 dB), tolerando 3 dB de limitación. Igualar
# solo por media obligaría a comer 5-8 dB de pico en la respiración y las llamadas
# cortas, que es aplastar el gesto en vez de subir el volumen.
#
# Uso:  bash scripts/ingest/nivela-ballenas.sh
# ============================================================================
set -euo pipefail

OUT="assets/atmosphere"
WEB="web-deploy/assets/atmosphere"
MEDIA_OBJETIVO=-19
PICO_OBJETIVO=-8
LIMITACION_TOLERADA=3
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

# whale-low NO entra: es la referencia.
VETERANAS="whale-song whale-moo whale-whup whale-breath whale-calf"

for nombre in $VETERANAS; do
  origen="$OUT/$nombre.mp3"
  [ -f "$origen" ] || { echo "  (falta $origen)"; continue; }
  medicion=$(ffmpeg -nostdin -i "$origen" -af volumedetect -f null /dev/null 2>&1)
  media=$(echo "$medicion" | grep -oP 'mean_volume: \K-?[0-9.]+')
  pico=$(echo "$medicion" | grep -oP 'max_volume: \K-?[0-9.]+')
  ganancia=$(python3 -c "print(round(min($MEDIA_OBJETIVO - ($media), $PICO_OBJETIVO + $LIMITACION_TOLERADA - ($pico)), 2))")
  techo=$(python3 -c "print(round(10**($PICO_OBJETIVO/20), 4))")
  printf "→ %-14s %6s dB / pico %6s dB  →  +%s dB\n" "$nombre" "$media" "$pico" "$ganancia"

  ffmpeg -nostdin -y -loglevel error -i "$origen" \
    -af "volume=${ganancia}dB,alimiter=limit=$techo:attack=20:release=400:level=disabled" \
    -ac 1 -ar 44100 -b:a 128k "$TMP/$nombre.mp3"
  mv "$TMP/$nombre.mp3" "$origen"
  [ -d "$WEB" ] && cp "$origen" "$WEB/$nombre.mp3"
  printf "   "; ffmpeg -nostdin -i "$origen" -af volumedetect -f null /dev/null 2>&1 \
    | grep -oE '(mean|max)_volume: -?[0-9.]+ dB' | tr '\n' ' '; echo
done

echo "[nivela-ballenas] referencia: whale-low (media −19 / pico −8 dB)"
