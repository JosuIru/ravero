#!/usr/bin/env python3
"""
PIANO ACÚSTICO CON CAPAS DE VELOCIDAD — U Iowa MIS (dominio público).

El piano MIS viene UNA NOTA POR ARCHIVO (Piano.pp.Bb0.aiff … Piano.ff.C8.aiff,
~260 archivos), así que no hay troceo: descarga directa (idempotente, a
raw/piano-uiowa gitignored) y conversión.

Dieta de tamaño (ready-lite va en git y ya pesa 1.2G): muestreamos cada 3
semitonos (estiramiento máx ±1.5 st — inaudible en piano) × 3 dinámicas ≈ 90
archivos, mono 44.1k, recortados a 7 s con fade de cola.

Normalización: el RMS global engaña en un sonido percusivo con cola — se mide
el CUERPO (primeros 1.5 s) y se lleva a −17.5 dB (patrón de la casa: la capa
aporta timbre, el nivel lo pone la velocity), con techo de pico −1 dBFS.

Uso:  python3 scripts/build-piano-velocity-layers.py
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
import json
import os
import re
import subprocess
import sys
import urllib.request

ROOT = os.path.join(os.path.dirname(__file__), "..")
RAW = os.path.join(ROOT, "assets", "multisamples", "raw", "piano-uiowa")
OUT = os.path.join(ROOT, "assets", "multisamples", "ready-lite", "piano-uiowa")
MANIFEST = os.path.join(ROOT, "assets", "multisamples", "piano-acoustic-manifest.json")
BASE = "https://theremin.music.uiowa.edu/sound files/MIS/Piano_Other/piano/"

SEMITONE = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
VEL = [("pp", 1, 42), ("mf", 43, 85), ("ff", 86, 127)]
TARGET_RMS_DB = -17.5


def note_to_midi(token):
    match = re.fullmatch(r"([A-G])(b|#)?(\d)", token)
    if not match:
        return None
    semi = SEMITONE[match.group(1)] + (1 if match.group(2) == "#" else -1 if match.group(2) == "b" else 0)
    return 12 * (int(match.group(3)) + 1) + semi


def midi_to_note(midi):
    NAMES = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"]
    return f"{NAMES[midi % 12]}{midi // 12 - 1}"


def descargar(nombre):
    destino = os.path.join(RAW, nombre)
    if os.path.exists(destino) and os.path.getsize(destino) > 100000:
        return destino
    url = (BASE + nombre).replace(" ", "%20")
    try:
        urllib.request.urlretrieve(url, destino)
        return destino
    except Exception as e:
        print(f"  ⚠ {nombre}: {e}")
        if os.path.exists(destino):
            os.remove(destino)
        return None


def detectar_inicio(ruta):
    """Los AIFF de Iowa traen PREROLL de silencio (hasta 4 s antes del golpe) —
    sin recortarlo, el loader arranca la voz en la cola del decay (piano MUDO,
    cazado 2026-07-10 con playStartSec 3.9). Devuelve el segundo del golpe."""
    det = subprocess.run(
        ["ffmpeg", "-i", ruta, "-af", "silencedetect=noise=-45dB:d=0.2", "-f", "null", "-"],
        capture_output=True, text=True).stderr
    inicio = 0.0
    for linea in det.splitlines():
        if "silence_start: 0" in linea.replace("silence_start: -", "silence_start: 0"):
            continue
    starts, ends = [], []
    for linea in det.splitlines():
        if "silence_start" in linea:
            try: starts.append(float(linea.split("silence_start:")[1].split()[0]))
            except (ValueError, IndexError): pass
        if "silence_end" in linea:
            try: ends.append(float(linea.split("silence_end:")[1].split()[0]))
            except (ValueError, IndexError): pass
    if starts and starts[0] <= 0.05 and ends:
        inicio = ends[0]
    return max(0.0, inicio - 0.02)   # margen: no comerse el ataque


def medir_cuerpo(ruta, desde=0.0):
    """RMS de 1.5 s de CUERPO (tras el preroll) y pico global."""
    med = subprocess.run(
        ["ffmpeg", "-ss", f"{desde:.3f}", "-t", "1.5", "-i", ruta, "-af", "astats=metadata=1", "-f", "null", "-"],
        capture_output=True, text=True).stderr
    rms = None
    for l in med.splitlines():
        if "RMS level dB" in l:
            try: rms = float(l.split()[-1])
            except ValueError: pass
            break
    pk = subprocess.run(
        ["ffmpeg", "-i", ruta, "-af", "astats=metadata=1", "-f", "null", "-"],
        capture_output=True, text=True).stderr
    peak = None
    for l in pk.splitlines():
        if "Peak level dB" in l:
            try: peak = float(l.split()[-1])
            except ValueError: pass
            break
    return rms, peak


def convertir(origen, destino):
    inicio = detectar_inicio(origen)
    rms, peak = medir_cuerpo(origen, desde=inicio)
    if rms is None:
        return False
    ganancia = TARGET_RMS_DB - rms
    if peak is not None:
        ganancia = min(ganancia, -1.0 - peak)
    r = subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-ss", f"{inicio:.3f}", "-i", origen,
         "-af", f"volume={ganancia:.2f}dB,afade=t=out:st=6.5:d=0.5",
         "-t", "7", "-ac", "1", "-ar", "44100", destino],
        capture_output=True)
    return r.returncode == 0


def main():
    os.makedirs(RAW, exist_ok=True)
    os.makedirs(OUT, exist_ok=True)
    # A0=21 … C8=108, cada 3 semitonos
    midis = list(range(21, 109, 3))
    files_manifest = []
    hechos = 0
    for midi in midis:
        for dyn, vel_low, vel_high in VEL:
            nota = midi_to_note(midi)
            aiff = descargar(f"Piano.{dyn}.{nota}.aiff")
            if not aiff:
                continue
            salida = f"piano_{midi}_{dyn}.flac"
            if convertir(aiff, os.path.join(OUT, salida)):
                hechos += 1
                files_manifest.append({
                    "file": f"assets/multisamples/ready-lite/piano-uiowa/{salida}",
                    "midi": midi,
                    "midiLow": midi - 1,
                    "midiHigh": midi + 1,
                    "velLow": vel_low,
                    "velHigh": vel_high,
                })
    if hechos < 45:
        print(f"✗ solo {hechos} archivos — no reescribo el manifest")
        return 1
    manifest = {
        "name": "Piano acústico (U Iowa MIS — 3 capas pp/mf/ff, cada 3 st)",
        "rootMidi": 60,
        "velocityLayers": True,
        "license": "U Iowa MIS (dominio público)",
        "source": "scripts/build-piano-velocity-layers.py (raw/piano-uiowa, gitignored)",
        "files": files_manifest,
    }
    with open(MANIFEST, "w") as f:
        json.dump(manifest, f, indent=1)
    print(f"✓ piano: {len(midis)} posiciones × 3 capas → {hechos} archivos, manifest reescrito")
    return 0


if __name__ == "__main__":
    sys.exit(main())
