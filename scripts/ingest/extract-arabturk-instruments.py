#!/usr/bin/env python3
"""
EXTRAE oud y ney de ArabTurk.sf2 (DOMINIO PUBLICO, musical-artifacts.com/artifacts/258)
como PCM CRUDO a su altura raiz — sin fluidsynth y sin resampleo horneado.

Por que sustituye a render-arabic-instruments.py (que queda para cuando haya
fluidsynth y se quiera regenerar por render): aquel renderizaba una nota cada
4 SEMITONOS en rangos elegidos por nosotros, y eso horneo dos males medidos
el 2026-08-07 (oido: "la flauta estira notas" en asiandub):

  1. El ney del SF2 solo tiene 4 muestras reales (raices 71/77/83/93). El
     render pedia notas desde 52 → el sample B2 estirado hasta −19 st: soplo
     a camara lenta. Aqui se extraen SOLO las 4 muestras reales; las notas por
     debajo las pliega el motor una octava (tabla de registro por banco).
  2. El oud del SF2 tiene 23 muestras casi POR TONOS (raices 38-74) y el paso
     de 4 tiraba esa densidad → el motor estiraba ±2 st donde el SF2 tiene ±1.

Mismo metodo que build-gm-instrument-banks.py (FluidR3): la verdad esta en los
generadores de zona (sf2-preset-zones), el PCM sale del chunk smpl, y cada
muestra se verifica contra su raiz declarada (f0 en banda esperada).

Uso:  python3 scripts/ingest/extract-arabturk-instruments.py --escribir
"""
import argparse
import importlib.util
import json
import math
import struct
import subprocess
from pathlib import Path

import numpy as np

REPO = Path(__file__).resolve().parents[2]
SF2 = REPO / "data-raw" / "soundfonts" / "ArabTurk.sf2"
DESTINO = REPO / "assets" / "multisamples" / "ready-lite"
MANIFESTS = REPO / "assets" / "multisamples"
PICO_OBJETIVO_DBFS = -2.0

_ruta_zonas = Path(__file__).resolve().parents[1] / "audit" / "sf2-preset-zones.py"
_spec = importlib.util.spec_from_file_location("sf2zonas", _ruta_zonas)
assert _spec and _spec.loader, f"no se pudo cargar {_ruta_zonas}"
sf2zonas = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(sf2zonas)

INSTRUMENTOS = [
    {"banco": "oud", "programa": 25, "bancoSf2": 20, "label": "Oud (ArabTurk.sf2, dominio publico)"},
    {"banco": "ney", "programa": 73, "bancoSf2": 20, "label": "Ney (ArabTurk.sf2, dominio publico)"},
]


def leer_pcm(ruta):
    datos = ruta.read_bytes()
    i = datos.find(b"smpl")
    return datos[i + 8: i + 8 + struct.unpack("<I", datos[i + 4:i + 8])[0]]


def f0_medido(muestras, sample_rate, esperado_hz):
    # AUTOCORRELACION saltando el ataque, no pico espectral: el pico FFT en banda
    # (ancha O fina) "midio" −32..−64 cents en muestras de oud que estaban a +5..+15
    # y la autocorreccion DESAFINO lo que estaba bien (+40..+57 medido despues).
    # Triaje 2026-08-07, la leccion de sonda-pitch: la acusacion es una hipotesis,
    # y la escalera por autocorrelacion fue el arbitro que desempato.
    pico = int(np.argmax(np.abs(muestras)))
    seg = muestras[pico + 2000: pico + 2000 + sample_rate]
    if len(seg) < 4096:
        seg = muestras[:sample_rate]
    if len(seg) < 2048:
        return None
    seg = seg - seg.mean()
    ac = np.correlate(seg, seg, "full")[len(seg) - 1:]
    lag_min = int(sample_rate / (esperado_hz * 1.35))
    lag_max = int(sample_rate / (esperado_hz * 0.75))
    if lag_min < 1 or lag_max >= len(ac):
        return None
    lag = lag_min + int(np.argmax(ac[lag_min:lag_max]))
    if 1 <= lag < len(ac) - 1:
        a, b, c = ac[lag - 1], ac[lag], ac[lag + 1]
        denom = a - 2 * b + c
        lag = lag + (0.5 * (a - c) / denom if denom != 0 else 0)
    return sample_rate / lag


