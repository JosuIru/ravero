#!/bin/bash
# Mide la CPU REAL del motor en Chrome: % de un núcleo por hilo del proceso renderer que
# aloja la pestaña (hilo de audio "Realtime AudioWorklet" = TODO el grafo cuando hay un
# worklet; "Reverb convolution" = convolvers largos en hilos de fondo; "chrome" = main).
# Uso: scripts/medir-cpu-audio.sh [segundos=15] [pid]   (sin pid: el renderer con más CPU de audio)
# Vara del 2026-09-07 (deephouse, escritorio i7-9750H): total 53 % de UN núcleo — worklet
# batería+bajo ≈11 %, 4 reverbs ≈5 %, resto grafo nativo ≈30 %, main thread ≈2 %.
# En pausa: 2 %. Medir SIEMPRE ≥15 s y con un control (misma tanda, sin cambio).
VENTANA=${1:-15}; P=$2; HZ=$(getconf CLK_TCK)
if [ -z "$P" ]; then
  mejor=0
  for c in /proc/[0-9]*/task/[0-9]*/comm; do
    grep -q "Realtime AudioW\|AudioOutputDevi" "$c" 2>/dev/null || continue
    pid=$(echo "$c" | cut -d/ -f3); tid=$(basename "$(dirname "$c")")
    v=$(awk '{print $14+$15}' /proc/$pid/task/$tid/stat 2>/dev/null); [ "${v:-0}" -gt "$mejor" ] && { mejor=$v; P=$pid; }
  done
fi
[ -z "$P" ] && { echo "no hay renderer con hilo de audio"; exit 1; }
declare -A A; for t in /proc/$P/task/*; do A[$(basename $t)]=$(awk '{print $14+$15}' $t/stat 2>/dev/null); done
T0=$(awk '{print $14+$15}' /proc/$P/stat); sleep "$VENTANA"; T1=$(awk '{print $14+$15}' /proc/$P/stat)
echo "renderer $P — TOTAL $(( (T1-T0)*100/HZ/VENTANA )).$(( ((T1-T0)*1000/HZ/VENTANA)%10 ))% de un núcleo en ${VENTANA}s"
for t in /proc/$P/task/*; do id=$(basename $t); v=$(awk '{print $14+$15}' $t/stat 2>/dev/null); d=$(( v - ${A[$id]:-0} )); [ $d -gt 0 ] && echo "  $(( d*100/HZ/VENTANA )).$(( (d*1000/HZ/VENTANA)%10 ))% $(cat $t/comm)"; done | sort -rn | head -8
