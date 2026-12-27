#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT_BASE="${ROOT_DIR}/dist/web"
OUT_DIR="${OUT_BASE}/neon-grid-web"

rm -rf "${OUT_DIR}"
mkdir -p "${OUT_DIR}"

# Archivos base
cp -f "${ROOT_DIR}/index.html" "${OUT_DIR}/"
cp -f "${ROOT_DIR}/landing.html" "${OUT_DIR}/"
cp -f "${ROOT_DIR}/legal.html" "${OUT_DIR}/"
# Contador de conectados (2026-12-25): lo llama src/ui/contador-de-conectados.js; sin él el pie no enseña el número.
cp -f "${ROOT_DIR}/conectados.php" "${OUT_DIR}/"
# Licencia y autoría (2026-09-11): la AGPL y su atribución viajan con cada copia publicada.
# Son OBLIGATORIOS, no opcionales: una copia publicada sin licencia es justo lo que la AGPL
# viene a evitar, así que aquí se para. Lo que se arregla (2026-09-14) es el MENSAJE: con
# `set -e` un cp de un archivo ausente mataba el deploy con un error de cp sin decir por qué,
# y NOTICE.md/TRADEMARKS.md siguen sin estar en git — una clonación limpia se estrellaba aquí.
for aviso in LICENSE NOTICE.md TRADEMARKS.md THIRD_PARTY_NOTICES.md; do
  if [ ! -f "${ROOT_DIR}/${aviso}" ]; then
    echo "✗ Falta ${aviso} en la raíz del repo: el deploy no publica sin licencia ni atribución." >&2
    echo "  ¿Está el archivo sin añadir a git? (git status) — créalo o recupéralo antes de desplegar." >&2
    exit 1
  fi
  cp -f "${ROOT_DIR}/${aviso}" "${OUT_DIR}/"
done
cp -f "${ROOT_DIR}/app.js" "${OUT_DIR}/"
cp -f "${ROOT_DIR}/styles.css" "${OUT_DIR}/"
cp -a "${ROOT_DIR}/styles" "${OUT_DIR}/styles"
cp -f "${ROOT_DIR}/manifest.webmanifest" "${OUT_DIR}/"
cp -f "${ROOT_DIR}/sw.js" "${OUT_DIR}/"
cp -f "${ROOT_DIR}/favicon.svg" "${OUT_DIR}/"

# Directorios necesarios en runtime. EXCLUIR el material FUENTE que la app nunca
# pide (todos los manifests apuntan a multisamples/ready-lite/): raw/ (~1.1 GB) y
# ready/ son ingesta/intermedios → no van al deploy. rsync en vez de cp -a para
# poder excluir. Ahorro medido: el bundle web cae de ~2.5 GB a ~1.4 GB.
#
# EXCLUSIÓN POR LICENCIA — bass-electric-real (Rickenbacker, Project16), 482 MB.
# NO es una optimización de peso: su readme prohíbe expresamente redistribuirlo
# ("You are not allowed to use this product in a sampling library or in a related
# product"), y Ravero SIRVE los .wav → es exactamente eso. El motor ya migró a
# Growlybass CC0 (src/config/instruments-real.js, "bass-electric"), pero el árbol
# de samples y su manifest huérfano seguían subiéndose en cada deploy: material
# no redistribuible, publicado, y encima muerto (ningún manifest vivo lo pide).
# Medido 2026-09-04: 482 MB = el 30% del bundle web, cero bytes de ellos servidos.
# El manifest se excluye TAMBIÉN: es el único que apunta ahí y sólo sirve para
# "volver atrás" a un banco que no se puede publicar.
# La copia local en assets/ se conserva (es fuente, y está gitignorada).
# Guardián: scripts/validate/deploy-sin-material-bloqueado.js
rsync -a --delete \
  --exclude 'multisamples/raw/' \
  --exclude 'multisamples/ready/' \
  --exclude 'multisamples/ready-lite/bass-electric-real/' \
  --exclude 'multisamples/bass-electric-manifest.json' \
  --exclude 'multisamples/ready-lite/rhodes/' \
  --exclude 'multisamples/ready-lite/drums-808/' \
  --exclude 'multisamples/ready-lite/djembe/' \
  --exclude 'multisamples/ready-lite/timpani/' \
  --exclude 'multisamples/ready-lite/banjo-baked/' \
  --exclude 'models/chord-ngram-v1.json' \
  --exclude 'training/chord-corpus.json' \
  --exclude 'training/ingested/' \
  "${ROOT_DIR}/assets/" "${OUT_DIR}/assets/"

