#!/usr/bin/env bash
# IA · DETECTOR DE VIOLÍN CON DOS JURADOS — la cadena entera (docs/PLAN-IA-2026-11-09.md, F3 cerrado → F2 cuerdas).
# ============================================================================
# El violín DDSP se cerró como negativo (11-11: «suenan mal los tres», incluido el sampler). Lo que sí ha dado dos
# arreglos reales en guitarra es el detector «suena a máquina», así que se aplica al violín del sampler:
#   Lado Ravero: el violín solo de las caras de celtic (lead), classical/orchestral/gypsyswing (lead), balkan
#                (instrument) y country (strings), 45 s desde el 45 (fabricar-ravero.js, reanudable).
#   Jurado 1:    Medley-solos-DB violín (instrument_id 7: 5.971 clips, 36 canciones, micro en sala).
#   Jurado 2:    las cuerdas de las referencias de producción (orchestral, balkan, cinematic, medieval), separadas
#                con demucs htdemucs_6s —no hay stem de cuerdas: va el `other`, que también lleva pads: jurado
#                orientativo— y recortadas al mismo formato.
# Regla (11-10): un cambio se queda cuando lo confirman los dos jurados o el oído. El jurado 1 solo premiaba su
# tipo de grabación en guitarra (la pantalla).
# Uso: bash scripts/ia/detector-violin.sh [epocas=15]   (programado tras el barrido nocturno, nunca encima)
set -u
cd "$(dirname "$0")/../.."
PY=~/.local/share/mesa-ia/.venv/bin/python; PYOIDO=~/.local/share/mesa-oido/.venv/bin/python
EPOCAS=${1:-15}; L=~/.local/share/mesa-ia/logs
echo "=== $(date '+%F %T') detector de violín"
nice -n 10 node scripts/ia/fabricar-ravero.js --generos=celtic,classical,orchestral,gypsyswing --pistas=lead --semillas=7 --segundos=45 --desde=45 --caras-max=5 --paralelo=1
nice -n 10 node scripts/ia/fabricar-ravero.js --generos=balkan --pistas=instrument --semillas=7 --segundos=45 --desde=45 --caras-max=5 --paralelo=1
# OJO (11-12): en balada-carretera y cajun el fiddle es el SOLISTA (pista lead) y no hay pista strings: esas dos caras
# salen «mudo / sin respuesta» y es correcto (no es un fallo del motor; las otras caras de country sí tocan strings).
nice -n 10 node scripts/ia/fabricar-ravero.js --generos=country --pistas=strings --semillas=7 --segundos=45 --desde=45 --caras-max=4 --paralelo=1
echo "ravero: lead $(ls ~/.local/share/mesa-ia/datos/ravero/lead 2>/dev/null | wc -l) · instrument $(ls ~/.local/share/mesa-ia/datos/ravero/instrument 2>/dev/null | wc -l) · strings $(ls ~/.local/share/mesa-ia/datos/ravero/strings 2>/dev/null | wc -l) clips"
R=~/.local/share/mesa-ia/datos/reales/cuerdas-produccion; mkdir -p "$R"; T=~/.local/share/mesa-ia/datos/demucs-tmp-cuerdas; mkdir -p "$T"
for genero in orchestral balkan cinematic medieval; do
  for wav in referencias/"$genero"/*.wav; do
    [ -s "$wav" ] || continue; nombre=$(basename "$wav" .wav)
    ls "$R/${genero}__${nombre}__"*.wav >/dev/null 2>&1 && continue
    nice -n 10 "$PYOIDO" -m demucs -n htdemucs_6s --two-stems=other -o "$T" "$wav" >/dev/null 2>&1
    stem="$T/htdemucs_6s/$nombre/other.wav"
    [ -s "$stem" ] && nice -n 10 "$PY" scripts/ia/recortar-clips.py "$stem" "$R" "${genero}__${nombre}" >/dev/null 2>&1 || echo "✗ demucs $wav"
  done
done
rm -rf "$T"
echo "reales (jurado 2): $(ls "$R" | wc -l) clips de $(ls "$R" | sed -E 's/__[0-9]+\.wav$//' | sort -u | wc -l) pistas"
for pliegue in 0 1 2 3; do
  echo "##### JURADO 1 · PLIEGUE $pliegue"
  nice -n 5 "$PY" scripts/ia/detector.py entrenar --pistas=lead,instrument,strings --medley-instrumento=7 --epocas "$EPOCAS" --pliegue "$pliegue" --nombre "violin-p$pliegue" 2>&1 | grep -v Warning | grep -vE "^época +[0-9]+/"
done
nice -n 5 "$PY" scripts/ia/detector.py resumir --nombre violin 2>&1 | grep -v Warning
for pliegue in 0 1 2 3; do
  echo "##### JURADO 2 · PLIEGUE $pliegue"
  nice -n 5 "$PY" scripts/ia/detector.py entrenar --pistas=lead,instrument,strings --reales-carpeta "$R" --epocas "$EPOCAS" --pliegue "$pliegue" --nombre "violin2-p$pliegue" 2>&1 | grep -v Warning | grep -vE "^época +[0-9]+/"
done
nice -n 5 "$PY" scripts/ia/detector.py resumir --nombre violin2 2>&1 | grep -v Warning
echo "=== $(date '+%F %T') FIN"
