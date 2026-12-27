#!/usr/bin/env bash
# SNAPSHOT DE RENDERS — 12 géneros, semilla fija, 40 s desde el segundo 40, en reportes/oido/wav/snapshot-<fecha>/ (PLAN-DIEZ F10.1).
# Para OÍR la deriva (la etiqueta git no suena) y para la ronda ciega. De noche: ~2-3 min por género. Uso: npm run snapshot:renders
# Con géneros (2026-10-20), para dar pareja a una referencia de un género que no está en los 12 (goa…):
#   npm run snapshot:renders -- goa,psytrance   — va a la carpeta del día (se suma, no la pisa), y la ronda ciega
#   toma para cada género el snapshot más reciente que lo tenga.
set -u
RAIZ="$(cd "$(dirname "$0")/../.." && pwd)"; cd "$RAIZ" || exit 1
ETIQUETA="snapshot-$(date +%Y-%m-%d)"
GENEROS="${1:-ambient,celtic,classical,flamenco,funk,hiphop,house,jazz,pop,rock,soul,techno}"
nice -n 15 node scripts/oido/renderizar.js --generos="$GENEROS" --segundos=40 --desde=40 --semilla=7 --etiqueta="$ETIQUETA" && echo "→ reportes/oido/wav/$ETIQUETA"
