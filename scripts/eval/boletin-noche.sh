#!/usr/bin/env bash
# BOLETÍN DE NOCHE — el censo de los 12 géneros de la rúbrica (×3 canciones) y luego la nota (PLAN-DIEZ §2).
# Con el candado compartido y el tope térmico de los barridos: de día NO (regla de la casa). Uso:
#   npm run boletin:noche            # o desde cron/systemd a la 01:00
set -u
RAIZ="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$RAIZ" || exit 1
exec 9>"/run/user/$(id -u)/mesa-medida.lock"
if ! flock -n 9; then echo "candado de medida cogido: esta noche no"; exit 0; fi
temperatura() { cat /sys/class/thermal/thermal_zone*/temp 2>/dev/null | sort -n | tail -1 | awk '{print int($1/1000)}'; }
for intento in $(seq 1 20); do
  t="$(temperatura)"; [ -z "$t" ] && break
  [ "$t" -le 75 ] && break
  echo "a $t °C: espero (intento $intento/20)"; sleep 60
done
[ -n "$(temperatura)" ] && [ "$(temperatura)" -gt 75 ] && { echo "sigue caliente: no se mide"; exit 0; }
GENEROS="ambient,celtic,classical,flamenco,funk,hiphop,house,jazz,pop,rock,soul,techno"
nice -n 15 node scripts/eval/censo.js --genres="$GENEROS" --canciones=3 --out=reportes/eval/censo-boletin.json || exit 1
node scripts/eval/boletin.js --censo=reportes/eval/censo-boletin.json --trinquete --exigir-censo
