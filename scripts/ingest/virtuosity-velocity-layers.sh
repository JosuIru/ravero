#!/usr/bin/env bash
# ============================================================================
# Capas de velocity REALES para el kit acústico (Virtuosity Drums, CC0-1.0).
# https://github.com/sfzinstruments/virtuosity_drums
#
# El kit exportado antes usaba 4 variantes como round-robin ALEATORIO, ignorando
# la velocity. Aquí montamos 3 BANDAS de velocity (soft/mid/hard) × 2 round-robin
# por pieza desde los niveles vlN reales del banco → el TIMBRE cambia con la
# fuerza del golpe (no solo el volumen), que es lo que distingue una batería real
# de una caja de ritmos. El motor (real-drum-samples.js) elige banda por velocity
# y rr al azar dentro de la banda.
#
# Esquema de salida: {pieza}-v{1,2,3}-{1,2}.wav  (v1=soft, v2=mid, v3=hard)
# Uso:  bash scripts/ingest/virtuosity-velocity-layers.sh
# ============================================================================
set -euo pipefail

REPO_RAW="https://raw.githubusercontent.com/sfzinstruments/virtuosity_drums/master/Samples"
OUT_DIR="assets/multisamples/ready-lite/drumkit"
RAW_DIR="assets/multisamples/raw/virtuosity"   # gitignored
mkdir -p "$OUT_DIR" "$RAW_DIR"

# pieza|banda(1=soft 2=mid 3=hard)|rr|ruta-origen-relativa-a-Samples
# Bandas elegidas con separación dinámica clara; 2 rr por banda (anti-máquina).
PLAN=$(cat <<'EOF'
kick|1|1|kickmic/kick/kickmic_kick_snon_vl1_rr1.flac
kick|1|2|kickmic/kick/kickmic_kick_snon_vl1_rr2.flac
kick|2|1|kickmic/kick/kickmic_kick_snon_vl2_rr1.flac
kick|2|2|kickmic/kick/kickmic_kick_snon_vl2_rr2.flac
kick|3|1|kickmic/kick/kickmic_kick_snon_vl4_rr1.flac
kick|3|2|kickmic/kick/kickmic_kick_snon_vl4_rr2.flac
snare|1|1|snaremic/snare/snaremic_snare_center_vl9.flac
snare|1|2|snaremic/snare/snaremic_snare_center_vl10.flac
snare|2|1|snaremic/snare/snaremic_snare_center_vl22.flac
snare|2|2|snaremic/snare/snaremic_snare_center_vl23.flac
snare|3|1|snaremic/snare/snaremic_snare_center_vl34.flac
snare|3|2|snaremic/snare/snaremic_snare_center_vl35.flac
hihat|1|1|oh/hh/oh_hh_closed_vl1_rr1.flac
hihat|1|2|oh/hh/oh_hh_closed_vl1_rr2.flac
hihat|2|1|oh/hh/oh_hh_closed_vl2_rr1.flac
hihat|2|2|oh/hh/oh_hh_closed_vl2_rr2.flac
hihat|3|1|oh/hh/oh_hh_closed_vl4_rr1.flac
hihat|3|2|oh/hh/oh_hh_closed_vl4_rr2.flac
hihat-open|1|1|oh/hh/oh_hh_open_vl1_rr1.flac
hihat-open|1|2|oh/hh/oh_hh_open_vl1_rr2.flac
hihat-open|2|1|oh/hh/oh_hh_open_vl2_rr1.flac
hihat-open|2|2|oh/hh/oh_hh_open_vl2_rr2.flac
hihat-open|3|1|oh/hh/oh_hh_open_vl4_rr1.flac
hihat-open|3|2|oh/hh/oh_hh_open_vl4_rr2.flac
ride|1|1|oh/ride/oh_ride_ride_vl1_rr1.flac
ride|1|2|oh/ride/oh_ride_ride_vl1_rr2.flac
ride|2|1|oh/ride/oh_ride_ride_vl2_rr1.flac
ride|2|2|oh/ride/oh_ride_ride_vl2_rr2.flac
ride|3|1|oh/ride/oh_ride_ride_vl3_rr1.flac
ride|3|2|oh/ride/oh_ride_ride_vl3_rr2.flac
crash|1|1|oh/crash/oh_crash_crash_vl1_rr1.flac
crash|1|2|oh/crash/oh_crash_crash_vl1_rr2.flac
crash|2|1|oh/crash/oh_crash_crash_vl2_rr1.flac
crash|2|2|oh/crash/oh_crash_crash_vl2_rr2.flac
crash|3|1|oh/crash/oh_crash_crash_vl3_rr1.flac
crash|3|2|oh/crash/oh_crash_crash_vl3_rr2.flac
tom-hi|1|1|oh/htom/oh_htom_center_vl5.flac
tom-hi|1|2|oh/htom/oh_htom_center_vl6.flac
tom-hi|2|1|oh/htom/oh_htom_center_vl10.flac
tom-hi|2|2|oh/htom/oh_htom_center_vl11.flac
tom-hi|3|1|oh/htom/oh_htom_center_vl15.flac
tom-hi|3|2|oh/htom/oh_htom_center_vl16.flac
tom-lo|1|1|oh/ltom/oh_ltom_center_vl5.flac
tom-lo|1|2|oh/ltom/oh_ltom_center_vl6.flac
tom-lo|2|1|oh/ltom/oh_ltom_center_vl10.flac
tom-lo|2|2|oh/ltom/oh_ltom_center_vl11.flac
tom-lo|3|1|oh/ltom/oh_ltom_center_vl15.flac
tom-lo|3|2|oh/ltom/oh_ltom_center_vl16.flac
EOF
)

descargadas=0
while IFS='|' read -r pieza banda rr src; do
  [ -z "$pieza" ] && continue
  rawfile="$RAW_DIR/$(basename "$src")"
  outfile="$OUT_DIR/${pieza}-v${banda}-${rr}.wav"
  if [ ! -f "$rawfile" ]; then
    curl -fsSL "$REPO_RAW/$src" -o "$rawfile"
  fi
  # NORMALIZACIÓN DE PICO (two-pass) a -1.5 dB, preservando el ataque/envolvente:
  # cada capa aporta solo TIMBRE (el golpe fuerte trae más armónicos/brillo) y el
  # motor controla el NIVEL por velocity (vel × pieceGain). El rango natural era 18 dB
  # (brutal en crudo). Patrón estándar de velocity layers en un sampler.
  picoMax=$(ffmpeg -i "$rawfile" -af "volumedetect" -f null - 2>&1 | grep -oE 'max_volume: -?[0-9.]+ dB' | grep -oE '\-?[0-9.]+' | head -1)
  ganancia=$(awk "BEGIN { printf \"%.2f\", -1.5 - ($picoMax) }")
  ffmpeg -y -loglevel error -i "$rawfile" -ac 1 -ar 44100 -sample_fmt s16 \
    -af "volume=${ganancia}dB,atrim=0:1.2,afade=t=out:st=1.1:d=0.1" "$outfile"
  descargadas=$((descargadas + 1))
done <<< "$PLAN"

echo "[virtuosity-velocity] $descargadas samples → $OUT_DIR (esquema {pieza}-v{1,2,3}-{1,2}.wav)"
