#!/usr/bin/env bash
# Publica en un paso Ravero (FTP a raverostudio.app) y el mando (relé + web en Cloudflare).
# ============================================================================
# Requisitos, UNA sola vez:
#   - ~/.netrc con la cuenta FTP (ver cabecera de subir-ftp.sh) y chmod 600.
#   - Sesión de Cloudflare:  (cd ../mando-ravero/rele-nube && npx wrangler login)
#   - Node 22 en ~/.nvm (wrangler no funciona con versiones anteriores).
#
# Uso:
#   scripts/deploy/publicar-todo.sh                  # prepara web-deploy, sube Ravero y el mando
#   scripts/deploy/publicar-todo.sh --sin-preparar   # sube web-deploy tal cual está
#   scripts/deploy/publicar-todo.sh --solo-ravero | --solo-mando
#   scripts/deploy/publicar-todo.sh --forzar         # publica aunque haya cambios sin commitear
# REMOTE_DIR y RAVERO_FTP_HOST se pasan tal cual a subir-ftp.sh (defecto "/www" y ftp.raverostudio.app).
# MANDO_DIR apunta al repo del mando (defecto ../mando-ravero).
set -euo pipefail

RAVERO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
MANDO_DIR="${MANDO_DIR:-$(cd "${RAVERO_DIR}/.." && pwd)/mando-ravero}"
RELE_DIR="${MANDO_DIR}/rele-nube"
URL_RELE="https://mando-ravero.mando-ravero-rele-nube.workers.dev"

preparar_web_deploy=true
publicar_ravero=true
publicar_mando=true
forzar=false
for argumento in "$@"; do
  case "${argumento}" in
    --sin-preparar) preparar_web_deploy=false ;;
    --solo-ravero)  publicar_mando=false ;;
    --solo-mando)   publicar_ravero=false ;;
    --forzar)       forzar=true ;;
    *) echo "Opción desconocida: ${argumento}" >&2; exit 2 ;;
  esac
done

fallo() { echo "ERROR: $*" >&2; exit 1; }
paso()  { echo; echo "── $* ──"; }

# Lo que no está commiteado se publicaría igual (web-deploy se construye del árbol de trabajo),
# y suele ser trabajo a medias de otra sesión.
comprobar_repo_limpio() {
  local repo="$1" nombre="$2"
  local cambios
  cambios="$(git -C "${repo}" status --porcelain --untracked-files=no -- . ':!**/build/**' | head -20)"
  if [[ -n "${cambios}" ]]; then
    echo "Cambios sin commitear en ${nombre}:"
    echo "${cambios}"
    ${forzar} || fallo "commitéalos o descártalos antes de publicar (o usa --forzar)."
  fi
}

# ── Comprobaciones previas: todo lo que puede fallar, antes de subir nada ──
paso "Comprobaciones"
if ${publicar_ravero}; then
  comprobar_repo_limpio "${RAVERO_DIR}" "Ravero"
  command -v lftp >/dev/null || fallo "falta lftp (sudo apt install lftp)."
  grep -q "machine ${RAVERO_FTP_HOST:-ftp.raverostudio.app}" "${HOME}/.netrc" 2>/dev/null \
    || fallo "no hay credenciales FTP en ~/.netrc (ver cabecera de scripts/deploy/subir-ftp.sh)."
  echo "✓ Ravero: repo, lftp y ~/.netrc"
fi
if ${publicar_mando}; then
  [[ -d "${RELE_DIR}" ]] || fallo "no encuentro ${RELE_DIR} (ajusta MANDO_DIR)."
  comprobar_repo_limpio "${MANDO_DIR}" "el mando"
  node22_bin="$(ls -d "${HOME}"/.nvm/versions/node/v22.*/bin 2>/dev/null | sort -V | tail -1)"
  [[ -n "${node22_bin}" ]] || fallo "falta Node 22 en ~/.nvm (nvm install 22)."
  export PATH="${node22_bin}:${PATH}"
  (cd "${RELE_DIR}" && npx wrangler whoami 2>/dev/null | grep -qi "logged in") \
    || fallo "sin sesión de Cloudflare: (cd ${RELE_DIR} && npx wrangler login)"
  echo "✓ Mando: repo, Node $(node --version) y sesión de Cloudflare"
fi

# ── Ravero ──
if ${publicar_ravero}; then
  if ${preparar_web_deploy}; then
    paso "Ravero: preparando web-deploy"
    (cd "${RAVERO_DIR}" && npm run -s deploy:preparar)
  fi
  paso "Ravero: subiendo por FTP"
  bash "${RAVERO_DIR}/scripts/deploy/subir-ftp.sh"
fi

# ── Mando: wrangler compila la web (npm run construir) y despliega relé + web juntos ──
if ${publicar_mando}; then
  paso "Mando: desplegando en Cloudflare"
  (cd "${RELE_DIR}" && npm run -s desplegar)
  respuesta_salud="$(curl -fsS --max-time 10 "${URL_RELE}/salud" || true)"
  [[ "${respuesta_salud}" == "ok" ]] || fallo "el relé no responde en ${URL_RELE}/salud"
  echo "✓ Relé vivo en ${URL_RELE}"
fi

paso "Publicado"
${publicar_ravero} && echo "Ravero: $(git -C "${RAVERO_DIR}" log -1 --format='%h %s')"
${publicar_mando}  && echo "Mando:  $(git -C "${MANDO_DIR}" log -1 --format='%h %s')"
exit 0
