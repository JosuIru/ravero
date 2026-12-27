#!/bin/bash
# NOCHE CONTRA REFERENCIAS — lanzador (2026-12-17). Lo llama su propio temporizador de systemd --user (05:00):
#   ~/.config/systemd/user/mesa-noche-contra-referencias.{service,timer}
# Compara el audio del ÚLTIMO COMMIT con el rango de las grabaciones de referencia del usuario, cinco géneros por
# noche (scripts/oido/noche-contra-referencias.py). Nació colgado del final del barrido nocturno y la primera noche
# (12-17) no corrió: el barrido se saltó entero porque había otra medida en marcha, y se llevó esto por delante.
# Por eso aquí NO se rinde a la primera: espera al candado de medida y a que acaben las medidas de otras sesiones,
# hasta TOPE_DE_ESPERA_EN_SEGUNDOS. Pasado ese tope se deja para mañana: de día el render calienta el portátil
# mientras se usa. Informe en reportes/oido/noche-referencias/ultimo.md; registro, en registro.log de esa carpeta.
# A mano: bash scripts/oido/noche-contra-referencias.sh [--generos=house,techno] [--solo-informe]
set -u
PRINCIPAL="$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
NOCHE="$(dirname "$PRINCIPAL")/mesa-noche"
SALIDA="$PRINCIPAL/reportes/oido/noche-referencias"
PYTHON_DEL_OIDO="$HOME/.local/share/mesa-oido/.venv/bin/python"
# Arranca a las 05:00: entre semana el barrido (01:30) acaba hacia las 04:45; el domingo, hacia las 06:30 o más
# tarde. Tres horas y media de espera = empezar como muy tarde a las 08:30.
TOPE_DE_ESPERA_EN_SEGUNDOS=12600
mkdir -p "$SALIDA"
exec >> "$SALIDA/registro.log" 2>&1
echo "=== $(date '+%F %T') noche contra referencias"

if [ ! -x "$PYTHON_DEL_OIDO" ]; then
  echo "falta el venv del oído ($PYTHON_DEL_OIDO): se salta"; exit 0
fi

SEGUNDO_DE_ARRANQUE=$SECONDS
# El candado compartido entre sesiones: un solo trabajo pesado a la vez. Se queda en el descriptor 9 toda la pasada.
source "$PRINCIPAL/scripts/eval/esperar-silencio.sh"
if ! esperar_a_que_no_suene "$TOPE_DE_ESPERA_EN_SEGUNDOS"; then
  echo "la música siguió sonando hasta el tope de espera: se deja para mañana"; exit 0
fi
exec 9>"/run/user/$(id -u)/mesa-medida.lock"
if ! flock -w $((TOPE_DE_ESPERA_EN_SEGUNDOS - SECONDS + SEGUNDO_DE_ARRANQUE)) 9; then
  echo "el candado de medida siguió cogido hasta el tope de espera: se deja para mañana"; exit 0
fi
# Hay medidas de sesiones de trabajo que no cogen el candado (las mismas que hacen saltarse al barrido): se espera
# a que acaben en vez de saltarse la noche.
while pgrep -f "^node scripts/eval/(track-balance|censo|clip-midi-fingerprint)\.js" >/dev/null; do
  if [ $((SECONDS - SEGUNDO_DE_ARRANQUE)) -ge "$TOPE_DE_ESPERA_EN_SEGUNDOS" ]; then
    echo "otra medida siguió en marcha hasta el tope de espera: se deja para mañana"; exit 0
  fi
  sleep 60
done
echo "esperó $((SECONDS - SEGUNDO_DE_ARRANQUE)) s a la música, al candado y a otras medidas"

source "$PRINCIPAL/scripts/eval/arbol-de-la-noche.sh"
poner_al_dia_el_arbol_de_la_noche || { echo "no se pudo poner al día $NOCHE"; exit 1; }

# El script se llama por la ruta del árbol principal; lo que renderiza es $NOCHE (el último commit).
timeout 70m nice -n 15 "$PYTHON_DEL_OIDO" "$PRINCIPAL/scripts/oido/noche-contra-referencias.py" \
  --motor="$NOCHE" --salida="$SALIDA" "$@"
echo "=== $(date '+%F %T') fin (código $?)"
