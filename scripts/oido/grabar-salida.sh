#!/usr/bin/env bash
# GRABAR LO QUE SUENA POR LOS ALTAVOCES (2026-10-11) — para medir una referencia mientras el usuario la reproduce
# en el navegador (YouTube, un tema…), sin descargarla: el «monitor» de la salida por defecto de PipeWire.
# Así se grabó «30 Different Fiddle Styles» estilo a estilo para `npm run oido:fiddle`. El audio de una referencia
# con derechos se queda en ~/pistas-ravero: NO se versiona.
#
# MODO REFERENCIA (2026-10-20): la grabación de psy del 10-19 acabó en el OPFS de Brave como `0000002x` (WebM sin
# nombre) y hubo que ir a buscarla; y ronda-ciega.html no tenía nada que leer porque referencias/<genero>/ no
# existía. Con --genero la grabación va directa ahí (gitignorado: fuera del repo), con nombre legible, y sin
# segundos graba hasta Ctrl+C. Sirve igual para grabar a Ravero EN VIVO con la cara que el usuario eligió.
# OJO: graba TODO lo que sale por los altavoces (avisos, otra pestaña): silencia lo demás mientras graba.
#
# Uso: bash scripts/oido/grabar-salida.sh <segundos> <salida.wav>
#      npm run grabar -- --genero=goa [--nombre=psy-de-referencia] [segundos]
#      después: npm run comparar -- referencias/goa reportes/oido/wav/<render>
set -euo pipefail
RAIZ="$(cd "$(dirname "$0")/../.." && pwd)"

resumir() {
  python3 -c "import scipy.io.wavfile as w,numpy as n,sys;r,x=w.read(sys.argv[1]);x=x.astype(float)/32768;print(f'{len(x)/r:.0f} s · rms {n.sqrt(n.mean(x**2)):.3f}' + (' · ¡SILENCIO! ¿suena algo?' if n.sqrt(n.mean(x**2))<1e-3 else ''))" "$1"
}

grabar() { # $1 = segundos (vacío = hasta Ctrl+C), $2 = salida
  local comando=(pw-record --target @DEFAULT_AUDIO_SINK@ -P '{ stream.capture.sink=true }' --rate 44100 --channels 2 "$2")
  if [[ -n "$1" ]]; then timeout "$1" "${comando[@]}" || true
  else
    # Ctrl+C debe parar pw-record (que cierra el WAV bien) pero no este script, que aún tiene que resumir.
    trap 'true' INT
    "${comando[@]}" || true
    trap - INT
  fi
}

if [[ "${1:-}" =~ ^[0-9]+$ ]]; then
  segundos="$1"; salida="${2:?archivo de salida}"
  grabar "$segundos" "$salida"; resumir "$salida"; exit 0
fi

genero=""; nombre="grabacion"; segundos=""
for argumento in "$@"; do
  case "$argumento" in
    --genero=*) genero="${argumento#--genero=}" ;;
    --nombre=*) nombre="${argumento#--nombre=}" ;;
    [0-9]*) segundos="$argumento" ;;
    *) echo "argumento desconocido: $argumento" >&2; exit 2 ;;
  esac
done
[[ -n "$genero" ]] || { echo "uso: npm run grabar -- --genero=goa [--nombre=x] [segundos]" >&2; exit 2; }
# El nombre acaba en un archivo: nada de espacios ni barras.
nombre="$(echo "$nombre" | tr ' /' '-_')"
carpeta="$RAIZ/referencias/$genero"; mkdir -p "$carpeta"
salida="$carpeta/$nombre-$(date +%Y-%m-%d-%Hh%M).wav"
echo "Grabando la salida de audio → ${salida#"$RAIZ"/}"
[[ -n "$segundos" ]] && echo "($segundos s)" || echo "(Ctrl+C para parar)"
grabar "$segundos" "$salida"
resumir "$salida"
echo "Compárala: npm run comparar -- ${salida#"$RAIZ"/} reportes/oido/wav/<render>"
echo "A ciegas: ronda-ciega.html (con el dev-server) ya la empareja con el último snapshot de $genero."
