#!/bin/bash
# SUENA COMO ESTO · CORPUS NOCTURNO — lanzador (2026-10-08). Lo llama el temporizador de systemd --user (23:30):
#   ~/.config/systemd/user/mesa-suena-como.{service,timer}
# Igual que el barrido nocturno: renderiza el ÚLTIMO COMMIT, nunca los cambios a medias del árbol principal,
# desde un worktree propio (../mesa-corpus) con node_modules y assets ENLAZADOS. Las muestras, el catálogo y
# los renders de catalogo-vs-real también van enlazados: todo lo que produce queda en el árbol principal.
# Cada render coge el candado compartido por su cuenta (no toda la noche), y deja de lanzar a las 03:05
# para que el barrido de las 03:30 encuentre el candado libre aunque el último render sea un dnb de 10 min.
# Registro: <árbol principal>/reportes/oido/suena-como/noche.log
# A mano: bash scripts/oido/suena-como-noche.sh [--hasta=HH:MM]
set -u
PRINCIPAL="$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
CORPUS="$(dirname "$PRINCIPAL")/mesa-corpus"
DATOS="$PRINCIPAL/reportes/oido"
NODE="${NODE:-$HOME/.nvm/versions/node/v18.20.0/bin/node}"
mkdir -p "$DATOS/suena-como" "$DATOS/wav/suena-como-corpus" "$DATOS/wav/catalogo-vs-real"
exec >> "$DATOS/suena-como/noche.log" 2>&1
echo "=== $(date '+%F %T') corpus de «suena como esto»"

COMMIT="$(git -C "$PRINCIPAL" rev-parse HEAD)"
if [ ! -d "$CORPUS" ]; then
  git -C "$PRINCIPAL" worktree add -q --detach "$CORPUS" "$COMMIT" || exit 1
fi
[ -L "$CORPUS/node_modules" ] && unlink "$CORPUS/node_modules"
[ -L "$CORPUS/assets" ] && unlink "$CORPUS/assets"
git -C "$CORPUS" checkout -q -f --detach "$COMMIT" || exit 1
rm -rf "${CORPUS:?}/assets"
ln -s "$PRINCIPAL/node_modules" "$CORPUS/node_modules"
ln -s "$PRINCIPAL/assets" "$CORPUS/assets"
# reportes/ está fuera de git: los enlaces no estorban al checkout de la noche siguiente.
mkdir -p "$CORPUS/reportes/oido/wav"
for enlace in suena-como wav/suena-como-corpus wav/catalogo-vs-real; do
  [ -L "$CORPUS/reportes/oido/$enlace" ] || { rm -rf "${CORPUS:?}/reportes/oido/$enlace"; ln -s "$DATOS/$enlace" "$CORPUS/reportes/oido/$enlace"; }
done

cd "$CORPUS" || exit 1
echo "commit $COMMIT"
# El catálogo se rehace cada noche: si alguien añadió una cara, entra en la cola.
flock "/run/user/$(id -u)/mesa-medida.lock" nice -n 19 taskset -c 0-1 "$NODE" scripts/oido/suena-como-corpus.js --catalogo
# Lo pasado a mano va DELANTE: valorDeArgumento se queda con la primera coincidencia (con --hasta=03:05 delante,
# un --hasta=01:00 a mano se ignoraba).
"$NODE" scripts/oido/suena-como-corpus.js --renderizar "$@" --hasta=03:05
"$NODE" scripts/oido/suena-como-corpus.js --estado
"$HOME/.local/share/mesa-oido/.venv/bin/python" scripts/oido/suena-como.py validar 2>&1 | grep -v -i warn
echo "=== $(date '+%F %T') fin"
