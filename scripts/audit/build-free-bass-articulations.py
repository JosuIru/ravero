#!/usr/bin/env python3
"""
CONSTRUYE LOS BANCOS LIBRES DE SLAP Y MUTED PARA EL BAJO ELÉCTRICO.

Por qué existe: el motor solo tenía bajo eléctrico en articulación SOSTENIDA
(Growlybass, CC0). Faltaban el SLAP (define el funk/disco) y el MUTED (define el
reggae/Motown). El banco Rickenbacker que hay en disco los trae, pero es
CC BY-NC-SA modificada y prohíbe incluirlo en "a sampling library or in a related
product" — por eso el motor migró a Growlybass y por eso NO se usa aquí.

FUENTES, ambas con licencia apta para redistribución:

  SLAP  — FluidR3 GM (Frank Wen), licencia MIT: "to deal in the Software without
          restriction, including … distribute, sublicense, and/or sell copies",
          con solo conservar el aviso de copyright. 9 muestras, 22050 Hz.
          Los nombres son CUERDA+TRASTE ("E0"=Mi al aire, "G5"=Sol traste 5), no
          alturas. Las alturas están medidas y además CONFIRMADAS de forma
          independiente por los rootKey de MuseScore General (también MIT), que
          coinciden exactamente con la medición: 28,30,32,35,36,39,41,43,48.

  MUTED — Karoryfer Pastabass (Squier Bass VI), CC0 1.0, y su readme autoriza
          explícitamente "conversion into other sampler formats and redistribution
          as part of larger sample libraries". Articulación `tagliatelle`
          (flatwound, púa, apagada). 17 notas × 3 capas de velocidad.

OJO — LA OCTAVA DEL MUTED. Los archivos suenan UNA OCTAVA POR DEBAJO de su nombre,
y el propio SFZ de la librería está mal: declara pitch_keycenter=40 para `e2`, pero
`e2` suena a 41,2 Hz (midi 28). Medido tres veces y sin ambigüedad — el espectro da
la serie armónica completa 41/83/124/166/206/248/291, todos múltiplos de 41,3:

    e2 → 41,0(29%) 83,0(96%) 124,0(100%) 166,0(31%) …  → midi 28, no 40
    g3 → 98,0(100%) 196,0(72%) 294,0(28%) …            → midi 43, no 55
    e4 → 164,0(100%) 329,0(36%) 495 661 828            → midi 52, no 64

Es el mismo bug de octava que tuvo el banco de órgano. Aquí se corrige al importar
(midi = nombre − 12), que es justo lo que `sample-pitch.py` existe para cazar.

MÉTODO DE OCTAVA (por si hay que repetirlo): NO vale comparar la energía del peine
de f contra la de f/2 — los armónicos de f son armónicos PARES de f/2, así que la
mitad siempre gana y el test miente. Hay que mirar los múltiplos IMPARES de f/2
(f/2, 3f/2, 5f/2), que solo tienen energía si f/2 es el fundamental de verdad.
Validado contra el Growlybass, cuyo mapeo ya estaba verificado: da 0,00.

NIVEL: pico normalizado a −2,0 dBFS por muestra, igual que el Growlybass. Las capas
de velocidad se diferencian en TIMBRE, no en nivel — la dinámica la pone el motor
(ver el desacople velocity→capa vs velocity→ganancia).

Uso:
  python3 scripts/audit/build-free-bass-articulations.py --origen-muted <dir> [--escribir]
"""
import argparse
import json
import re
import subprocess
from pathlib import Path

import numpy as np

REPO = Path(__file__).resolve().parents[2]
DESTINO_MUESTRAS = REPO / "assets" / "multisamples" / "ready-lite"
MANIFESTS = REPO / "assets" / "multisamples"
SOUNDFONT_FLUID = Path("/usr/share/sounds/sf2/FluidR3_GM.sf2")
PICO_OBJETIVO_DBFS = -2.0

# SUELO DEL BANCO — misma decisión (y mismo valor) que el Growlybass en uso, que está
# recortado a zonas >=36 a propósito: por debajo de ahí las notas caen en territorio SUB
# inaudible en altavoces normales, y el clamp del trigger las sube al suelo del banco,
# que es donde "vive el bajo que suena a bajo". Verificado que aplica también aquí
# midiendo la energía por debajo de 100 Hz (referencia: Growlybass midi36 = 29,3%):
#     slap_28  69,8%   slap_30  60,1%   ← puro sub, se pierden en un portátil
#     slap_36  31,6%                    ← clava el perfil de la referencia
SUELO_MIDI = 36

# Alturas del slap de FluidR3: medidas por espectro y confirmadas por los rootKey de
# MuseScore General (MIT). Los nombres son cuerda+traste, así que NO se derivan.
SLAP_MIDI_POR_NOMBRE = {
    "Slap Bass E0": 28, "Slap Bass E2": 30, "Slap Bass E4": 32,
    "Slap Bass A1": 35, "Slap Bass A3": 36,
    "Slap Bass D1": 39, "Slap Bass D3": 41,
    "Slap Bass G0": 43, "Slap Bass G5": 48,
}
# MuseScore General publica además una corrección fina por muestra (+2, −4, −4, 0, 0,
# +2, +4, +1, −2 cents). NO se escribe en el manifest: el cargador solo lee file/midi/
# midiHigh/velLow/velHigh/gainMul, así que un campo de cents se ignoraría en silencio y
# daría falsa sensación de precisión. Con ±4 cents de desvío máximo (inaudible, muy por
# debajo del umbral de ~10) no compensa añadir soporte.

SEMITONO_DE_NOTA = {"c": 0, "db": 1, "d": 2, "eb": 3, "e": 4, "f": 5,
                    "gb": 6, "g": 7, "ab": 8, "a": 9, "bb": 10, "b": 11}
