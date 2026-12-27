#!/usr/bin/env bash
# IA · JURADO MIXTO DEL VIOLÍN — Ravero frente a TU-Note + Medley juntos (lo real con sala y sin sala).
# ============================================================================
# Por qué (11-13): cada jurado de violín premia SU forma de grabar. El de Medley (violin) da por máquina lo seco; el
# de producción (violin2) da por máquina a un violinista real y seco; el de TU-Note (violin3, detector-violin-tunote.sh)
# da por máquina a Medley (−2,7) y por real a Iowa en crudo (+0,5): aprendió «sin sala». Con las dos grabaciones en el
# lado real, «sala sí / sala no» deja de separar y solo queda lo que tiene el violín.
#   Lado real:  los clips de TU-Note ya recortados (por toma, dos micros juntos) + Medley violín recortado a ~85 clips
#               por canción (equilibrio: ~3.000 y ~3.000).
#   Lado Ravero: los clips de violín de detector-violin.sh (lead, instrument, strings).
#   CONTROL (lo que decide si vale): cada grabación real puntuada por el pliegue que NO la vio
#               (canciones_reales_por_logito del resumen). Vale si las DOS fuentes salen reales por separado.
#               Aparte, sin ver: Iowa en crudo (nuestro banco antes de Ravero).
# Uso: bash scripts/ia/detector-violin-mixto.sh [epocas=15]   (requiere haber recortado TU-Note con detector-violin-tunote.sh)
set -u
cd "$(dirname "$0")/../.."
PY=~/.local/share/mesa-ia/.venv/bin/python
EPOCAS=${1:-15}
TUNOTE=~/.local/share/mesa-ia/datos/reales/violin-tunote
REALES=~/.local/share/mesa-ia/datos/reales/violin-mixto
CONTROL_IOWA=~/.local/share/mesa-ia/datos/control-violin3/iowa
NOMBRE=violin4
echo "=== $(date '+%F %T') jurado mixto del violín (TU-Note + Medley)"
[ "$(ls "$TUNOTE" 2>/dev/null | wc -l)" -gt 1000 ] || { echo "✗ faltan los clips de TU-Note: corre antes detector-violin-tunote.sh"; exit 1; }

rm -rf "$REALES"; mkdir -p "$REALES"
for clip in "$TUNOTE"/*.wav; do ln -s "$clip" "$REALES/tunote$(basename "$clip")"; done
"$PY" - "$REALES" <<'PYTHON'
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
    for ruta in azar.sample(rutas, min(len(rutas), 85)):
        os.symlink(ruta, Path(sys.argv[1]) / f"medley{cancion}__{ruta.stem}.wav")
PYTHON
echo "reales: $(ls "$REALES" | grep -c '^tunote') clips de TU-Note · $(ls "$REALES" | grep -c '^medley') de Medley"

for pliegue in 0 1 2 3; do
  echo "##### JURADO MIXTO · PLIEGUE $pliegue"
  nice -n 5 "$PY" scripts/ia/detector.py entrenar --pistas=lead,instrument,strings --reales-carpeta "$REALES" --epocas "$EPOCAS" --pliegue "$pliegue" --nombre "$NOMBRE-p$pliegue" 2>&1 | grep -v Warning | grep -vE "^época +[0-9]+/"
done
nice -n 5 "$PY" scripts/ia/detector.py resumir --nombre "$NOMBRE" 2>&1 | grep -v Warning

echo "##### CONTROL · cada grabación real con el pliegue que no la vio"
"$PY" - "$NOMBRE" <<'PYTHON'
import json, sys, statistics
from pathlib import Path
resumen = json.loads((Path.home() / f".local/share/mesa-ia/modelos/detector-{sys.argv[1]}-resumen.json").read_text())
reales = resumen["canciones_reales_por_logito"]
caras = list(resumen["caras_por_logito"].values())
for fuente in ("medley", "tunote"):
    valores = [valor for grupo, valor in reales.items() if grupo.split(":", 1)[1].startswith(fuente)]
    if not valores:
        print(f"  {fuente}: sin grabaciones"); continue
    por_debajo = sum(valor < max(caras) for valor in valores)
    print(f"  {fuente:7s} mediana {statistics.median(valores):+.2f} · de {min(valores):+.1f} a {max(valores):+.1f} · {len(valores)} grabaciones"
          f" · {por_debajo} por debajo de la mejor cara de Ravero ({max(caras):+.1f})")
print(f"  ravero  mediana {statistics.median(caras):+.2f} · de {min(caras):+.1f} a {max(caras):+.1f} · {len(caras)} caras")
PYTHON
echo "##### APARTE · Iowa en crudo ($(ls "$CONTROL_IOWA" 2>/dev/null | wc -l) clips, no visto)"
nice -n 5 "$PY" scripts/ia/detector.py puntuar --nombre "$NOMBRE" "$CONTROL_IOWA" 2>/dev/null | grep logito \
  | awk '{ n = $0; sub(/.*\(/, "", n); sub(/ clips.*/, "", n); suma += $1 * n; total += n }
         END { if (total) printf "  media %+.2f (%d clips)\n", suma / total, total }'
echo "=== $(date '+%F %T') FIN"
