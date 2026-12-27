#!/bin/bash
# Juez de caras nocturno (2026-11-12): una parte de las caras cada noche, canción entera y cara fijada.
# Un cuarto por noche desde el 2026-11-19 (era un séptimo): la pasada de 69 caras tarda 12-50 min de un tope de 2,5 h.
# Lo lanza el temporizador de usuario mesa-juez-de-caras.timer a las 00:45; suele acabar en 25 min; el barrido (01:30 desde el 12-13) espera su candado.
cd "$(dirname "$(readlink -f "$0")")/../.." || exit 1
mkdir -p reportes/juez
# Si está sonando música, espera a que pare (esperar-silencio.sh) y lo esperado sale de sus 2,5 h: su servicio corta a las 2,75.
source scripts/eval/esperar-silencio.sh
if ! esperar_a_que_no_suene 5400 > reportes/juez/registro.log 2>&1; then
  echo "la música siguió sonando hora y media: el juez se salta esta noche" >> reportes/juez/registro.log; exit 0
fi
HORAS_QUE_QUEDAN=$(awk -v esperado="$SECONDS" 'BEGIN { printf "%.2f", 2.5 - esperado / 3600 }')
nice -n 19 "${HOME}/.nvm/versions/node/v18.20.0/bin/node" scripts/eval/juez-de-caras.js --turno=auto/4 --horas="$HORAS_QUE_QUEDAN" >> reportes/juez/registro.log 2>&1
