#!/usr/bin/env bash
set -euo pipefail

# Colores para output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

print_header() {
  echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
  echo -e "${BLUE}  Ravero - Desinstalador${NC}"
  echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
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

PKG_NAME="neon-grid-mixer"

print_header
echo ""

# Verificar si está instalado
if ! dpkg -s "${PKG_NAME}" >/dev/null 2>&1; then
  print_warning "El paquete ${PKG_NAME} no está instalado."
  exit 0
fi

# Mostrar versión instalada
INSTALLED_VERSION="$(dpkg -l | grep "${PKG_NAME}" | awk '{print $3}')"
print_info "Versión instalada: ${INSTALLED_VERSION}"
echo ""

# Confirmar desinstalación
read -p "¿Confirmar desinstalación de Ravero? [s/N] " -n 1 -r
echo ""
if [[ ! $REPLY =~ ^[SsYy]$ ]]; then
  print_info "Desinstalación cancelada."
  exit 0
fi
echo ""

# Cerrar la aplicación si está en ejecución
if pgrep -x "neon-grid-mixer" >/dev/null 2>&1; then
  print_warning "Cerrando aplicación en ejecución..."
  pkill -x "neon-grid-mixer" || true
  sleep 1
fi

# Desinstalar
print_info "Desinstalando ${PKG_NAME}..."
if sudo apt remove -y "${PKG_NAME}"; then
  print_success "Paquete desinstalado"
else
  print_error "Error durante la desinstalación"
  exit 1
fi

# Preguntar si quiere limpiar configuración
echo ""
read -p "¿Eliminar también archivos de configuración? [s/N] " -n 1 -r
echo ""
if [[ $REPLY =~ ^[SsYy]$ ]]; then
  print_info "Limpiando configuración..."
  sudo apt purge -y "${PKG_NAME}" 2>/dev/null || true
  # Limpiar caché de compilación si existe
  if [[ -d "${HOME}/.cache/neon-grid" ]]; then
    rm -rf "${HOME}/.cache/neon-grid"
    print_success "Caché de compilación eliminado"
  fi
  print_success "Configuración eliminada"
fi

echo ""
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${GREEN}  Desinstalación completada${NC}"
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""
