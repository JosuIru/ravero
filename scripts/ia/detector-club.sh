#!/usr/bin/env bash
# IA · DETECTOR DE CLUB — la cadena entera en un comando (docs/PLAN-IA-2026-11-09.md, electrónicas).
# ============================================================================
# Lado Ravero: los clips de MEZCLA que fabricó `fabricar-ravero.js --pistas=mezcla` en
# ~/.local/share/mesa-ia/datos/ravero/mezcla/ (10 géneros de club × caras, 60 s desde el 60).
# Lado real: las referencias de club de referencias/<género>/*.wav (90 s de la mitad de cada pista,
# bajadas con `npm run referencias:bajar`; análisis privado, nada se versiona), recortadas aquí al
# MISMO formato (2,97 s, 44,1 kHz, mono) con el nombre de la pista como grupo, para que una misma
# canción no caiga a los dos lados del pliegue.
# La pregunta no es el acierto (será 1,0): es el ORDEN de las caras de club por logito y las bandas
# que delatan (graves 40-120, pegada 2-5 k, medios que cantan), con la cautela ya medida en guitarra:
# el detector exagera; señala, no decide.
# Uso: bash scripts/ia/detector-club.sh [epocas=15]
set -u
cd "$(dirname "$0")/../.."
PY=~/.local/share/mesa-ia/.venv/bin/python
EPOCAS=${1:-15}
REALES=~/.local/share/mesa-ia/datos/reales/club
GENEROS="house deephouse techhouse techno hardtechno minimal trance psytrance goa acid"

mkdir -p "$REALES"
for genero in $GENEROS; do
  for wav in referencias/"$genero"/*.wav; do
    [ -s "$wav" ] || continue
    nombre=$(basename "$wav" .wav)
    # ya recortada: se salta (los clips llevan el prefijo género__pista)
    ls "$REALES/${genero}__${nombre}__"*.wav >/dev/null 2>&1 && continue
    nice -n 10 "$PY" scripts/ia/recortar-clips.py "$wav" "$REALES" "${genero}__${nombre}" >/dev/null 2>&1 || echo "✗ recorte $wav"
  done
done
echo "reales: $(ls "$REALES" | wc -l) clips de $(ls "$REALES" | sed -E 's/__[0-9]+\.wav$//' | sort -u | wc -l) pistas · ravero: $(ls ~/.local/share/mesa-ia/datos/ravero/mezcla | wc -l) clips"

for pliegue in 0 1 2 3; do
  echo "##### PLIEGUE $pliegue"
  nice -n 5 "$PY" scripts/ia/detector.py entrenar --pistas=mezcla --reales-carpeta "$REALES" \
    --epocas "$EPOCAS" --pliegue "$pliegue" --nombre "club-p$pliegue" 2>&1 | grep -v Warning | grep -vE "^época +[0-9]+/"
done
nice -n 5 "$PY" scripts/ia/detector.py resumir --nombre club 2>&1 | grep -v Warning
