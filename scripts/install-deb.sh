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
  echo -e "${BLUE}  Ravero - Instalador${NC}"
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

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DIST_DIR="${ROOT_DIR}/dist"
PACKAGE_NAME="neon-grid-mixer"

print_header
echo ""

# Verificar si existe el directorio dist
if [[ ! -d "${DIST_DIR}" ]]; then
  print_error "No existe ${DIST_DIR}"
  print_info "Ejecuta primero: ./scripts/build-deb.sh"
  exit 1
fi

# Buscar el archivo .deb más reciente
DEB_FILE="$(ls -1t "${DIST_DIR}"/*.deb 2>/dev/null | head -n 1 || true)"
if [[ -z "${DEB_FILE}" ]]; then
  print_error "No se encontró ningún .deb en ${DIST_DIR}"
  print_info "Ejecuta primero: ./scripts/build-deb.sh"
  exit 1
fi

# Verificar permisos del archivo
chmod 644 "${DEB_FILE}"

# Mostrar información del paquete
DEB_BASENAME="$(basename "${DEB_FILE}")"
DEB_SIZE="$(du -h "${DEB_FILE}" | cut -f1)"
print_info "Paquete: ${DEB_BASENAME}"
print_info "Tamaño: ${DEB_SIZE}"
echo ""

# Verificar si hay una versión anterior instalada
INSTALLED_VERSION=""
if dpkg -l | grep -q "${PACKAGE_NAME}"; then
  INSTALLED_VERSION="$(dpkg -l | grep "${PACKAGE_NAME}" | awk '{print $3}')"
  print_warning "Versión actual instalada: ${INSTALLED_VERSION}"
  print_info "Se actualizará a la nueva versión..."
else
  print_info "Primera instalación del paquete"
fi
echo ""

# Verificar dependencias del sistema
print_info "Verificando dependencias del sistema..."
MISSING_DEPS=""
for dep in libgtk-3-0 libwebkit2gtk-4.1-0; do
  if ! dpkg -l | grep -q "^ii  ${dep}"; then
    MISSING_DEPS="${MISSING_DEPS} ${dep}"
  fi
done

if [[ -n "${MISSING_DEPS}" ]]; then
  print_warning "Instalando dependencias faltantes:${MISSING_DEPS}"
  sudo apt update -qq
  sudo apt install -y ${MISSING_DEPS}
fi
print_success "Dependencias verificadas"
echo ""

# Instalar el paquete
print_info "Instalando paquete..."
if sudo apt install -y "${DEB_FILE}"; then
  print_success "Instalación completada"
else
  print_error "Error durante la instalación"
  exit 1
fi

# Verificar instalación
if command -v neon-grid-mixer >/dev/null 2>&1; then
  print_success "Ejecutable disponible: neon-grid-mixer"
else
  print_warning "El ejecutable no se encuentra en PATH"
fi

echo ""
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${GREEN}  Instalación completada exitosamente${NC}"
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""
print_info "Para ejecutar: neon-grid-mixer"
print_info "O busca 'Neon Grid Mixer' en el menú de aplicaciones"
echo ""

# Preguntar si quiere lanzar la app
read -p "¿Lanzar Ravero ahora? [s/N] " -n 1 -r
echo ""
if [[ $REPLY =~ ^[SsYy]$ ]]; then
  print_info "Iniciando Ravero..."
  nohup neon-grid-mixer >/dev/null 2>&1 &
  print_success "Aplicación iniciada"
fi
