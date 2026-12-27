#!/usr/bin/env bash
# BANCO DE TIMBRE · jurado de BAJO DE CLUB: el bajo separado con demucs de las referencias de producción de club
# (referencias/<género>/, privadas) → ~/.local/share/mesa-ia/datos/reales/bajos-club/<género>__<pista>__NNN.wav.
# Reanudable (salta lo ya separado) y con hora tope (--hasta=HH:MM) para no pisar al barrido nocturno de las 03:30.
# Después: npm run timbre:referencias (crea los perfiles «bajo-club:<género>» del jurado de producción).
set -u
cd "$(dirname "$0")/../.."
HASTA=${1:-23:59}
PYOIDO=~/.local/share/mesa-oido/.venv/bin/python; PYIA=~/.local/share/mesa-ia/.venv/bin/python
R=~/.local/share/mesa-ia/datos/reales/bajos-club; T=~/.local/share/mesa-ia/datos/demucs-tmp-bajos; mkdir -p "$R" "$T"
for genero in house deephouse techhouse techno hardtechno minimal trance psytrance goa acid; do
  for wav in referencias/"$genero"/*.wav; do
    [ -s "$wav" ] || continue
    [[ "$(date +%H:%M)" > "$HASTA" ]] && { echo "hora tope $HASTA: sigo otra noche"; rm -rf "$T"; exit 0; }
    nombre=$(basename "$wav" .wav)
    ls "$R/${genero}__${nombre}__"*.wav >/dev/null 2>&1 && continue
    nice -n 10 "$PYOIDO" -m demucs -n htdemucs --two-stems=bass -o "$T" "$wav" >/dev/null 2>&1
    stem="$T/htdemucs/$nombre/bass.wav"
    [ -s "$stem" ] && nice -n 10 "$PYIA" scripts/ia/recortar-clips.py "$stem" "$R" "${genero}__${nombre}" >/dev/null 2>&1 || echo "✗ $wav"
    rm -rf "$T/htdemucs/$nombre"
  done
done
rm -rf "$T"
echo "bajos de club: $(ls "$R" | wc -l) clips de $(ls "$R" | sed -E 's/__[0-9]+\.wav$//' | sort -u | wc -l) pistas"
