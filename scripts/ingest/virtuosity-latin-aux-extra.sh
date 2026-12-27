#!/usr/bin/env bash
# ============================================================================
# Percusión latina auxiliar EXTRA (Virtuosity Drums, CC0-1.0) — 2ª tanda.
# https://github.com/sfzinstruments/virtuosity_drums
#
# Completa la capa latin-aux (claves/cowbell/güiro ya integradas 2026-06-17)
# con las piezas que quedaban del plan CC0: TIMBALES (13"/14", el hueco que
# la salsa llevaba pidiendo), MARACAS (shaker), CABASA y AGOGÓ (hi/lo).
# Mismo esquema que la 1ª tanda: 4 round-robin por pieza, mp3 mono 44.1k 128k,
# una velocidad media-fuerte (el motor pone el nivel; el rr pone la vida).
#
# Uso:  bash scripts/ingest/virtuosity-latin-aux-extra.sh
# ============================================================================
set -euo pipefail

REPO_RAW="https://raw.githubusercontent.com/sfzinstruments/virtuosity_drums/master/Samples"
OUT_BASE="assets/multisamples/ready-lite/latin-aux"
RAW_DIR="assets/multisamples/raw/virtuosity-latin"   # gitignored
mkdir -p "$RAW_DIR"

# pieza|rr-destino|ruta-origen-relativa-a-Samples
PLAN=$(cat <<'EOF'
timbale-hi|1|perc/oh/timbales/timb13_vl3_rr1.wav
timbale-hi|2|perc/oh/timbales/timb13_vl3_rr2.wav
timbale-hi|3|perc/oh/timbales/timb13_vl3_rr3.wav
timbale-hi|4|perc/oh/timbales/timb13_vl3_rr4.wav
timbale-lo|1|perc/oh/timbales/timb14_vl3_rr1.wav
timbale-lo|2|perc/oh/timbales/timb14_vl3_rr2.wav
timbale-lo|3|perc/oh/timbales/timb14_vl3_rr3.wav
timbale-lo|4|perc/oh/timbales/timb14_vl3_rr4.wav
maracas|1|perc/close/shaker/LShaker_Shake1D_rr1_Close.wav
maracas|2|perc/close/shaker/LShaker_Shake1D_rr2_Close.wav
maracas|3|perc/close/shaker/LShaker_Shake1D_rr3_Close.wav
maracas|4|perc/close/shaker/LShaker_Shake1D_rr4_Close.wav
cabasa|1|perc/close/cabasa/Cabasa1_Rub_v2_rr1_Close.wav
cabasa|2|perc/close/cabasa/Cabasa1_Rub_v2_rr2_Close.wav
cabasa|3|perc/close/cabasa/Cabasa1_Rub_v2_rr3_Close.wav
cabasa|4|perc/close/cabasa/Cabasa1_Rub_v2_rr4_Close.wav
agogo-hi|1|perc/close/agogo/Agogo_High_v2_rr1_Close.wav
agogo-hi|2|perc/close/agogo/Agogo_High_v2_rr2_Close.wav
agogo-hi|3|perc/close/agogo/Agogo_High_v2_rr3_Close.wav
agogo-hi|4|perc/close/agogo/Agogo_High_v2_rr4_Close.wav
agogo-lo|1|perc/close/agogo/Agogo_Low_v2_rr1_Close.wav
agogo-lo|2|perc/close/agogo/Agogo_Low_v2_rr2_Close.wav
agogo-lo|3|perc/close/agogo/Agogo_Low_v2_rr3_Close.wav
agogo-lo|4|perc/close/agogo/Agogo_Low_v2_rr4_Close.wav
EOF
)

count=0
while IFS='|' read -r pieza rr srcpath; do
  [ -z "$pieza" ] && continue
  outdir="$OUT_BASE/$pieza"
  mkdir -p "$outdir"
  raw="$RAW_DIR/$(basename "$srcpath")"
  out="$outdir/$pieza-$rr.mp3"
  if [ ! -f "$raw" ]; then
    echo "  ↓ $srcpath"
    curl -sfL "$REPO_RAW/$srcpath" -o "$raw"
  fi
  # Peak-normalizar a -1.5 dB (como la 1ª tanda: la pieza aporta timbre, el motor el nivel)
  # + recortar silencio de CABEZA solamente (nunca la cola — gotcha del kick 3KB).
  ffmpeg -y -v error -i "$raw" \
    -af "silenceremove=start_periods=1:start_threshold=-60dB,volume=$(ffmpeg -i "$raw" -af volumedetect -f null - 2>&1 | grep max_volume | sed 's/.*max_volume: \(-\?[0-9.]*\) dB/\1/' | awk '{printf "%.1f", -1.5 - $1}')dB" \
    -ac 1 -ar 44100 -b:a 128k "$out"
  count=$((count + 1))
done <<< "$PLAN"

echo "OK: $count archivos procesados en $OUT_BASE/{timbale-hi,timbale-lo,maracas,cabasa,agogo-hi,agogo-lo}/"
