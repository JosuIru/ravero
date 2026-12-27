#!/usr/bin/env python3
"""
ÓRGANO DE TUBOS desde VSCO-2 CE (Keys/Organ) — 2026-08-23.

Fuente: github.com/sgossner/VSCO-2-CE, `Keys/Organ/{Loud,Quiet}` (CC0-1.0; órgano
grabado por Simon Dalzell / Ivy Audio, redistribución autorizada por Versilian).
Los zips crudos viven en assets/multisamples/raw/vsco-organ/{loud,quiet}/ (gitignored).

MAPA DE NOTAS — no hay nombre de nota en los archivos, solo un ÍNDICE de tecla:
  manual quiet  NT5_Man3Quiet_122..182     → midi 36 + (idx − 122)   (21 notas, cada 3 st)
  manual loud   Rode_Man3Open_01..61       → midi 36 + (idx − 1)     (21 notas, cada 3 st)
  pedal quiet   NT5_PedalQuiet_064..094    → midi 36 + (idx − 64)    (11 notas, cada 3 st)
  pedal loud    Rode_Pedal_01..31          → midi 36 + (idx − 1)     (11 notas, cada 3 st)
Verificado midiendo f0 por HPS: los dos juegos QUIET salen EXACTOS en las 32 muestras
(65,3 Hz para el índice base = C2 = midi 36; +3 st por cada +3 de índice). Los LOUD
desvían ±12 de forma DISPERSA (no constante): son registraciones de PLENO —varios rangos
8'/4'/16' sonando por tecla— y el estimador engancha el rango más fuerte, no un error de
mapeo. La estructura lo confirma: manual = 61 teclas (C2..C7) y pedal = 31 (C2..G4), que
son exactamente un teclado y una pedalera reales.

OJO ARTÍSTICO: `loud` NO es "lo mismo más fuerte", es OTRA REGISTRACIÓN (pleno con
mixturas, mucho más brillante). Un órgano real no responde a la velocity; usarla para
cambiar de registro es lo que hace cualquier librería para darle dinámica al instrumento
que no la tiene, pero el salto entre capas se OYE como cambio de registro. Si molesta:
window.PIPE_ORGAN_SINGLE_LAYER = true en el motor, o rehacer con solo la capa quiet.

Uso: python3 scripts/build/build-pipe-organ.py
"""
import json
import os
import re
import subprocess
import sys

ROOT = os.path.join(os.path.dirname(__file__), "..", "..")
RAW = os.path.join(ROOT, "assets", "multisamples", "raw", "vsco-organ")
READY = os.path.join(ROOT, "assets", "multisamples", "ready-lite")
MANIFEST_DIR = os.path.join(ROOT, "assets", "multisamples")
TARGET_RMS_DB = -17.5
# Las tomas duran 15-25 s (nota tenida + cola de sala). 8 s cubren cualquier nota que el
# secuenciador vaya a pedir y bajan el banco de ~135 MB a ~25 MB.
DURACION_S = 8.0
# EL PLENO ES UN REGISTRO, NO UN MATIZ: el cruce NO va a mitad de rango (64) sino arriba,
# así casi todo el discurso usa la registración suave —consistente, como suena un órgano,
# que no tiene dinámica de tecla— y el pleno entra solo en los picos, que es cuando un
# organista de verdad tira de registros. Con la histéresis de capa del motor (margen 18)
# no flapea en la frontera.
UMBRAL_PLENO = 100

LICENCIA = ("CC0 1.0 (VSCO-2 Community Edition; órgano grabado por Simon Dalzell / Ivy Audio, "
            "redistribución autorizada por Versilian Studios LLC)")

