#!/usr/bin/env bash
# ============================================================================
# Kit ROCK con capas de velocity + kit de ESCOBILLAS (jazz) desde Unruly Drums
# (karoryfer, CC0-1.0). https://github.com/sfzinstruments/karoryfer.unruly-drums
#
# - drumkit-rock: pasa de 1 sample/pieza a 3 BANDAS de velocity × 2 round-robin
#   (golpe duro con más punch/brillo), mismo esquema que el acústico Virtuosity.
# - drumkit-brush (NUEVO): kit de escobillas de jazz (snare con escobilla + barrido
#   "stir", hi-hat/ride/crash de escobilla). El sonido icónico del jazz suave.
#
# Esquema de salida: {pieza}-v{1,2,3}-{1,2}.wav · uso: bash este-script.sh
# ============================================================================
set -euo pipefail

RAW="https://raw.githubusercontent.com/sfzinstruments/karoryfer.unruly-drums/main/Samples"
ROCK_DIR="assets/multisamples/ready-lite/drumkit-rock"
BRUSH_DIR="assets/multisamples/ready-lite/drumkit-brush"
RAW_CACHE="assets/multisamples/raw/unruly"   # gitignored
mkdir -p "$ROCK_DIR" "$BRUSH_DIR" "$RAW_CACHE"

# pieza|banda|rr|ruta-origen (relativa a Samples). vl elegidos con separación dinámica.
# ROCK: punch → bandas en vl medio-alto (2/4/5 kick·crash·ride, 3/5/7 snare·hihat).
ROCK_PLAN=$(cat <<'EOF'
kick|1|1|k20/cl/rr1/kick_rcshank_vl2_rr1.flac
kick|1|2|k20/cl/rr2/kick_rcshank_vl2_rr2.flac
kick|2|1|k20/cl/rr1/kick_rcshank_vl4_rr1.flac
kick|2|2|k20/cl/rr2/kick_rcshank_vl4_rr2.flac
kick|3|1|k20/cl/rr1/kick_rcshank_vl5_rr1.flac
kick|3|2|k20/cl/rr2/kick_rcshank_vl5_rr2.flac
snare|1|1|s14/top/rr1/s14_center_vl3_rr1.flac
snare|1|2|s14/top/rr2/s14_center_vl3_rr2.flac
snare|2|1|s14/top/rr1/s14_center_vl5_rr1.flac
snare|2|2|s14/top/rr2/s14_center_vl5_rr2.flac
snare|3|1|s14/top/rr1/s14_center_vl7_rr1.flac
snare|3|2|s14/top/rr2/s14_center_vl7_rr2.flac
hihat|1|1|h14/cl/rr1/hh_closed_tip_vl2_rr1.flac
hihat|1|2|h14/cl/rr2/hh_closed_tip_vl2_rr2.flac
hihat|2|1|h14/cl/rr1/hh_closed_tip_vl4_rr1.flac
hihat|2|2|h14/cl/rr2/hh_closed_tip_vl4_rr2.flac
hihat|3|1|h14/cl/rr1/hh_closed_tip_vl6_rr1.flac
hihat|3|2|h14/cl/rr2/hh_closed_tip_vl6_rr2.flac
hihat-open|1|1|h14/cl/rr1/hh_open_tip_vl2_rr1.flac
hihat-open|1|2|h14/cl/rr2/hh_open_tip_vl2_rr2.flac
hihat-open|2|1|h14/cl/rr1/hh_open_tip_vl4_rr1.flac
hihat-open|2|2|h14/cl/rr2/hh_open_tip_vl4_rr2.flac
hihat-open|3|1|h14/cl/rr1/hh_open_tip_vl5_rr1.flac
hihat-open|3|2|h14/cl/rr2/hh_open_tip_vl5_rr2.flac
crash|1|1|c16/cl/rr1/cr_bow_vl2_rr1.flac
crash|1|2|c16/cl/rr2/cr_bow_vl2_rr2.flac
crash|2|1|c16/cl/rr1/cr_bow_vl3_rr1.flac
crash|2|2|c16/cl/rr2/cr_bow_vl3_rr2.flac
crash|3|1|c16/cl/rr1/cr_bow_vl5_rr1.flac
crash|3|2|c16/cl/rr2/cr_bow_vl5_rr2.flac
ride|1|1|r20/cl/rr1/ride_bow_vl3_rr1.flac
ride|1|2|r20/cl/rr2/ride_bow_vl3_rr2.flac
ride|2|1|r20/cl/rr1/ride_bow_vl5_rr1.flac
ride|2|2|r20/cl/rr2/ride_bow_vl5_rr2.flac
ride|3|1|r20/cl/rr1/ride_bow_vl7_rr1.flac
ride|3|2|r20/cl/rr2/ride_bow_vl7_rr2.flac
EOF
)

