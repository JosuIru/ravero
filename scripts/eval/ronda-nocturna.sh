#!/usr/bin/env bash
# RONDA NOCTURNA — fallos del motor en vivo (todos los géneros) + censo de roces/afinación/ausencias/mudas (PLAN-DIEZ, 2026-10-17).
# Con el candado y el tope térmico. Uso: npm run ronda:nocturna   (necesita el dev-server en 8123)
set -u
RAIZ="$(cd "$(dirname "$0")/../.." && pwd)"; cd "$RAIZ" || exit 1
exec 9>"/run/user/$(id -u)/mesa-medida.lock"
if ! flock -n 9; then echo "candado cogido: esta noche no"; exit 0; fi
temperatura() { cat /sys/class/thermal/thermal_zone*/temp 2>/dev/null | sort -n | tail -1 | awk '{print int($1/1000)}'; }
for i in $(seq 1 20); do t="$(temperatura)"; [ -z "$t" ] && break; [ "$t" -le 75 ] && break; echo "a $t °C: espero"; sleep 60; done
nice -n 15 node scripts/eval/ronda-de-fallos.js --segundos=40 || echo "ronda de fallos: error $?"
nice -n 15 node scripts/eval/censo.js --lectores=roce,afinacion,ausencias,compone-y-no-suena,fallos-silenciosos,melodia,expresion --canciones=2 --out=reportes/eval/censo-nocturno.json || echo "censo: error $?"
echo "RONDA NOCTURNA TERMINADA $(date +%H:%M)"
