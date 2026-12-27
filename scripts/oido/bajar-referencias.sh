#!/usr/bin/env bash
# BAJAR REFERENCIAS DE YOUTUBE (2026-10-22) — lee scripts/oido/referencias-youtube.txt (género|nombre|búsqueda),
# baja el audio con yt-dlp (~/.local/bin/yt-dlp, instalado con pipx; el de apt daba 403), recorta 90 s de la
# MITAD de la pista (ffmpeg en local: el recorte de yt-dlp pide la URL directa y YouTube la niega) y lo deja en
# referencias/<género>/<nombre>.wav. Si el wav ya existe, lo salta. Las descargas enteras quedan en /tmp.
# Uso: npm run referencias:bajar [-- solo-este-genero]
set -u
cd "$(dirname "$0")/../.."
YT=${YTDLP:-$HOME/.local/bin/yt-dlp}; [ -x "$YT" ] || YT=yt-dlp
TMP=$(mktemp -d /tmp/referencias-yt.XXXXXX)
while IFS='|' read -r genero nombre busqueda; do
  case "$genero" in ''|\#*) continue;; esac
  [ $# -ge 1 ] && [ "$1" != "$genero" ] && continue
  mkdir -p "referencias/$genero"; out="referencias/$genero/$nombre.wav"
  [ -s "$out" ] && { echo "· $genero/$nombre ya está"; continue; }
  # </dev/null en yt-dlp y ffmpeg (2026-11-09): dentro del `while read` leían de la entrada estándar y se comían
  # trozos de la línea siguiente — géneros mutilados («ouse», «rance») y pistas en carpetas falsas.
  if "$YT" -q --no-warnings -f bestaudio -o "$TMP/$nombre.%(ext)s" "ytsearch1:$busqueda" </dev/null \
     && f=$(ls "$TMP/$nombre".* | head -1) \
     && dur=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$f" | cut -d. -f1) \
     && ini=$(( dur/2 - 45 )) && [ "$ini" -ge 0 ] \
     && ffmpeg -nostdin -loglevel error -y -ss "$ini" -t 90 -i "$f" -ac 2 -ar 44100 "$out" </dev/null; then
    echo "✓ $genero/$nombre (${dur}s, desde ${ini}s) ← $($YT --no-warnings --print title --flat-playlist "ytsearch1:$busqueda" 2>/dev/null </dev/null)"
  else echo "✗ $genero/$nombre"; fi
done < scripts/oido/referencias-youtube.txt
rm -rf "$TMP"