# Tres capas de velocidad repartidas sobre el rango MIDI completo.
RANGO_DE_CAPA = {1: (1, 42), 2: (43, 85), 3: (86, 127)}


def decodificar(ruta):
    proceso = subprocess.run(
        ["ffmpeg", "-v", "quiet", "-i", str(ruta), "-f", "s16le", "-ac", "1", "-ar", "44100", "-"],
        capture_output=True, check=False)
    return np.frombuffer(proceso.stdout, dtype="<i2").astype(np.float32) / 32768.0


def escribir_flac_normalizado(muestras, sample_rate, destino):
    pico = float(np.abs(muestras).max()) or 1.0
    factor = (10 ** (PICO_OBJETIVO_DBFS / 20)) / pico
    pcm = np.clip(muestras * factor, -1.0, 1.0)
    destino.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        ["ffmpeg", "-v", "quiet", "-y", "-f", "s16le", "-ar", str(sample_rate), "-ac", "1",
         "-i", "-", str(destino)],
        input=(pcm * 32767).astype("<i2").tobytes(), check=True)


def construir_slap(escribir):
    import struct
    datos = SOUNDFONT_FLUID.read_bytes()
    i = datos.find(b"smpl")
    pcm_total = datos[i + 8: i + 8 + struct.unpack("<I", datos[i + 4:i + 8])[0]]
    j = datos.find(b"shdr")
    tam = struct.unpack("<I", datos[j + 4:j + 8])[0]
    entradas = []
    for k in range(tam // 46):
        registro = datos[j + 8 + k * 46: j + 8 + (k + 1) * 46]
        nombre = registro[:20].split(b"\0")[0].decode("latin-1")
        if nombre not in SLAP_MIDI_POR_NOMBRE:
            continue
        inicio, fin, _, _, rate, _, _, _, _ = struct.unpack("<IIIIIBbHH", registro[20:46])
        muestras = np.frombuffer(pcm_total[inicio * 2:fin * 2], dtype="<i2").astype(np.float32) / 32768.0
        midi = SLAP_MIDI_POR_NOMBRE[nombre]
        if midi < SUELO_MIDI:
            continue
        archivo = DESTINO_MUESTRAS / "bass-slap-fluid" / f"slap_{midi}.flac"
        if escribir:
            escribir_flac_normalizado(muestras, rate, archivo)
        entradas.append({
            "file": str(archivo.relative_to(REPO)).replace("\\", "/"),
            "midi": midi, "midiHigh": midi,
            "velLow": 1, "velHigh": 127,
        })
    entradas.sort(key=lambda e: e["midi"])
    return entradas


def construir_muted(origen, escribir):
    entradas = []
    for ruta in sorted(origen.glob("*_rr1.wav")):
        coincidencia = re.match(r"^([a-g]b?)(\d)_vl(\d)_rr\d\.wav$", ruta.name)
        if not coincidencia:
            continue
        nota, octava, capa = coincidencia.group(1), int(coincidencia.group(2)), int(coincidencia.group(3))
        if capa not in RANGO_DE_CAPA:
            continue
        # −12: los archivos suenan una octava bajo su nombre (medido, ver cabecera).
        midi = (octava + 1) * 12 + SEMITONO_DE_NOTA[nota] - 12
        if midi < SUELO_MIDI:
            continue
        destino = DESTINO_MUESTRAS / "bass-electric-muted" / f"muted_{midi}_vl{capa}.flac"
        if escribir:
            escribir_flac_normalizado(decodificar(ruta), 44100, destino)
        vel_baja, vel_alta = RANGO_DE_CAPA[capa]
        entradas.append({
            "file": str(destino.relative_to(REPO)).replace("\\", "/"),
            "midi": midi, "midiHigh": midi,
            "velLow": vel_baja, "velHigh": vel_alta,
        })
    entradas.sort(key=lambda e: (e["midi"], e["velLow"]))
    return entradas


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--origen-muted", required=True, help="carpeta samples/tagliatelle de pastabass")
    parser.add_argument("--escribir", action="store_true")
    args = parser.parse_args()

    slap = construir_slap(args.escribir)
    notas_slap = sorted({e["midi"] for e in slap})
    print(f"bass-slap-fluid  : {len(slap)} muestras · midi {notas_slap[0]}-{notas_slap[-1]} "
          f"({len(notas_slap)} notas) · FluidR3 GM (MIT)")

    muted = construir_muted(Path(args.origen_muted), args.escribir)
    notas_muted = sorted({e["midi"] for e in muted})
    print(f"bass-electric-muted: {len(muted)} muestras · midi {notas_muted[0]}-{notas_muted[-1]} "
          f"({len(notas_muted)} notas × 3 capas) · Karoryfer Pastabass (CC0)")

    if args.escribir:
        (MANIFESTS / "bass-slap-manifest.json").write_text(json.dumps({
            "name": "Bajo Electrico Slap (FluidR3 GM, MIT)",
            "__licencia": "FluidR3 GM por Frank Wen, licencia MIT. Redistribucion permitida "
                          "conservando el aviso de copyright (ver LICENSE.txt del banco).",
            "rootMidi": 36, "velocityLayers": False, "files": slap,
        }, indent=2) + "\n")
        (MANIFESTS / "bass-electric-muted-manifest.json").write_text(json.dumps({
            "name": "Bajo Electrico Muted (Pastabass, CC0)",
            "__licencia": "Karoryfer Pastabass, CC0 1.0. El readme autoriza expresamente "
                          "conversion de formato y redistribucion dentro de librerias mayores.",
            "rootMidi": 36, "velocityLayers": True, "files": muted,
        }, indent=2) + "\n")
        print("\nmanifests escritos.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
