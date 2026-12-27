#!/usr/bin/env bash
# ============================================================================
# MÁS VOCES DE BALLENA para la capa de atmósfera (modo Sueño 😴 / ambient / newage).
#
# Hasta ahora el pool de sueño tenía UNA sola voz cantada de verdad (whale-low) —
# de ahí el oído "las ballenas molan pero solo hay una". Aquí entran SIETE especies/
# poblaciones distintas del archivo acústico de NOAA/PMEL (hidrófonos SOSUS y
# fondeos autónomos) + el canto de jorobada de Alaska en tiempo real.
#
# LICENCIA: obra de empleados del Gobierno de EE. UU. → DOMINIO PÚBLICO
# (17 U.S.C. § 105). Ver assets/atmosphere/LICENSE-NOAA.txt.
#
# PROCESADO — el porqué de cada número:
#  · Los originales de misticeto son INFRASONIDOS (10-60 Hz): NOAA los publica
#    acelerados ×10 para que se oigan (por eso los nombres "10x"). A ×10 quedan en
#    160-510 Hz, que es rango de VOZ — justo lo que el oído interpreta como un
#    gemido humano y despierta al durmiente (la lección de 2026-07-28).
#    Se ralentizan de vuelta hasta dejar el centro espectral en ~110-180 Hz:
#    grave de pecho, reconocible como ballena, sin entrar en banda vocal.
#  · Ralentizar también ALARGA: cada voz acaba durando 14-22 s, que es el tempo
#    de una llamada real y el de una respiración lenta.
#  · Fades de 2-3 s: ninguna aparición empieza ni acaba con un canto.
#  · highpass 25 Hz: tras ralentizar, la cola infrasónica no se oye pero se come
#    headroom y hace bombear al máster.
#  · Nivel: media −30 dB / picos −12 dB para las graves (las existentes van a −33/−15).
#    Un tono de 130 Hz necesita más SPL que uno de banda ancha para la MISMA
#    sonoridad percibida (curvas de igual sonoridad): igualarlas por número las
#    dejaría inaudibles. El canto de jorobada, que sí es de banda media, va a la
#    referencia clásica −33/−15.
#
# Uso:  bash scripts/ingest/noaa-whales.sh
# ============================================================================
set -euo pipefail

BASE="https://www.pmel.noaa.gov/acoustics/whales/sounds/whalewav"
NPS="https://www.nps.gov/glba/learn/nature/upload"
OUT="assets/atmosphere"
WEB="web-deploy/assets/atmosphere"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
mkdir -p "$OUT"
[ -d "$WEB" ] && mkdir -p "$WEB"

# NIVEL — la referencia es whale-low.mp3 (media −19 dB, pico −8 dB).
# Oído 2026-07-30: "súbele a las demás para que se escuchen bien". Y el número lo
# respaldaba: whale-low estaba 14 dB por encima de TODAS las otras ballenas del repo,
# que es justo por lo que era la única que se oía. Las demás no estaban mal grabadas:
# estaban mal niveladas.
#
# Se sube cada voz hasta que toca el PRIMERO de los dos topes —media −19 o pico −8—
# y no más. Igualar solo por media obligaría al limitador a comer 5-8 dB en las de
# mucha cresta (la respiración, los pulsos del rorcual) y eso no es subir el volumen:
# es aplastar el gesto. Se tolera hasta 3 dB de limitación, que es transparente.
#
# nombre | url | inicio_s | duracion_s | ralentizacion | media_dB | pico_dB
# La ralentización es el factor de playback (0.35 = a un tercio de velocidad).
LISTA=$(cat <<'EOF'
whale-blue-pacific|BASE/nepblue24s10x.wav|11|12|0.70|-19|-8
whale-blue-west|BASE/wblue26s10x.wav|7|12|0.70|-19|-8
whale-blue-south|BASE/etpb3_10xc-BlueWhaleSouthPacific-10x.wav|2|12|0.60|-19|-8
whale-blue-atlantic|BASE/atlblue_512_64_0-50_10x.wav|4|10.5|0.75|-19|-8
whale-fin-pulse|BASE/atlfin_128_64_0-50-FinWhaleAtlantic-10x.wav|6|12|0.60|-19|-8
whale-minke|BASE/atlmin_512_64_0-50_10x.wav|1|8|0.42|-19|-8
whale-52hz|BASE/ak52_10x.wav|2|7|0.35|-19|-8
whale-humpback-song|BASE/akhumphi1x.wav|26|16|0.85|-19|-8
whale-momcalf|NPS/06_22_2020_1700-1725a_vocals_longer_MOMCALF_AMPLIFIED.mp3|4|15|1.0|-19|-8
EOF
)

