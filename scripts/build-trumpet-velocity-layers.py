#!/usr/bin/env python3
"""
Parte las grabaciones agrupadas de trompeta de U Iowa (dominio publico) en notas
individuales por dinamica (pp/mf/ff) para construir capas de velocidad reales.

Cada archivo fuente (p.ej. Trumpet.novib.ff.C4B4.aiff) contiene varias notas
cromaticas en secuencia separadas por silencio. Se detecta el silencio con ffmpeg,
se VERIFICA que el numero de segmentos coincide con el numero de notas esperado
(si no, aborta para no desafinar), y se exporta cada nota como WAV mono 44.1k
normalizado, mapeada a su MIDI por orden cromatico.
"""

# --- SEGURO: --help NO debe ejecutar el builder (auditoría 2026-08-03) -----------
# Estos builders empiezan a trabajar (y a SOBRESCRIBIR manifests) en cuanto se
# ejecutan, sin mirar los argumentos. Durante la auditoría, un `--help` exploratorio
# reescribió assets/multisamples/cello-manifest.json y tumbó el banco Philharmonia
# de 3 capas por otro de una. Interceptar la ayuda es barato y evita repetirlo.
import sys as _sys
if "--help" in _sys.argv or "-h" in _sys.argv:
    print(__doc__ or "")
    print("\n⚠️  ESTE SCRIPT ESCRIBE EN assets/ (manifests y/o audio troceado).")
    print("    Ejecutalo sin argumentos solo cuando quieras REGENERAR el banco.")
    raise SystemExit(0)
# --------------------------------------------------------------------------------
import subprocess, re, os, sys

RAW = os.path.join(os.path.dirname(__file__), "..", "assets/multisamples/raw/trumpet-uiowa")
OUT = os.path.join(os.path.dirname(__file__), "..", "assets/multisamples/raw/trumpet-split")
os.makedirs(OUT, exist_ok=True)

# (rango_en_nombre, midi_inicial, num_notas_esperado)
RANGES = {
    "E3B3": (52, 8),    # E3..B3
    "C4B4": (60, 12),   # C4..B4
    "C5B5": (72, 12),   # C5..B5
    "C6Eb6": (84, 4),   # C6..Eb6  (pp, ff)
    "C6D6": (84, 3),    # C6..D6   (mf)
}
DYN_RANGES = {
    "pp": ["E3B3", "C4B4", "C5B5", "C6Eb6"],
    "mf": ["E3B3", "C4B4", "C5B5", "C6D6"],
    "ff": ["E3B3", "C4B4", "C5B5", "C6Eb6"],
}

def detect_segments(path, noise_db=-45, min_sil=1.5):
    """Devuelve lista de (start,end) de cada nota usando silencedetect."""
    cmd = ["ffmpeg", "-hide_banner", "-i", path,
           "-af", f"silencedetect=noise={noise_db}dB:d={min_sil}", "-f", "null", "-"]
    out = subprocess.run(cmd, capture_output=True, text=True).stderr
    dur = None
    m = re.search(r"Duration: (\d+):(\d+):([\d.]+)", out)
    if m:
        dur = int(m.group(1))*3600 + int(m.group(2))*60 + float(m.group(3))
    sil_starts = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", out)]
    sil_ends = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", out)]
    # nota = desde un silence_end (onset) hasta el siguiente silence_start (offset)
    segments = []
    for onset in sil_ends:
        offset = next((s for s in sil_starts if s > onset + 0.05), dur)
        # Nota real >= 1s. Descarta el silence_end FANTASMA del final del archivo (el
        # silencio de cola termina en EOF y emite un silence_end sin nota detras -> segmento
        # de longitud ~0).
        if offset and (offset - onset) > 1.0:
            segments.append((onset, offset))
    return segments

def export_note(src, start, end, midi, dyn):
    name = f"trumpet_{midi}_{dyn}.wav"
    dst = os.path.join(OUT, name)
    # Pre-roll de 30ms para conservar el ataque; recorte de cola; mono 44.1k;
    # quita silencio de cabeza/cola conservando el ataque; lowpass suave; normaliza.
    dur = (end - start) + 0.10
    af = ("silenceremove=start_periods=1:start_silence=0.02:start_threshold=-50dB,"
          "areverse,silenceremove=start_periods=1:start_silence=0.05:start_threshold=-55dB,areverse,"
          "lowpass=f=8500,loudnorm=I=-18:TP=-2:dual_mono=true")
    cmd = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
           "-ss", str(max(0, start - 0.03)), "-t", str(dur), "-i", src,
           "-ac", "1", "-ar", "44100", "-af", af, dst]
    subprocess.run(cmd, check=True)
    return name

total = 0
errors = []
for dyn, ranges in DYN_RANGES.items():
    for rng in ranges:
        src = os.path.join(RAW, f"Trumpet.novib.{dyn}.{rng}.aiff")
        if not os.path.exists(src):
            errors.append(f"falta {src}"); continue
        start_midi, expected = RANGES[rng]
        segs = detect_segments(src)
        if len(segs) != expected:
            errors.append(f"{dyn}/{rng}: {len(segs)} segmentos, esperaba {expected} -> SALTADO")
            continue
        for i, (s, e) in enumerate(segs):
            export_note(src, s, e, start_midi + i, dyn)
            total += 1
        print(f"OK {dyn}/{rng}: {len(segs)} notas ({start_midi}-{start_midi+expected-1})")

print(f"\n=== {total} notas exportadas a {OUT} ===")
if errors:
    print("ERRORES:")
    for e in errors:
        print("  -", e)
    sys.exit(1)
