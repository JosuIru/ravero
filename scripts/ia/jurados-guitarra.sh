#!/usr/bin/env bash
# IA · LOS DOS JURADOS DE GUITARRA EN UN COMANDO (docs/PLAN-IA-2026-11-09.md, F1, 2026-11-10).
# ============================================================================
# Renderiza la rítmica sola de unas caras (30 s desde el 30, semilla 7), la recorta a clips y la puntúa con
# los DOS detectores: `guitarra` (lado real = solos de Medley, grabados con micro en sala) y `guitarra2`
# (lado real = guitarra separada por demucs de las referencias de producción). Un cambio del motor se
# queda cuando lo confirman los dos o el oído: el 11-10 el jurado 1 pedía quitar la pantalla grabada
# (+9…+13) y el 2 no veía nada (0): era sesgo del tipo de grabación. Con el render por trozos, 6 caras
# tardan ~20 min de día.
# Uso: bash scripts/ia/jurados-guitarra.sh <nombre> [overrides-json] [genero:cara ...]
#   bash scripts/ia/jurados-guitarra.sh tras-el-cambio
#   bash scripts/ia/jurados-guitarra.sh sin-mordida '{"GUITARRA_MORDIDA_DE_REFERENCIA":false}' metal:power punk:oi
# Salida: logito por cara y jurado, con el cambio frente al resumen de cada jurado (más alto = menos máquina;
# lo real queda en +6…+10). Clips en ~/.local/share/mesa-ia/datos/jurados-<nombre>/guitar_rhythm/.
set -u
cd "$(dirname "$0")/../.."
PY=~/.local/share/mesa-ia/.venv/bin/python
NOMBRE=${1:?nombre de la tanda}; OVERRIDES=${2:-'{}'}; shift; shift 2>/dev/null
CARAS=${*:-"hardrock:riff-boogie hardrock:galope-heavy punk:oi punk:hardcore metal:power rock:powerpop"}
D=~/.local/share/mesa-ia/datos/jurados-$NOMBRE/guitar_rhythm; rm -rf "$D"; mkdir -p "$D"
for par in $CARAS; do
  genero=${par%%:*}; cara=${par##*:}; etiqueta=jurados-$NOMBRE-$genero-$cara
  nice -n 10 node scripts/oido/renderizar.js --generos="$genero" --cara="$cara" --solo=guitar_rhythm --semilla=7 --segundos=30 --desde=30 --etiqueta="$etiqueta" --overrides="$OVERRIDES" >/dev/null 2>&1
  wav=$(ls reportes/oido/wav/"$etiqueta"/*.wav 2>/dev/null | head -1)
  if [ -n "$wav" ]; then nice -n 10 "$PY" scripts/ia/recortar-clips.py "$wav" "$D" "${genero}__${cara}__s7" >/dev/null && rm -rf reportes/oido/wav/"$etiqueta"; else echo "✗ render $etiqueta"; fi
done
for jurado in guitarra guitarra2; do
  echo "##### JURADO $jurado · $NOMBRE $OVERRIDES"
  nice -n 5 "$PY" scripts/ia/detector.py puntuar --nombre "$jurado" "$D" 2>&1 | grep logito | sed -E 's/\(1?[0-9] clips × 4 pliegues\)//'
done
