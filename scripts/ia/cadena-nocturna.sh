#!/usr/bin/env bash
# IA · CADENA NOCTURNA — los tres trabajos pesados EN SERIE (2026-11-10): con dos a la vez el portátil se iba a 95 °C.
# fábrica de mezclas de club (detector) → violín DDSP largo (reanuda) → contraste Ravero↔real. Programada con
# systemd-run --on-calendar para la madrugada; cada paso deja su log en ~/.local/share/mesa-ia/logs/.
set -u
cd "$(dirname "$0")/../.."
L=$HOME/.local/share/mesa-ia/logs; PY=$HOME/.local/share/mesa-ia/.venv/bin/python; NODE=$(command -v node)
nice -n 12 "$NODE" scripts/ia/fabricar-ravero.js --generos=house,deephouse,techhouse,techno,hardtechno,minimal,trance,psytrance,goa,acid --pistas=mezcla --semillas=7 --segundos=45 --desde=45 --caras-max=5 --paralelo=2 >> "$L/fabrica-club-2026-11-10b.log" 2>&1
nice -n 5 "$PY" scripts/ia/ddsp-violin.py entrenar --epocas 120 --nombre violin-largo --continuar --desde-epoca 70 >> "$L/ddsp-violin-largo-2026-11-09.log" 2>&1
nice -n 10 "$NODE" scripts/ia/contraste-ravero-vs-real.js --canciones=3 --compases=64 > "$L/contraste-2026-11-10.log" 2>&1