# BRUSH (jazz): snare/hihat/ride/crash con ESCOBILLA. El snare alterna golpe de
# escobilla (b_center) y barrido "stir" (dl = nivel de barrido, no velocity) como
# round-robin → el característico "chh" del jazz. Kick suave (vl bajo).
BRUSH_PLAN=$(cat <<'EOF'
kick|1|1|k20/cl/rr1/kick_rcshank_vl1_rr1.flac
kick|1|2|k20/cl/rr2/kick_rcshank_vl1_rr2.flac
kick|2|1|k20/cl/rr1/kick_rcshank_vl2_rr1.flac
kick|2|2|k20/cl/rr2/kick_rcshank_vl2_rr2.flac
kick|3|1|k20/cl/rr1/kick_rcshank_vl3_rr1.flac
kick|3|2|k20/cl/rr2/kick_rcshank_vl3_rr2.flac
snare|1|1|s14/btm/rr1/s14_stir_dl1_rr1.flac
snare|1|2|s14/btm/rr1/s14_b_center_vl2_rr1.flac
snare|2|1|s14/btm/rr1/s14_b_center_vl3_rr1.flac
snare|2|2|s14/btm/rr2/s14_b_center_vl3_rr2.flac
snare|3|1|s14/btm/rr1/s14_b_center_vl5_rr1.flac
snare|3|2|s14/btm/rr2/s14_b_center_vl5_rr2.flac
hihat|1|1|h14/cl/rr1/hh_closed_brush_vl2_rr1.flac
hihat|1|2|h14/cl/rr2/hh_closed_brush_vl2_rr2.flac
hihat|2|1|h14/cl/rr1/hh_closed_brush_vl4_rr1.flac
hihat|2|2|h14/cl/rr2/hh_closed_brush_vl4_rr2.flac
hihat|3|1|h14/cl/rr1/hh_closed_brush_vl6_rr1.flac
hihat|3|2|h14/cl/rr2/hh_closed_brush_vl6_rr2.flac
hihat-open|1|1|h14/cl/rr1/hh_open_brush_vl2_rr1.flac
hihat-open|1|2|h14/cl/rr2/hh_open_brush_vl2_rr2.flac
hihat-open|2|1|h14/cl/rr1/hh_open_brush_vl3_rr1.flac
hihat-open|2|2|h14/cl/rr2/hh_open_brush_vl3_rr2.flac
hihat-open|3|1|h14/cl/rr1/hh_open_brush_vl4_rr1.flac
hihat-open|3|2|h14/cl/rr2/hh_open_brush_vl4_rr2.flac
crash|1|1|c16/cl/rr1/cr_brush_vl2_rr1.flac
crash|1|2|c16/cl/rr2/cr_brush_vl2_rr2.flac
crash|2|1|c16/cl/rr1/cr_brush_vl3_rr1.flac
crash|2|2|c16/cl/rr2/cr_brush_vl3_rr2.flac
crash|3|1|c16/cl/rr1/cr_brush_vl4_rr1.flac
crash|3|2|c16/cl/rr2/cr_brush_vl4_rr2.flac
ride|1|1|r20/cl/rr1/ride_brush_vl2_rr1.flac
ride|1|2|r20/cl/rr2/ride_brush_vl2_rr2.flac
ride|2|1|r20/cl/rr1/ride_brush_vl3_rr1.flac
ride|2|2|r20/cl/rr2/ride_brush_vl3_rr2.flac
ride|3|1|r20/cl/rr1/ride_brush_vl5_rr1.flac
ride|3|2|r20/cl/rr2/ride_brush_vl5_rr2.flac
EOF
)

procesar() {
  local plan="$1" outdir="$2" nombre="$3" n=0 fallos=0
  while IFS='|' read -r pieza banda rr src; do
    [ -z "$pieza" ] && continue
    local rawfile="$RAW_CACHE/$(echo "$src" | tr '/' '_')"
    local outfile="$outdir/${pieza}-v${banda}-${rr}.wav"
    if [ ! -f "$rawfile" ]; then
      if ! curl -fsSL "$RAW/$src" -o "$rawfile" 2>/dev/null; then
        echo "  MISS $src"; fallos=$((fallos+1)); continue
      fi
    fi
    # Peak-normalize a -1.5 dB (two-pass, preserva ataque); 44.1k 16bit mono; cola 1.4 s.
    local picoMax ganancia
    picoMax=$(ffmpeg -i "$rawfile" -af "volumedetect" -f null - 2>&1 | grep -oE 'max_volume: -?[0-9.]+ dB' | grep -oE '\-?[0-9.]+' | head -1)
    ganancia=$(awk "BEGIN { printf \"%.2f\", -1.5 - ($picoMax) }")
    ffmpeg -y -loglevel error -i "$rawfile" -ac 1 -ar 44100 -sample_fmt s16 \
      -af "volume=${ganancia}dB,atrim=0:1.4,afade=t=out:st=1.3:d=0.1" "$outfile"
    n=$((n+1))
  done <<< "$plan"
  echo "[$nombre] $n samples → $outdir (fallos: $fallos)"
}

procesar "$ROCK_PLAN" "$ROCK_DIR" "rock-velocity"
procesar "$BRUSH_PLAN" "$BRUSH_DIR" "jazz-brush"
