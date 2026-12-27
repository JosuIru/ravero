#!/usr/bin/env python3
"""
SLAP CON PULGAR Y POP (2026-09-07). El banco `bass-electric-slap` tenía 5 zonas de
FluidR3 "Slap Bass" (el golpe de pulgar) y una sola capa: todo sonaba a thumb, también
los acentos, que en el slap real son el POP (tirón del índice, más agudo y chasqueante).
FluidR3 trae ese segundo gesto como preset "Pop Bass" con las mismas 9 zonas. Aquí se
juntan como CAPAS DE VELOCIDAD: pulgar hasta vel 99, pop de 100 en adelante — el
generador escribe "the One" y las anticipaciones fuertes por encima de 100 y los ghost
por debajo, así que el reparto sale del propio fraseo.

Alturas: las del preset (overrideRootKey del SF2, coinciden con la medida por espectro
salvo el A1 del pop, que el preset da como 34). Suelo midi 36 como el resto de bancos de
bajo (por debajo es sub inaudible en portátil; ver build-free-bass-articulations.py).

Uso: python3 scripts/audit/build-slap-pop-layers.py --escribir
"""
import argparse, json, struct, subprocess
from pathlib import Path
import numpy as np

REPO = Path(__file__).resolve().parents[2]
SF2 = Path("/usr/share/sounds/sf2/FluidR3_GM.sf2")
DESTINO = REPO / "assets/multisamples/ready-lite/bass-slap-fluid"
MANIFEST = REPO / "assets/multisamples/bass-slap-manifest.json"
SUELO_MIDI = 28   # 2026-09-07: el slap NECESITA la cuerda Mi grave — el pulgar va a la octava baja y el pop arriba; con suelo 36 el banco era una sola octava y el par pulgar/pop era imposible salvo en Mi
PICO_DBFS = -2.0
THUMB = {"Slap Bass E0": 28, "Slap Bass E2": 30, "Slap Bass E4": 32, "Slap Bass A1": 35, "Slap Bass A3": 36, "Slap Bass D1": 39, "Slap Bass D3": 41, "Slap Bass G0": 43, "Slap Bass G5": 48}
POP = {"Pop E0": 28, "Pop E2": 30, "Pop E4": 32, "Pop A1": 34, "Pop A3": 36, "Pop D1": 39, "Pop D3": 41, "Pop G0": 43, "Pop G5": 48}

def leer_shdr(datos):
    j = datos.find(b"shdr"); tam = struct.unpack("<I", datos[j + 4:j + 8])[0]
    i = datos.find(b"smpl"); pcm = datos[i + 8:i + 8 + struct.unpack("<I", datos[i + 4:i + 8])[0]]
    for k in range(tam // 46):
        r = datos[j + 8 + k * 46:j + 8 + (k + 1) * 46]
        nombre = r[:20].split(b"\0")[0].decode("latin-1")
        inicio, fin, _, _, rate, _, _, _, _ = struct.unpack("<IIIIIBbHH", r[20:46])
        yield nombre, rate, np.frombuffer(pcm[inicio * 2:fin * 2], dtype="<i2").astype(np.float32) / 32768.0

def escribir_flac(muestras, rate, destino):
    pico = float(np.max(np.abs(muestras))) or 1.0
    muestras = muestras * (10 ** (PICO_DBFS / 20) / pico)
    destino.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(["ffmpeg", "-v", "quiet", "-y", "-f", "s16le", "-ar", str(rate), "-ac", "1", "-i", "-", str(destino)],
                   input=(np.clip(muestras, -1, 1) * 32767).astype("<i2").tobytes(), check=True)

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--escribir", action="store_true"); args = ap.parse_args()
    datos = SF2.read_bytes(); entradas = []
    for nombre, rate, muestras in leer_shdr(datos):
        capa = "thumb" if nombre in THUMB else ("pop" if nombre in POP else None)
        if not capa: continue
        midi = (THUMB if capa == "thumb" else POP)[nombre]
        if midi < SUELO_MIDI: continue
        archivo = DESTINO / (f"slap_{midi}.flac" if capa == "thumb" else f"pop_{midi}.flac")
        if args.escribir: escribir_flac(muestras, rate, archivo)
        entradas.append({"file": str(archivo.relative_to(REPO)), "midi": midi, "midiHigh": midi,
                         "velLow": 1 if capa == "thumb" else 100, "velHigh": 99 if capa == "thumb" else 127})
        print(f"{capa:5} midi {midi} {len(muestras)/rate:.2f}s {archivo.name}")
    entradas.sort(key=lambda e: (e["midi"], e["velLow"]))
    if args.escribir:
        MANIFEST.write_text(json.dumps({
            "name": "Bajo Electrico Slap: pulgar + pop (FluidR3 GM, MIT)",
            "__licencia": "FluidR3 GM por Frank Wen, licencia MIT. Redistribucion permitida conservando el aviso de copyright (ver LICENSE.txt del banco).",
            "license": "MIT", "source": "FluidR3 GM (Frank Wen) — presets 36 Slap Bass y 37 Pop Bass",
            "rootMidi": 36, "velocityLayers": True, "files": entradas}, indent=1, ensure_ascii=False) + "\n")
        print("manifest escrito:", MANIFEST.relative_to(REPO), len(entradas), "muestras")

if __name__ == "__main__":
    main()
