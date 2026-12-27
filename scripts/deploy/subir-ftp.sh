#!/usr/bin/env bash
# Sube web-deploy/ al hosting de raverostudio.app por FTP (espejo incremental).
# ============================================================================
# Credenciales: ~/.netrc (lftp lo lee solo). Crear UNA vez, con permisos 600:
#     machine ftp.raverostudio.app
#     login TU_USUARIO_FTP
#     password TU_CONTRASEÑA
#     chmod 600 ~/.netrc
# La contraseña NUNCA va en el repo ni en argumentos (ps la mostraría).
#
# Uso:
#   scripts/deploy/subir-ftp.sh              # espejo incremental (solo lo cambiado)
#   scripts/deploy/subir-ftp.sh --listar     # ver el árbol remoto (para localizar la raíz web)
#   scripts/deploy/subir-ftp.sh --borrar     # además BORRA en remoto lo que ya no existe local
#   scripts/deploy/subir-ftp.sh --simular    # solo dice qué subiría
# Ruta remota: variable REMOTE_DIR (defecto "/www", donde está la web de raverostudio.app).
# Cómo sube y por qué: cabecera de subir-ftp.py (una sola conexión; cada archivo entra entero o no entra).
# Otro hosting: variable RAVERO_FTP_HOST (con su propia entrada en ~/.netrc). Ej., la web antigua:
#   RAVERO_FTP_HOST=ftp.gailu.net REMOTE_DIR=/ruta/de/ngmixer scripts/deploy/subir-ftp.sh
# Si en REMOTE_DIR no hay ya un Ravero (index.html + sw.js) no sube nada: casi siempre es que la carpeta no
# es la de la web. En un hosting vacío, la primera vez: --primera-vez.
set -euo pipefail

HOST="${RAVERO_FTP_HOST:-ftp.raverostudio.app}"
# Siempre cifrado: sin TLS la contraseña viajaría a la vista. El certificado del FTP de dinahosting es válido
# pero está a nombre de *.espacioseguro.com, no del dominio: se comprueba que sea auténtico, no el nombre.
AJUSTES_LFTP="set ftp:ssl-force true; set ftp:ssl-protect-data true; set ssl:check-hostname false; set net:max-retries 2; set net:timeout 30"
LOCAL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)/web-deploy"
REMOTE_DIR="${REMOTE_DIR:-/www}"

if ! command -v lftp >/dev/null 2>&1; then
  echo "ERROR: falta lftp. Instálalo con:  sudo apt install lftp" >&2
  exit 1
fi
if ! grep -q "machine ${HOST}" "${HOME}/.netrc" 2>/dev/null; then
  echo "ERROR: no hay credenciales para ${HOST} en ~/.netrc (ver cabecera de este script)." >&2
  exit 1
fi

if [[ "${1:-}" == "--listar" ]]; then
  lftp -e "${AJUSTES_LFTP}; cls -l ${REMOTE_DIR}; bye" "${HOST}"
  exit 0
fi

[[ -d "${LOCAL_DIR}" ]] || { echo "ERROR: no existe ${LOCAL_DIR} — corre antes el build de web-deploy." >&2; exit 1; }

if [[ "${1:-}" != "--primera-vez" ]]; then
  # Con --borrar, equivocarse de carpeta borraría lo que hubiera en ella.
  lftp -e "${AJUSTES_LFTP}; set cmd:fail-exit true; cls -1 '${REMOTE_DIR%/}/index.html' '${REMOTE_DIR%/}/sw.js'; bye" "${HOST}" >/dev/null || {
    echo "ERROR: no encuentro Ravero en ${HOST}:${REMOTE_DIR} (o no se pudo entrar). Busca la carpeta con --listar y pásala en REMOTE_DIR." >&2
    exit 1
  }
fi

SUBIR=(python3 "$(dirname "${BASH_SOURCE[0]}")/subir-ftp.py" "${HOST}" "${LOCAL_DIR}" "${REMOTE_DIR}" "${AJUSTES_LFTP}")
if [[ "${1:-}" == "--simular" ]]; then "${SUBIR[@]}" --simular; exit 0; fi

echo "Subiendo ${LOCAL_DIR} → ${HOST}:${REMOTE_DIR}"
"${SUBIR[@]}"

if [[ "${1:-}" == "--borrar" ]]; then
  # Ya está todo subido: esta pasada solo quita del servidor lo que no existe en local (menos los datos del mando).
  echo "Borrando del servidor lo que ya no existe en local"
  lftp -e "${AJUSTES_LFTP}; set cmd:fail-exit true; \
    mirror -R --only-newer --no-perms --verbose=1 --delete --exclude '^mando/datos/' '${LOCAL_DIR}' '${REMOTE_DIR}'; bye" "${HOST}"
fi
echo "✓ Subida terminada."