BANCOS = {
    "pipe-organ": {
        "label": "Órgano de tubos — manual (VSCO-2 / Ivy Audio, CC0)",
        "capas": [
            ("quiet", "quiet", r"NT5_Man3Quiet_(\d+)_rr1\.wav", 122, 1, UMBRAL_PLENO - 1),
            ("loud", "loud", r"Rode_Man3Open_(\d+)\.wav", 1, UMBRAL_PLENO, 127),
        ],
    },
    "pipe-organ-pedal": {
        "label": "Órgano de tubos — pedal (VSCO-2 / Ivy Audio, CC0)",
        "capas": [
            ("quiet", "quiet", r"NT5_PedalQuiet_(\d+)_rr1\.wav", 64, 1, UMBRAL_PLENO - 1),
            ("loud", "loud", r"Rode_Pedal_(\d+)\.wav", 1, UMBRAL_PLENO, 127),
        ],
    },
}


def rms_db(ruta):
    orden = ["ffmpeg", "-v", "info", "-i", ruta, "-t", str(DURACION_S),
             "-af", "astats=measure_overall=RMS_level:measure_perchannel=none", "-f", "null", "-"]
    salida = subprocess.run(orden, capture_output=True, text=True).stderr
    for linea in salida.splitlines():
        if "RMS level dB" in linea:
            try:
                return float(linea.split()[-1])
            except ValueError:
                return None
    return None


def build(nombre, cfg):
    out_dir = os.path.join(READY, nombre)
    os.makedirs(out_dir, exist_ok=True)
    for viejo in os.listdir(out_dir):
        os.remove(os.path.join(out_dir, viejo))
    files = []
    for capa, sub, patron, base, vel_low, vel_high in cfg["capas"]:
        src_dir = os.path.join(RAW, sub)
        if not os.path.isdir(src_dir):
            print(f"[{nombre}] falta {src_dir}"); return False
        for archivo in sorted(os.listdir(src_dir)):
            m = re.fullmatch(patron, archivo)
            if not m:
                continue
            midi = 36 + (int(m.group(1)) - base)
            destino_rel = f"{nombre}_{midi}_{capa}.flac"
            origen = os.path.join(src_dir, archivo)
            rms = rms_db(origen)
            if rms is None:
                print(f"  ⚠ sin RMS: {archivo}"); continue
            ganancia = TARGET_RMS_DB - rms
            orden = ["ffmpeg", "-v", "error", "-y", "-i", origen, "-t", str(DURACION_S),
                     "-ac", "1", "-ar", "44100",
                     "-af", f"volume={ganancia:.2f}dB,afade=t=out:st={DURACION_S - 0.5}:d=0.5",
                     "-c:a", "flac", os.path.join(out_dir, destino_rel)]
            if subprocess.run(orden, capture_output=True).returncode != 0:
                print(f"  ⚠ no exportado: {archivo}"); continue
            files.append({"file": f"assets/multisamples/ready-lite/{nombre}/{destino_rel}",
                          "midi": midi, "midiHigh": midi, "velLow": vel_low, "velHigh": vel_high})
    if not files:
        print(f"[{nombre}] sin archivos"); return False
    files.sort(key=lambda f: (f["midi"], f["velLow"]))
    midis = sorted({f["midi"] for f in files})
    manifest = {
        "name": cfg["label"],
        "rootMidi": midis[len(midis) // 2],
        "velocityLayers": True,
        "license": LICENCIA,
        "source": ("scripts/build/build-pipe-organ.py desde raw/vsco-organ (Keys/Organ de VSCO-2 CE). "
                   "Mapa lineal midi = 36 + (índice − base): las capas QUIET verificadas exactas por HPS "
                   "en las 32 muestras; las LOUD desvían ±12 de forma dispersa porque son PLENO "
                   "(varios rangos por tecla), no por error de mapeo. Recortado a 8 s con fundido."),
        "files": files,
    }
    with open(os.path.join(MANIFEST_DIR, f"{nombre}-manifest.json"), "w") as f:
        json.dump(manifest, f, indent=1, ensure_ascii=False)
        f.write("\n")
    print(f"[{nombre}] {len(midis)} notas ({midis[0]}-{midis[-1]}), {len(files)} archivos")
    return True


if __name__ == "__main__":
    objetivos = sys.argv[1:] or list(BANCOS)
    sys.exit(0 if all(build(n, BANCOS[n]) for n in objetivos) else 1)
