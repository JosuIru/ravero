#!/bin/bash
# ÁRBOL DE LA NOCHE (2026-12-17) — para `source`, no para ejecutar. Lo comparten el barrido nocturno
# (scripts/eval/barrido-nocturno.sh) y la comparación de audio contra las referencias
# (scripts/oido/noche-contra-referencias.sh): los dos miden el ÚLTIMO COMMIT, nunca los cambios a medias del árbol
# principal, y para eso mantienen el worktree ../mesa-noche. Antes vivía dentro del barrido; se sacó al darle a la
# comparación su propio temporizador, para no tener dos copias que se separen.
# Pide $PRINCIPAL y $NOCHE ya definidas y el candado de medida cogido por quien llama (cambia archivos del worktree).
poner_al_dia_el_arbol_de_la_noche() {
  local commit_a_medir
  commit_a_medir="$(git -C "$PRINCIPAL" rev-parse HEAD)"
  if [ ! -d "$NOCHE" ]; then
    git -C "$PRINCIPAL" worktree add -q --detach "$NOCHE" "$commit_a_medir" || return 1
  fi
  # Los enlaces fuera ANTES del checkout (git los vería como cambios), y de vuelta después.
  [ -L "$NOCHE/node_modules" ] && unlink "$NOCHE/node_modules"
  [ -L "$NOCHE/assets" ] && unlink "$NOCHE/assets"
  git -C "$NOCHE" checkout -q -f --detach "$commit_a_medir" || return 1
  # Sin los bancos fuera de git sonaría otro instrumento sin avisar: assets y node_modules se ENLAZAN al principal.
  rm -rf "${NOCHE:?}/assets"
  ln -s "$PRINCIPAL/node_modules" "$NOCHE/node_modules"
  ln -s "$PRINCIPAL/assets" "$NOCHE/assets"
}
