#!/usr/bin/env python3
"""
Empaqueta los splits de trompeta U Iowa (raw/trumpet-split, generados por
build-trumpet-velocity-layers.py) en el banco multicapa:
  1. convierte cada WAV → FLAC ligero en ready-lite/trumpet-uiowa/
  2. genera trumpet-manifest.json con TRES capas de velocidad reales (pp/mf/ff)

Estructura de cada zona (el loader app.js:loadOneSample lee midi/midiHigh/velLow/velHigh,
y el zoneKey incluye la velocidad → coexisten varias zonas por nota = capas reales):
  pp → velocity 1-42 · mf → 43-85 · ff → 86-127
Cromático completo (MIDI 52-87 = registro real de trompeta) → span de zona 0 (sin pitch-stretch).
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
import json, os, re, subprocess

ROOT = os.path.join(os.path.dirname(__file__), "..")
SPLIT = os.path.join(ROOT, "assets/multisamples/raw/trumpet-split")
OUTDIR = os.path.join(ROOT, "assets/multisamples/ready-lite/trumpet-uiowa")
MANIFEST = os.path.join(ROOT, "assets/multisamples/trumpet-manifest.json")
os.makedirs(OUTDIR, exist_ok=True)

VEL = {"pp": (1, 42), "mf": (43, 85), "ff": (86, 127)}

entries = []
for fn in sorted(os.listdir(SPLIT)):
    m = re.match(r"trumpet_(\d+)_(pp|mf|ff)\.wav$", fn)
    if m:
        entries.append((int(m.group(1)), m.group(2), fn))

files = []
for midi, dyn, fn in entries:
    out = f"trumpet_{midi}_{dyn}.flac"
    subprocess.run(
        ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
         "-i", os.path.join(SPLIT, fn), "-c:a", "flac", "-compression_level", "8",
         os.path.join(OUTDIR, out)],
        check=True)
    vl, vh = VEL[dyn]
    files.append({
        "file": f"assets/multisamples/ready-lite/trumpet-uiowa/{out}",
        "midi": midi, "midiHigh": midi, "velLow": vl, "velHigh": vh,
    })

# Orden por capa (velLow) y luego nota: el sampler filtra por velocidad primero.
files.sort(key=lambda f: (f["velLow"], f["midi"]))

manifest = {
    "name": "Trompeta Real (U Iowa MIS — 3 capas pp/mf/ff)",
    "rootMidi": 60,
    "velocityLayers": True,
    "files": files,
}
with open(MANIFEST, "w", encoding="utf-8") as f:
    json.dump(manifest, f, ensure_ascii=False, indent=1)
    f.write("\n")

notas = sorted({m for m, _, _ in entries})
print(f"✓ {len(files)} zonas ({len(notas)} notas × {len(VEL)} capas) MIDI {notas[0]}-{notas[-1]} → {os.path.relpath(MANIFEST, ROOT)}")
