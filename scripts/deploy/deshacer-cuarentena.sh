#!/bin/sh
# Deshace la cuarentena de bancos en web-deploy (2026-09-09).
cd "$(dirname "$0")" 2>/dev/null
D=$HOME/Projects/mesa-mezclas/web-deploy/assets/multisamples/ready-lite
for c in "$D"/_cuarentena-*; do
  [ -d "$c" ] || continue
  n=$(basename "$c" | sed 's/^_cuarentena-//')
  mv "$c" "$D/$n" && echo "restaurado: $n"
done
