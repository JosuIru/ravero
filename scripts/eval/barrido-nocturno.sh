#!/bin/bash
# BARRIDO NOCTURNO — lanzador (2026-10-07). Lo llama el temporizador de systemd --user (01:30 desde el 12-13; antes 03:30):
#   ~/.config/systemd/user/mesa-barrido-nocturno.{service,timer}
# Mide el ÚLTIMO COMMIT de la rama de trabajo, nunca los cambios a medias del árbol principal: para eso
# mantiene un worktree propio (../mesa-noche) que pone al día en cada pasada, con node_modules y assets
# ENLAZADOS al árbol principal (sin los bancos fuera de git sonaría otro instrumento sin avisar).
# El informe queda en <árbol principal>/reportes/barrido-nocturno/ultimo.md; el registro, en registro.log.
# A mano: bash scripts/eval/barrido-nocturno.sh [--todo]
set -u
PRINCIPAL="$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
NOCHE="$(dirname "$PRINCIPAL")/mesa-noche"
SALIDA="$PRINCIPAL/reportes/barrido-nocturno"
mkdir -p "$SALIDA"
exec >> "$SALIDA/registro.log" 2>&1
echo "=== $(date '+%F %T') barrido nocturno"

# El CANDADO compartido entre sesiones (acordado el 10-07): un solo trabajo pesado a la vez en el portátil.
# Quien renderiza o mide lo coge con `flock /run/user/1000/mesa-medida.lock …`; si está cogido, esta noche no.
# Se queda abierto en el descriptor 9 toda la pasada, así que una sesión que llegue luego espera a que acabe.
exec 9>"/run/user/$(id -u)/mesa-medida.lock"
# Espera hasta una hora (2026-11-07): con -n, una medida nocturna de otra sesión que empezaba antes le robaba la noche.
# Dos horas desde el 12-13: arranca a la 01:30 y el juez de caras (00:45) puede durar hasta las 03:15 con su tope.
TOPE_DE_ESPERA_EN_SEGUNDOS=7200
SEGUNDO_DE_ARRANQUE=$SECONDS
source "$PRINCIPAL/scripts/eval/esperar-silencio.sh"
if ! esperar_a_que_no_suene "$TOPE_DE_ESPERA_EN_SEGUNDOS"; then
  echo "la música siguió sonando dos horas: se salta esta noche"; exit 0
fi
if ! flock -w $((TOPE_DE_ESPERA_EN_SEGUNDOS - SECONDS + SEGUNDO_DE_ARRANQUE)) 9; then
  echo "el candado de medida siguió cogido dos horas (otra sesión trabajando): se salta esta noche"; exit 0
fi
# Hay medidas de sesiones de trabajo que no cogen el candado. También se las espera, dentro de las mismas dos horas: hasta
# el 12-17 esto se miraba ANTES del candado y se rendía en el acto, y un censo suelto a la 01:30 se llevó la noche entera.
while pgrep -f "^node scripts/eval/(track-balance|censo|clip-midi-fingerprint)\.js" >/dev/null; do
  if [ $((SECONDS - SEGUNDO_DE_ARRANQUE)) -ge "$TOPE_DE_ESPERA_EN_SEGUNDOS" ]; then
    echo "otra medida siguió en marcha dos horas: se salta esta noche"; exit 0
  fi
  sleep 60
done
echo "esperó $((SECONDS - SEGUNDO_DE_ARRANQUE)) s a la música, al candado y a otras medidas"

# Pone ../mesa-noche en el último commit, con node_modules y assets enlazados. Vive aparte porque la comparación
# de audio contra las referencias (scripts/oido/noche-contra-referencias.sh) prepara el mismo árbol.
source "$PRINCIPAL/scripts/eval/arbol-de-la-noche.sh"
poner_al_dia_el_arbol_de_la_noche || exit 1
# El perfil `motor` de check:motorpuro y el inventario los necesita el build; aquí no hace falta.

# EL DOMINGO NO CABE EN TRES HORAS (2026-12-13): ese día se regraban los 71 géneros y se mide el balance de todos: huella
# 25 min + censo 1 h + timbre 12 min + balance 2 h 35 min, más las esperas por calor. Con 3 h se cortó con 53 géneros sin
# balance. Los domingos, cinco horas (el temporizador arranca a la 01:30: acaba hacia las 06:30). --horas a mano manda.
HORAS_DE_HOY=()
if [ "$(date +%u)" = 7 ] && [[ " $* " != *" --horas"* ]]; then HORAS_DE_HOY=(--horas=5); fi
cd "$NOCHE" && node scripts/eval/barrido-nocturno.js --salida="$SALIDA" "${HORAS_DE_HOY[@]}" "$@"
echo "=== $(date '+%F %T') fin (código $?)"
# DECLARADO QUE NO SUENA (2026-11-20): el bombo de 143 caras no sonaba y ninguna vara lo veía. ~20 min, sin tocar música;
# su informe va aparte (reportes/declarado) y `npm run noche` dice en una línea si hay casos nuevos.
nice -n 15 node scripts/eval/declarado-que-no-suena.js --salida="$PRINCIPAL/reportes/declarado" || true
echo "=== $(date '+%F %T') declarado-que-no-suena hecho"
# El audio contra las referencias del usuario NO cuelga de aquí desde el 12-17: la noche del 12-17 este guion se saltó
# entero (había otra medida en marcha) y la comparación se perdió con él. Tiene temporizador propio:
# mesa-noche-contra-referencias.timer → scripts/oido/noche-contra-referencias.sh.
# ESCRITOR COMÚN, LOS DOMINGOS (2026-12-12): el barrido del domingo regraba TODOS los géneros (2 canciones enteras), así que
# el lector escritor-comun lee de su caché sin renderizar. Caza el género que se pone a tocar la figura de OTRO (no de su
# hermano de idioma): la cama de gabber que bombeaba como minimal, el arp urbano de una sola nota, el órgano de ska con
# la burbuja de reggae… — se cazaban de uno en uno, por el oído. Tope de 3 h por si la caché quedó corta (barrido cortado).
if [ "$(date +%u)" = 7 ]; then
  mkdir -p "$PRINCIPAL/reportes/escritor-comun"
  timeout 3h nice -n 15 node scripts/eval/censo.js --lectores=escritor-comun --canciones=2 \
    --out="$PRINCIPAL/reportes/escritor-comun/ultimo.json" > "$PRINCIPAL/reportes/escritor-comun/ultimo.log" 2>&1 || true
  echo "=== $(date '+%F %T') escritor-comun hecho"
fi
