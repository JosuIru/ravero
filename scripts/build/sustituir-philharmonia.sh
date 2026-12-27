#!/usr/bin/env bash
# SUSTITUIR PHILHARMONIA POR MATERIAL CC0 (2026-09-16).
#
# Por qué: la licencia de Philharmonia permite USAR los samples en cualquier proyecto,
# incluso comercial, pero prohíbe venderlos o distribuirlos "as is" como samples. Ravero
# sirve los .flac crudos por HTTP: eso ES distribuirlos as is. Mismo criterio que retiró
# el Rickenbacker el 2026-09-04.
#
# Fuentes CC0 (todas verificadas por API el 2026-09-16):
#   VSCO-2 CE   github.com/sgossner/VSCO-2-CE   CC0-1.0  → cuerda y metal
#   Weresax     sfzinstruments/karoryfer.weresax CC0-1.0 → saxo alto
#   FreePats    freepats.zenvoid.org             CC0-1.0 → saxo tenor (de VCSL)
#
# Reproducible: baja las fuentes a assets/multisamples/raw/ (ver cabeceras) y corre esto.
# Los bancos SOSTENIDOS pasan por hornear-loops.py; los PULSADOS/cortos (pizz, spic,
# stac) no buclan nunca y se quedan como están.
set -euo pipefail
# LA OCTAVA NO ES LA MISMA EN TODAS LAS CARPETAS DE VSCO-2. Medido con
# `python3 scripts/audit/sample-pitch.py --bank <banco>` el 2026-09-16: violín solista y
# pizzicato nombran con C4=60, pero viola, cello, contrabajo, trompa, tuba, trémolo,
# spiccato y trompeta van una octava más abajo (C3=60) → --octava 1. Sin esto el motor
# pitch-shiftea una octava entera para compensar y el banco suena "raro".
cd "$(dirname "$0")/../.."
VSCO=assets/multisamples/raw/vsco2-ce
CONSTRUIR="python3 scripts/build/build-banco-por-nombre.py"
LIC_VSCO="CC0 1.0 — VSCO-2 Community Edition (github.com/sgossner/VSCO-2-CE)"

# --- Cuerda sostenida (bucle horneado; tomas recortadas para no doblar el peso) -----
$CONSTRUIR "$VSCO/Strings/Solo Violin/Arco Vib" violin-lead-cc0 \
  "Violín solista (VSCO-2 CE, arco vibrato — 2 capas)" --capas p,f --license "$LIC_VSCO"
$CONSTRUIR "$VSCO/Strings/Viola Section/susvib" viola-cc0 \
  "Viola (VSCO-2 CE, sección, sostenido con vibrato — 2 capas)" --capas v1,v2 --license "$LIC_VSCO" --octava 1
$CONSTRUIR "$VSCO/Strings/Cello Section/susvib" cello-cc0 \
  "Cello (VSCO-2 CE, sección, sostenido con vibrato — 2 capas)" --capas v1,v3 --license "$LIC_VSCO" --octava 1
$CONSTRUIR "$VSCO/Strings/Solo Contrabass/SusVib" double-bass-cc0 \
  "Contrabajo con arco (VSCO-2 CE, sostenido con vibrato — 2 capas)" --capas v1,v3 --license "$LIC_VSCO" --octava 1
$CONSTRUIR "$VSCO/Strings/Solo Violin/Trem" violin-trem-cc0 \
  "Violín trémolo (VSCO-2 CE — 2 capas)" --capas v1,v2 --license "$LIC_VSCO" --octava 1

# --- Metal sostenido ----------------------------------------------------------------
$CONSTRUIR "$VSCO/Brass/F Horn/sus" french-horn-cc0 \
  "Trompa en fa (VSCO-2 CE, sostenido — 3 capas)" --capas v1,v2,v3 --license "$LIC_VSCO" --octava 1
$CONSTRUIR "$VSCO/Brass/Tuba/sus" tuba-cc0 \
  "Tuba (VSCO-2 CE, sostenido — 3 capas)" --capas v1,v2,v3 --license "$LIC_VSCO" --octava 1

# --- Ataques cortos: NO se buclan, pero SÍ rotan tomas ------------------------------
# VSCO-2 trae dos tomas (rr1/rr2) de cada pizzicato, spiccato y staccato. El motor las
# agrupa en una zona y las alterna con su cursor: es lo que evita que una nota repetida
# suene como la misma muestra disparada dos veces (el efecto ametralladora).
$CONSTRUIR "$VSCO/Strings/Solo Violin/Pizz" violin-pizz-cc0 \
  "Violín pizzicato (VSCO-2 CE — 2 capas)" --capas p,f --license "$LIC_VSCO" --rr 2
$CONSTRUIR "$VSCO/Strings/Solo Violin/spic" violin-spic-cc0 \
  "Violín spiccato (VSCO-2 CE — 2 capas)" --capas v1,v2 --license "$LIC_VSCO" --octava 1 --rr 2
$CONSTRUIR "$VSCO/Strings/Cello Section/spic" cello-spic-cc0 \
  "Cello spiccato (VSCO-2 CE, sección — 2 capas)" --capas v1,v2 --license "$LIC_VSCO" --octava 1 --rr 2
$CONSTRUIR "$VSCO/Brass/Trumpet/stac" trumpet-stab-cc0 \
  "Trompeta staccato (VSCO-2 CE — 2 capas)" --capas v1,v2 --license "$LIC_VSCO" --octava 1 --rr 2

# Bucle primero y recorte DESPUÉS: hornear con la toma entera da una costura limpia
# (con las tomas recortadas a 2,6 s la costura mediana era 0,23 — un clic por vuelta),
# y el recorte posterior no mueve los puntos de bucle.
for banco in violin-lead-cc0 viola-cc0 cello-cc0 double-bass-cc0 violin-trem-cc0 french-horn-cc0 tuba-cc0; do
  python3 scripts/build/hornear-loops.py "$banco" --escribir | tail -1
  python3 scripts/build/recortar-tras-bucle.py "$banco" --escribir
done
