#!/usr/bin/env bash
# IA · TERCER JURADO DEL VIOLÍN — Ravero frente a TU-Note (un violinista profesional en sala anecoica).
# ============================================================================
# Por qué (11-13): el jurado 2 de detector-violin.sh (cuerdas de producción separadas con demucs) da por MÁQUINA a
# un violín real y seco (TU-Note: −1,8 a −4,5; su lado real va de +0,5 a +5,4): juzga «cuerda dentro de una mezcla
# con pads», no violín. El jurado 1 (Medley) sí da TU-Note por real (+10 a +12,5). Para la regla de los dos jurados
# hace falta un segundo jurado con lo real de OTRO lado: TU-Note (otra sala, otro violín, notas sueltas + pares de
# dos notas + piezas, dos micros).
#   Lado real:  TU-Note entero, los DOS micros (DPA y BuK) agrupados por TOMA (Solo_05, TwoNote_20, SampLib_01):
#               la misma interpretación con dos micros no puede caer a los dos lados del pliegue.
#   Lado Ravero: los clips de violín ya fabricados por detector-violin.sh (lead, instrument, strings).
#   Control:    violines de Medley (que NO ha visto) tienen que salir REALES; si salen máquina, el jurado solo aprendió
#               «este violín en esta sala» y no vale. Además puntúa Iowa en crudo (nuestro banco antes de Ravero).
# Licencia de TU-Note: CC BY-ND 4.0 → solo para medir, fuera del repo (~/.local/share/mesa-ia/datos/tu-note/).
# Uso: bash scripts/ia/detector-violin-tunote.sh [epocas=15]   (tras el barrido nocturno, nunca encima)
set -u
cd "$(dirname "$0")/../.."
PY=~/.local/share/mesa-ia/.venv/bin/python
EPOCAS=${1:-15}
ORIGEN=~/.local/share/mesa-ia/datos/tu-note/extraido/WAV
REALES=~/.local/share/mesa-ia/datos/reales/violin-tunote
CONTROL=~/.local/share/mesa-ia/datos/control-violin3
mkdir -p "$REALES"
echo "=== $(date '+%F %T') tercer jurado del violín (TU-Note)"

# Recorte reanudable: prefijo «<toma>__<micro>» → el grupo (lo de antes del primer «__») junta los dos micros.
for tipo in Solo TwoNote SingleSounds; do
  for micro in DPA BuK; do
    for wav in "$ORIGEN/$tipo/$micro"/*.wav; do
      [ -s "$wav" ] || continue
      numero=$(basename "$wav" .wav | grep -oE '[0-9]+$')
      case $tipo in Solo) toma="Solo_$numero";; TwoNote) toma="TwoNote_$numero";; *) toma="SampLib_$numero";; esac
      ls "$REALES/${toma}__${micro}__"*.wav >/dev/null 2>&1 && continue
      nice -n 15 "$PY" scripts/ia/recortar-clips.py "$wav" "$REALES" "${toma}__${micro}" >/dev/null 2>&1 || echo "✗ recorte $wav"
    done
  done
done
echo "reales (jurado 3): $(ls "$REALES" | wc -l) clips de $(ls "$REALES" | sed -E 's/__.*$//' | sort -u | wc -l) tomas"

for pliegue in 0 1 2 3; do
  echo "##### JURADO 3 · PLIEGUE $pliegue"
  nice -n 5 "$PY" scripts/ia/detector.py entrenar --pistas=lead,instrument,strings --reales-carpeta "$REALES" --epocas "$EPOCAS" --pliegue "$pliegue" --nombre "violin3-p$pliegue" 2>&1 | grep -v Warning | grep -vE "^época +[0-9]+/"
done
nice -n 5 "$PY" scripts/ia/detector.py resumir --nombre violin3 2>&1 | grep -v Warning

# Control: 300 clips de Medley violín (instrument_id 7), repartidos entre canciones, y el banco de Iowa en crudo.
rm -rf "$CONTROL"; mkdir -p "$CONTROL/medley" "$CONTROL/iowa"
"$PY" - "$CONTROL/medley" <<'PYTHON'
import csv, os, sys, random
from pathlib import Path
base = Path.home() / ".local/share/mesa-ia/datos/medley-solos"
por_cancion = {}
for fila in csv.DictReader(open(base / "metadata.csv")):
    if fila["instrument_id"] != "7":
        continue
    ruta = base / "clips" / f"Medley-solos-DB_{fila['subset']}-{fila['instrument_id']}_{fila['uuid4']}.wav"
    if ruta.exists():
        por_cancion.setdefault(fila["song_id"], []).append(ruta)
azar = random.Random(7)
for cancion, rutas in por_cancion.items():
    for ruta in azar.sample(rutas, min(len(rutas), max(1, 300 // len(por_cancion)))):
        os.symlink(ruta, Path(sys.argv[1]) / f"medley{cancion}__{ruta.stem}.wav")
PYTHON
for flac in assets/multisamples/ready-lite/violin-iowa/*.flac; do
  nice -n 15 "$PY" scripts/ia/recortar-clips.py "$flac" "$CONTROL/iowa" "iowa__$(basename "$flac" .flac)" >/dev/null 2>&1
done
for lado in medley iowa; do
  echo "##### CONTROL · $lado ($(ls "$CONTROL/$lado" | wc -l) clips) — media de jurado 3, jurado 1 y jurado 2"
  for juez in violin3 violin violin2; do
    nice -n 5 "$PY" scripts/ia/detector.py puntuar --nombre "$juez" "$CONTROL/$lado" 2>/dev/null | grep logito \
      | awk -v juez="$juez" '{ n = $0; sub(/.*\(/, "", n); sub(/ clips.*/, "", n); suma += $1 * n; total += n }
                             END { if (total) printf "  %-8s media %+.2f (%d clips)\n", juez, suma / total, total }'
  done
done
echo "=== $(date '+%F %T') FIN"
