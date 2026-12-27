#!/bin/bash
# CADENA NOCTURNA — ¿qué pasadas de acabado no hacen nada en NINGÚN género? (2026-12-17)
# La cadena está congelada en 80 (check:cadenaacabado); para adelgazarla hay que saber cuáles sobran, y eso no lo dice
# un género suelto: en country 40 de las 64 medidas no tocaron nada, pero muchas son de otros géneros.
# Corre scripts/eval/cadena-en-marcha.js género a género sobre el ÚLTIMO COMMIT (../mesa-noche), espera al candado de
# medida y al calor, y para a la hora tope. Lo medido se guarda por género: volver a lanzarlo sigue por donde iba.
# UNA canción por género es UNA cara: «nunca actúa» es sospechosa, no condenada. Antes de retirarla, mirar su género.
#   bash scripts/eval/cadena-nocturna.sh [--hasta=08:30] [--compases=96] [--canciones=1] [--carpeta=nombre] [género…]
# Informe en reportes/cadena-noche/ultimo.txt; registro en registro.log. Para medir de cero: vaciar reportes/cadena-noche/generos/.
# --canciones=N mide N canciones seguidas por género = N caras (el arnés rota la cara con el número de canción): para
# juzgar una pasada que solo vive en una cara (fiddle de bluegrass, tanpura, idioma de Asia). Con --carpeta=caras lo
# guarda en reportes/cadena-noche/caras/, aparte de la tanda de una canción por género. «country:bluegrass» fija la cara.
set -u
PRINCIPAL="$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
NOCHE="$(dirname "$PRINCIPAL")/mesa-noche"
SALIDA="$PRINCIPAL/reportes/cadena-noche"
HASTA="08:30"; COMPASES=96; CANCIONES=1; GENEROS=()
for argumento in "$@"; do
  case "$argumento" in
    --hasta=*) HASTA="${argumento#*=}" ;;
    --compases=*) COMPASES="${argumento#*=}" ;;
    --canciones=*) CANCIONES="${argumento#*=}" ;;
    --carpeta=*) SALIDA="$SALIDA/${argumento#*=}" ;;
    *) GENEROS+=("$argumento") ;;
  esac
done
FIN="$(date -d "today $HASTA" +%s)" || exit 1
mkdir -p "$SALIDA/generos"
exec >> "$SALIDA/registro.log" 2>&1
echo "=== $(date '+%F %T') cadena nocturna, hasta las $HASTA"

quedan_segundos() { echo $((FIN - $(date +%s))); }
[ "$(quedan_segundos)" -gt 0 ] || { echo "ya pasó la hora tope"; exit 0; }
exec 9>"/run/user/$(id -u)/mesa-medida.lock"
flock -w "$(quedan_segundos)" 9 || { echo "el candado siguió cogido hasta la hora tope"; exit 0; }
while pgrep -f "^node scripts/eval/(track-balance|censo|clip-midi-fingerprint)\.js" >/dev/null; do
  [ "$(quedan_segundos)" -gt 0 ] || { echo "otra medida siguió en marcha hasta la hora tope"; exit 0; }
  sleep 60
done

source "$PRINCIPAL/scripts/eval/arbol-de-la-noche.sh"
poner_al_dia_el_arbol_de_la_noche || { echo "no se pudo poner al día $NOCHE"; exit 1; }
cd "$NOCHE" || exit 1

# Los mismos géneros que el barrido (fichas del inventario) más sueño y órbita, que él deja fuera y tienen pasadas suyas.
# Barajados siempre igual: si la noche se corta, lo medido cubre familias distintas y no solo la primera mitad del abecedario.
if [ ${#GENEROS[@]} -eq 0 ]; then
  mapfile -t GENEROS < <({ sed -nE 's/^### ([a-z][a-z-]*)[[:space:]]*$/\1/p' docs/INVENTARIO-MOTOR.md \
    | grep -vxE 'mixed|palimpsesto-hard|hardstyle|indusjungle'; printf 'orbita\nsueno\n'; } | sort -u \
    | while read -r genero; do echo "$(printf %s "$genero" | md5sum | cut -c1-8) $genero"; done | sort | cut -d' ' -f2)
fi

TEMPERATURA_MAXIMA=85
temperatura() { cat /sys/class/thermal/thermal_zone*/temp 2>/dev/null | sort -n | tail -1 | awk '{print int($1/1000)}'; }
medidos=0; fallidos=()
for genero in "${GENEROS[@]}"; do
  [ -s "$SALIDA/generos/${genero/:/-}.json" ] && continue
  while [ "$(quedan_segundos)" -gt 0 ] && [ "$(temperatura)" -ge "$TEMPERATURA_MAXIMA" ]; do sleep 20; done
  [ "$(quedan_segundos)" -gt 0 ] || { echo "hora tope: paro antes de $genero"; break; }
  SEGUNDO_DE_ARRANQUE=$SECONDS
  # «country:bluegrass» = género con la cara fijada; se guarda como country-bluegrass.json.
  if timeout $((12 * CANCIONES))m nice -n 15 node scripts/eval/cadena-en-marcha.js --generos="${genero%%:*}" --cara="$( [[ $genero == *:* ]] && echo "${genero#*:}")" --compases="$COMPASES" --canciones="$CANCIONES" \
      --salida="$SALIDA/generos/${genero/:/-}.json" > "$SALIDA/ultima-medida.log" 2>&1; then
    medidos=$((medidos + 1)); echo "$(date +%T) $genero · $((SECONDS - SEGUNDO_DE_ARRANQUE)) s"
  else
    fallidos+=("$genero"); echo "$(date +%T) $genero FALLÓ: $(tail -3 "$SALIDA/ultima-medida.log" | tr '\n' ' ' | cut -c1-300)"
  fi
done

faltan=(); for genero in "${GENEROS[@]}"; do [ -s "$SALIDA/generos/${genero/:/-}.json" ] || faltan+=("$genero"); done
{
  echo "CADENA NOCTURNA · $(date '+%F %T') · commit $(git rev-parse --short HEAD) · $COMPASES compases, $CANCIONES canción(es) por género"
  echo "Sin medir (${#faltan[@]}): ${faltan[*]:-ninguno}"
  node scripts/eval/cadena-en-marcha.js --resumir="$SALIDA/generos"
} > "$SALIDA/ultimo.txt" 2>&1
echo "=== $(date '+%F %T') fin: $medidos medidos, ${#fallidos[@]} fallidos, ${#faltan[@]} sin medir"
