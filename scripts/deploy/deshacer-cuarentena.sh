#!/bin/sh
# Deshace la cuarentena de bancos en web-deploy (2026-09-09).
RAIZ_DEL_REPO="$(cd "$(dirname "$0")/../.." && pwd)"
D="${RAIZ_DEL_REPO}/web-deploy/assets/multisamples/ready-lite"
for c in "$D"/_cuarentena-*; do
  [ -d "$c" ] || continue
  n=$(basename "$c" | sed 's/^_cuarentena-//')
  mv "$c" "$D/$n" && echo "restaurado: $n"
done
