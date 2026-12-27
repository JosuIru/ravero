#!/usr/bin/env bash
# ESCUCHAR EN SERIO (2026-10-08). Toma el candado de medida mientras el usuario escucha: ninguna
# sonda pesada (renders, tandas, huella, barrido nocturno) arranca hasta que se suelte con Ctrl+C.
# Es el mismo candado que toman las sondas, así que el semáforo de la mesa lo verá "ocupado": por
# eso se deja una marca de QUIÉN lo tiene, para que el semáforo diga "reservado para ti" y no "sonda".
CANDADO="/run/user/$(id -u)/mesa-medida.lock"
MARCA="/run/user/$(id -u)/mesa-escuchando"
limpiar() { rm -f "$MARCA"; echo; echo "Candado suelto: las sondas pueden volver a medir."; }
trap limpiar EXIT INT TERM
exec 9>"$CANDADO"
if ! flock -n 9; then
  echo "Hay una medida corriendo ahora mismo. Espero a que termine…"
  flock 9
fi
echo "$$" > "$MARCA"
echo "Candado tomado: escucha tranquilo, no arrancará ninguna sonda. Ctrl+C para soltarlo."
# El sueño va en segundo plano y se espera: así Ctrl+C llega al trap al instante (con el sleep en
# primer plano, bash no atiende la señal hasta que el sleep termina y la marca se quedaba puesta).
sleep infinity 9<&- &   # el hijo NO hereda el candado: si no, un sleep huérfano lo retiene
wait $!