hechas=0
while IFS='|' read -r nombre url ini dur rate media pico; do
  [ -z "$nombre" ] && continue
  url="${url/BASE\//$BASE/}"; url="${url/NPS\//$NPS/}"
  echo "→ $nombre"
  crudo="$TMP/$nombre.src"
  curl -fsSL --max-time 120 "$url" -o "$crudo"

  # Recorte + ralentización (asetrate baja pitch y alarga a la vez, como una cinta)
  # + highpass + fades. Se trabaja en WAV para medir sin la pérdida del mp3.
  sr=$(ffprobe -v error -select_streams a:0 -show_entries stream=sample_rate -of csv=p=0 "$crudo")
  nuevoSr=$(python3 -c "print(int(round($sr * $rate)))")
  finalDur=$(python3 -c "print(round($dur / $rate, 3))")
  fadeOut=$(python3 -c "print(round($finalDur - 3, 3))")
  ffmpeg -nostdin -y -loglevel error -i "$crudo" \
    -af "atrim=start=$ini:duration=$dur,asetpts=N/SR/TB,asetrate=$nuevoSr,aresample=44100,highpass=f=25,afade=t=in:st=0:d=2.5,afade=t=out:st=$fadeOut:d=3" \
    -ac 1 "$TMP/$nombre.step1.wav"

  # Ganancia: la que toque el primero de los dos topes (media o pico + los 3 dB de
  # limitación tolerada), y solo entonces se doman los picos que asomen.
  medicion=$(ffmpeg -nostdin -i "$TMP/$nombre.step1.wav" -af volumedetect -f null /dev/null 2>&1)
  mediaActual=$(echo "$medicion" | grep -oP 'mean_volume: \K-?[0-9.]+')
  picoActual=$(echo "$medicion" | grep -oP 'max_volume: \K-?[0-9.]+')
  ganancia=$(python3 -c "print(round(min($media - ($mediaActual), $pico + 3 - ($picoActual)), 2))")
  techo=$(python3 -c "print(round(10**($pico/20), 4))")
  ffmpeg -nostdin -y -loglevel error -i "$TMP/$nombre.step1.wav" \
    -af "volume=${ganancia}dB,alimiter=limit=$techo:attack=20:release=400:level=disabled" \
    -ac 1 "$TMP/$nombre.step2.wav"

  ffmpeg -nostdin -y -loglevel error -i "$TMP/$nombre.step2.wav" -ac 1 -ar 44100 -b:a 96k "$OUT/$nombre.mp3"
  [ -d "$WEB" ] && cp "$OUT/$nombre.mp3" "$WEB/$nombre.mp3"
  printf "   "; ffmpeg -nostdin -i "$OUT/$nombre.mp3" -af volumedetect -f null /dev/null 2>&1 \
    | grep -oE '(mean|max)_volume: -?[0-9.]+ dB' | tr '\n' ' '; echo
  hechas=$((hechas + 1))
done <<< "$LISTA"

echo "[noaa-whales] $hechas voces → $OUT"
echo "Registradas en ONESHOT_FILES de src/audio/atmosphere-layer.js (y en los pools de sueño/ambient/newage/ingravidez)."
