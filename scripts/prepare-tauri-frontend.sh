#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DIST_DIR="${ROOT_DIR}/tauri-frontend-dist"

rm -rf "$DIST_DIR"
mkdir -p "$DIST_DIR"

# Archivos estáticos raíz
cp -f "${ROOT_DIR}/index.html" "${DIST_DIR}/"
cp -f "${ROOT_DIR}/app.js" "${DIST_DIR}/"
cp -f "${ROOT_DIR}/styles.css" "${DIST_DIR}/"
cp -f "${ROOT_DIR}/manifest.webmanifest" "${DIST_DIR}/"
cp -f "${ROOT_DIR}/sw.js" "${DIST_DIR}/"
cp -f "${ROOT_DIR}/favicon.svg" "${DIST_DIR}/"
cp -f "${ROOT_DIR}/landing.html" "${DIST_DIR}/"
cp -f "${ROOT_DIR}/legal.html" "${DIST_DIR}/"
cp -f "${ROOT_DIR}/ayuda.html" "${DIST_DIR}/"

# Carpetas estáticas necesarias en runtime
#
# src/ y styles/ FALTABAN (auditoría 2026-08-03). Este script es anterior a la
# modularización, de cuando app.js era el monolito entero; desde entonces index.html
# carga 1075 <script src="src/…"> y 29 hojas de styles/, y aquí no se copiaba ninguno.
# El paquete resultante arrancaba con 1075 peticiones en 404: una ventana en blanco.
# No era teórico — lo invoca scripts/build-deb.sh, así que TODO .deb generado desde la
# modularización sale así. Y como el script hace `rm -rf` del destino al empezar,
# ejecutarlo además borraba el src/ que hubiera quedado de un build anterior bueno.
cp -a "${ROOT_DIR}/src" "${DIST_DIR}/src"
cp -a "${ROOT_DIR}/styles" "${DIST_DIR}/styles"
cp -a "${ROOT_DIR}/assets" "${DIST_DIR}/assets"
cp -a "${ROOT_DIR}/audio-worklet" "${DIST_DIR}/audio-worklet"
cp -a "${ROOT_DIR}/modules" "${DIST_DIR}/modules"

# runtime-coverage.js: index.html lo carga por su ruta de scripts/ (misma pieza que el
# bundler web copia aparte). Sin él, un <script> menos y un 404 en consola.
mkdir -p "${DIST_DIR}/scripts/audit"
cp -f "${ROOT_DIR}/scripts/audit/runtime-coverage.js" "${DIST_DIR}/scripts/audit/"

# VERIFICACIÓN: que no se repita el fallo de arriba en silencio. Se comprueba que cada
# <script src> y cada <link href> local de index.html exista de verdad en el destino.
faltan=0
while IFS= read -r ref; do
  case "$ref" in
    http*|"#"*|dist/*) continue ;;
  esac
  if [ ! -e "${DIST_DIR}/${ref%%#*}" ]; then
    echo "  ✗ FALTA en el paquete: ${ref%%#*}"
    faltan=$((faltan + 1))
  fi
done < <(grep -oE '(src|href)="[^"]+"' "${ROOT_DIR}/index.html" | sed 's/.*="//;s/"//')

if [ "$faltan" -gt 0 ]; then
  echo ""
  echo "✗ El frontend empaquetado tiene ${faltan} referencia(s) rota(s): el paquete NO arrancaría."
  exit 1
fi

echo "Frontend Tauri preparado en: ${DIST_DIR}  (todas las referencias de index.html resuelven)"