# TRANSCODE A FLAC (solo en el deploy; el repo sigue en WAV = fuente editable).
# FLAC es SIN PÉRDIDA (PCM idéntico → cero cambio de ataque/pitch/loop, a diferencia
# del pre-skip de opus) y ~48% más pequeño; el cargador ya lee FLAC (decodeAudioData,
# universal desde 2017; ya hay 499 en el repo). Reescribe las rutas .wav→.flac en los
# manifests DESPLEGADOS y borra los .wav. Reversible: es solo la copia de dist/.
# Opt-out: DEPLOY_FLAC=0. Paralelo (nproc) para no disparar el tiempo de deploy.
if [[ "${DEPLOY_FLAC:-1}" == "1" ]] && command -v ffmpeg >/dev/null 2>&1; then
  echo "Transcodificando WAV→FLAC en el deploy (sin pérdida, ~48% menos)…"
  find "${OUT_DIR}/assets/multisamples/ready-lite" -name '*.wav' -print0 \
    | xargs -0 -P "$(nproc)" -I{} sh -c 'ffmpeg -y -loglevel error -i "$1" -c:a flac -compression_level 8 "${1%.wav}.flac" && rm -f "$1"' _ {}
  # Reescribir referencias .wav→.flac en los manifests desplegados.
  find "${OUT_DIR}/assets/multisamples" -maxdepth 1 -name '*.json' -print0 \
    | xargs -0 -I{} sed -i 's/\.wav"/.flac"/g' {}
  echo "  FLAC: $(du -sh "${OUT_DIR}/assets" | cut -f1) el árbol de assets desplegado"
fi
cp -a "${ROOT_DIR}/audio-worklet" "${OUT_DIR}/audio-worklet"
cp -a "${ROOT_DIR}/modules" "${OUT_DIR}/modules"

# src/ FALTABA (auditoría 2026-08-03). Este script es anterior a la modularización, de
# cuando app.js era el monolito; desde entonces index.html carga 1075 <script src="src/…">.
# El tarball publicado pedía 1075 archivos inexistentes: página en blanco. Comprobado en el
# último artefacto generado (2026-07-28): dist/web/neon-grid-web/src ni siquiera existía.
cp -a "${ROOT_DIR}/src" "${OUT_DIR}/src"
cp -f "${ROOT_DIR}/ayuda.html" "${OUT_DIR}/"
# arquitectura.html (2026-09-09): lo enlaza index.html, así que el verificador de abajo lo
# exige; sin esta línea el deploy aborta con "FALTA en el deploy: arquitectura.html".
cp -f "${ROOT_DIR}/arquitectura.html" "${OUT_DIR}/"
mkdir -p "${OUT_DIR}/scripts/audit"
cp -f "${ROOT_DIR}/scripts/audit/runtime-coverage.js" "${OUT_DIR}/scripts/audit/"

# VERIFICACIÓN: que un deploy incompleto NO se anuncie como éxito. Cada <script src> y
# <link href> local de index.html tiene que existir en la carpeta publicada.
faltan=0
while IFS= read -r ref; do
  case "$ref" in
    http*|"#"*) continue ;;
    dist/*) continue ;;   # el .deb es opcional
  esac
  if [ ! -e "${OUT_DIR}/${ref%%#*}" ]; then
    echo "  ✗ FALTA en el deploy: ${ref%%#*}"
    faltan=$((faltan + 1))
  fi
done < <(grep -oE '(src|href)="[^"]+"' "${ROOT_DIR}/index.html" | sed 's/.*="//;s/"//')

if [ "$faltan" -gt 0 ]; then
  echo ""
  echo "✗ El deploy tiene ${faltan} referencia(s) rota(s): la web NO arrancaría. Abortado."
  exit 1
fi

# Opcional: publicar descarga .deb si existe
if [[ -f "${ROOT_DIR}/dist/neon-grid-mixer_latest_amd64.deb" ]]; then
  mkdir -p "${OUT_DIR}/dist"
  cp -f "${ROOT_DIR}/dist/neon-grid-mixer_latest_amd64.deb" "${OUT_DIR}/dist/"
fi

ARCHIVE="${OUT_BASE}/neon-grid-web_$(date +%Y%m%d_%H%M%S).tar.gz"
mkdir -p "${OUT_BASE}"
tar -C "${OUT_BASE}" -czf "${ARCHIVE}" "neon-grid-web"

echo "Web lista para subir:"
echo "  Carpeta: ${OUT_DIR}"
echo "  Archivo: ${ARCHIVE}"
