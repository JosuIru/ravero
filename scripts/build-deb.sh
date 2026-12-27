#!/usr/bin/env bash
set -euo pipefail

# Colores para output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

print_header() {
  echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
  echo -e "${CYAN}  Ravero - Build .deb${NC}"
  echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
}

print_success() {
  echo -e "${GREEN}✓${NC} $1"
}

print_warning() {
  echo -e "${YELLOW}⚠${NC} $1"
}

print_error() {
  echo -e "${RED}✗${NC} $1"
}

print_info() {
  echo -e "${BLUE}→${NC} $1"
}

print_step() {
  echo ""
  echo -e "${CYAN}[$1/$TOTAL_STEPS]${NC} $2"
}

TOTAL_STEPS=5
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

print_header
echo ""

# Paso 1: Verificar requisitos
print_step 1 "Verificando requisitos..."

if ! command -v cargo >/dev/null 2>&1; then
  print_error "cargo no está instalado."
  print_info "Instala Rust: curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh"
  exit 1
fi
print_success "cargo encontrado: $(cargo --version)"

# Evita fallos "Permission denied (os error 13)" cuando /tmp está montado con noexec.
RUNTIME_TMP="${HOME}/.cache/neon-grid/tmp"
mkdir -p "$RUNTIME_TMP"
export TMPDIR="$RUNTIME_TMP"
export CARGO_TARGET_DIR="${HOME}/.cache/neon-grid/cargo-target"

if ! cargo tauri --help >/dev/null 2>&1; then
  print_warning "tauri-cli no encontrado. Instalando..."
  cargo install tauri-cli --version "^2.0.0"
fi
print_success "tauri-cli disponible"

# Paso 2: Preparar frontend
print_step 2 "Preparando frontend para Tauri..."
if [[ -f "${ROOT_DIR}/scripts/prepare-tauri-frontend.sh" ]]; then
  bash "${ROOT_DIR}/scripts/prepare-tauri-frontend.sh"
  print_success "Frontend preparado en tauri-frontend-dist/"
else
  print_warning "Script prepare-tauri-frontend.sh no encontrado, continuando..."
fi

# Paso 3: Compilar
print_step 3 "Compilando paquete .deb (esto puede tardar varios minutos)..."
cd "$ROOT_DIR/src-tauri"

BUILD_START=$(date +%s)
if cargo tauri build --bundles deb; then
  BUILD_END=$(date +%s)
  BUILD_TIME=$((BUILD_END - BUILD_START))
  print_success "Compilación completada en ${BUILD_TIME}s"
else
  print_error "Error durante la compilación"
  exit 1
fi

# Paso 4: Localizar y copiar .deb
print_step 4 "Localizando paquete generado..."
DEB_DIR="${CARGO_TARGET_DIR}/release/bundle/deb"
LATEST_DEB="$(ls -1t "${DEB_DIR}"/*.deb 2>/dev/null | head -n 1 || true)"

if [[ -z "${LATEST_DEB}" ]]; then
  print_error "No se encontró ningún .deb en ${DEB_DIR}"
  exit 1
fi

DEB_SIZE="$(du -h "${LATEST_DEB}" | cut -f1)"
print_success "Paquete generado: $(basename "${LATEST_DEB}") (${DEB_SIZE})"

# Paso 5: Copiar a dist/
print_step 5 "Copiando a dist/..."
DIST_DIR="${ROOT_DIR}/dist"
mkdir -p "${DIST_DIR}"

DEB_BASE="$(basename "${LATEST_DEB}")"
DEB_CLEAN="$(echo "${DEB_BASE}" | tr ' ' '_' | tr -cd '[:alnum:]_.-')"
cp -f "${LATEST_DEB}" "${DIST_DIR}/${DEB_CLEAN}"
cp -f "${LATEST_DEB}" "${DIST_DIR}/neon-grid-mixer_latest_amd64.deb"
print_success "Copiado a dist/"

# Resumen final
echo ""
echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${GREEN}  Build completado exitosamente${NC}"
echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""
print_info "Paquete original:"
echo "    ${LATEST_DEB}"
echo ""
print_info "Paquetes en dist/:"
echo "    ${DIST_DIR}/${DEB_CLEAN}"
echo "    ${DIST_DIR}/neon-grid-mixer_latest_amd64.deb"
echo ""
print_info "Para instalar: ./scripts/install-deb.sh"
echo ""