def escribir_flac(muestras, sample_rate, cents, destino):
    pico = float(np.abs(muestras).max()) or 1.0
    pcm = np.clip(muestras * ((10 ** (PICO_OBJETIVO_DBFS / 20)) / pico), -1.0, 1.0)
    destino.parent.mkdir(parents=True, exist_ok=True)
    orden = ["ffmpeg", "-v", "quiet", "-y", "-f", "s16le", "-ar", str(sample_rate), "-ac", "1", "-i", "-"]
    if abs(cents) >= 2:
        orden += ["-af", f"asetrate={sample_rate}*{2 ** (cents / 1200):.9f},aresample=44100"]
    else:
        orden += ["-ar", "44100"]
    subprocess.run(orden + [str(destino)], input=(pcm * 32767).astype("<i2").tobytes(), check=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--escribir", action="store_true")
    args = parser.parse_args()
    pcm = leer_pcm(SF2)

    for spec in INSTRUMENTOS:
        _, zonas = sf2zonas.zonas_del_programa(SF2, spec["programa"], banco=spec["bancoSf2"])
        # Dedupe por MUESTRA fisica (nombre+raiz): la misma muestra puede aparecer en
        # varias zonas de teclado (el ney mapea B2 tambien a 21-64, el estiron que NO
        # queremos heredar). Nos quedamos con el mayor `agudo` como midiHigh.
        por_muestra = {}
        for z in sorted(zonas, key=lambda z: (z["raizEfectiva"], z["nombre"])):
            if z["tipo"] == 2:                     # canal derecho de un par estereo
                continue
            clave = (z["nombre"], z["raizEfectiva"])
            previa = por_muestra.get(clave)
            if previa is None:
                por_muestra[clave] = dict(z)
            else:
                previa["agudo"] = max(previa["agudo"], z["agudo"])
        # DOS PASADAS. 1ª: medir todos los desvios; la MEDIANA del banco es su afinacion
        # natural (un instrumento real vive a ±20 cents y eso NO se toca — corregir contra
        # el 0 absoluto desafina el banco respecto de si mismo). 2ª: escribir, corrigiendo
        # SOLO los outliers a ≥50 cents de la mediana (caso real: zona B4 del oud a +93
        # cuando el banco vive en ~+15).
        zonas_medidas = []
        for z in sorted(por_muestra.values(), key=lambda z: z["raizEfectiva"]):
            audio = np.frombuffer(pcm[z["ini"] * 2:z["fin"] * 2], dtype="<i2").astype(np.float32) / 32768.0
            if len(audio) < 512:
                continue
            raiz = z["raizEfectiva"]
            esperado = 440 * 2 ** ((raiz - 69) / 12)
            medido = f0_medido(audio, z["rate"], esperado)
            desvio = 1200 * math.log2(medido / esperado) if medido else None
            zonas_medidas.append((z, audio, raiz, desvio))
        desvios = sorted(d for _, _, _, d in zonas_medidas if d is not None)
        mediana = desvios[len(desvios) // 2] if desvios else 0.0
        entradas, avisos = [], []
        for z, audio, raiz, desvio in zonas_medidas:
            correccion = 0.0
            if desvio is not None and abs(desvio - mediana) >= 50:
                correccion = -(desvio - mediana)
                avisos.append(f"{z['nombre']}: raiz {raiz} a {desvio:+.0f} cents con el banco en "
                              f"{mediana:+.0f} → corregido {correccion:+.0f}")
            destino = DESTINO / spec["banco"] / f"{spec['banco']}_{raiz}.flac"
            if args.escribir:
                escribir_flac(audio, z["rate"], z["centsTotal"] + correccion, destino)
            entradas.append({"file": str(destino.relative_to(REPO)).replace("\\", "/"),
                             "midi": raiz, "midiHigh": max(raiz, min(108, z["agudo"])),
                             "velLow": 1, "velHigh": 127})
        entradas.sort(key=lambda e: e["midi"])
        notas = [e["midi"] for e in entradas]
        print(f"{spec['banco']:6} {len(entradas):3} muestras reales · midi {notas[0]}-{notas[-1]}"
              + (f"   ⚠ {len(avisos)}" if avisos else "   ✓ afinacion OK"))
        for aviso in avisos[:4]:
            print(f"        {aviso}")
        if args.escribir:
            (MANIFESTS / f"{spec['banco']}-manifest.json").write_text(json.dumps({
                "name": spec["label"],
                "__licencia": "ArabTurk.sf2, dominio publico (musical-artifacts.com/artifacts/258). "
                              "PCM crudo a la raiz de cada zona; alturas de los generadores, no de los nombres.",
                "rootMidi": notas[len(notas) // 2],
                "velocityLayers": False,
                "files": entradas,
            }, indent=2) + "\n")
    if args.escribir:
        print("\nmanifests escritos.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
