#!/usr/bin/env python3
"""
EXTRAE BANCOS DE INSTRUMENTO DESDE FluidR3 GM (licencia MIT).

Por qué existe: seis instrumentos que el motor modelaba con SÍNTESIS o con un proxy
de otra cultura tienen muestras reales con licencia apta para redistribuir. El caso
más sangrante era el indio, que tocaba con `saz` (laúd TURCO) y `oud` (ÁRABE) por no
haber sitar; la memoria del proyecto lo tenía anotado como "sin fuente CC0". Al
aceptar MIT —que permite redistribuir conservando el aviso— el hueco se cierra.

  sitar     → indian, asiandub   (hoy: saz turco / oud árabe)
  clavinet  → funk, funkrock     (el teclado que DEFINE el funk; hoy: rhodes)
  panflute  → nativeamerican     (hoy: flauta travesera occidental)
  banjo     → country            (country no tenía ni entrada en el mapa)
  celesta   → ambient, newage, cinematic
  musicbox  → ambient, ingravidez

LAS ALTURAS SALEN DE LOS GENERADORES, NO DEL NOMBRE NI DEL shdr. Los dos primeros
intentos fallaron y conviene dejarlo escrito: FluidR3 deja `byOriginalPitch` a 60 en
las 1419 muestras, y los nombres usan convenciones DISTINTAS dentro del mismo
archivo — `sitar_c3` tiene raíz 60, `Celesta F# 3` tiene 54 y `Music Box G#3` tiene
44. Ninguna regla de nombre las cubre. La verdad está en los generadores de zona
(ver sf2-preset-zones.py), que además dan el rango de teclas y la afinación fina.

DETALLES QUE HAY QUE RESPETAR O EL BANCO SUENA MAL:

1. BUCLE. El motor hace bucle de sostenido salvo que el banco declare
   `plucked: true` (ver trigger-one-shot). Un sitar o un banjo SIN esa marca se
   quedan zumbando como un órgano en cuanto la nota es larga. Solo la flauta de pan
   sostiene; el resto son pulsados/percutidos y decaen.

2. CENTS. El banjo viene desafinado hasta −32 cents según la zona (un tercio de
   semitono, audible en conjunto). El manifest no tiene campo de cents, así que la
   corrección se HORNEA remuestreando el audio.

3. TASAS MEZCLADAS. La flauta de pan trae muestras a 18000, 24000, 28000, 30000 y
   44100 Hz. Se normaliza todo a 44100.

4. ZONAS DUPLICADAS. Un preset referencia el mismo instrumento por varias bolsas, así
   que las zonas salen repetidas (el clavinet aparece 99 veces siendo 11). Se deduplica.

Uso:
  python3 scripts/audit/build-gm-instrument-banks.py [--escribir]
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
DESTINO = REPO / "assets" / "multisamples" / "ready-lite"
MANIFESTS = REPO / "assets" / "multisamples"
FLUID = Path("/usr/share/sounds/sf2/FluidR3_GM.sf2")
PICO_OBJETIVO_DBFS = -2.0

_ruta_zonas = Path(__file__).parent / "sf2-preset-zones.py"
_spec = importlib.util.spec_from_file_location("sf2zonas", _ruta_zonas)
assert _spec and _spec.loader, f"no se pudo cargar {_ruta_zonas}"
sf2zonas = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(sf2zonas)

INSTRUMENTOS = [
    {"banco": "sitar", "programa": 104, "plucked": True, "label": "Sitar (FluidR3, MIT)"},
    {"banco": "clavinet", "programa": 7, "plucked": True, "label": "Clavinet (FluidR3, MIT)"},
    {"banco": "panflute", "programa": 75, "plucked": False, "label": "Flauta de Pan (FluidR3, MIT)"},
    {"banco": "banjo", "programa": 105, "plucked": True, "label": "Banjo (FluidR3, MIT)"},
    {"banco": "celesta", "programa": 8, "plucked": True, "label": "Celesta (FluidR3, MIT)"},
    {"banco": "musicbox", "programa": 10, "plucked": True, "label": "Caja de Musica (FluidR3, MIT)"},
]


def leer_pcm(ruta):
    datos = ruta.read_bytes()
    i = datos.find(b"smpl")
    return datos[i + 8: i + 8 + struct.unpack("<I", datos[i + 4:i + 8])[0]]


def f0_medido(muestras, sample_rate, esperado_hz):
    """Comprobación de cordura: ¿la zona suena cerca de su raíz declarada? Se busca el
       parcial dominante en una banda ALREDEDOR de lo esperado, no en todo el espectro:
       buscar a ciegas es lo que llenó de falsos positivos los intentos anteriores."""
    pico = int(np.argmax(np.abs(muestras)))
    seg = muestras[pico:pico + int(0.5 * sample_rate)]
    if len(seg) < 1024:
        seg = muestras
    if len(seg) < 512:
        return None
    espectro = np.abs(np.fft.rfft(seg * np.hanning(len(seg))))
    frecuencias = np.fft.rfftfreq(len(seg), 1 / sample_rate)
    banda = (frecuencias > esperado_hz * 0.75) & (frecuencias < esperado_hz * 1.34)
    if not banda.any():
        return None
    return float(frecuencias[banda][int(np.argmax(espectro[banda]))])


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
    pcm = leer_pcm(FLUID)

    for spec in INSTRUMENTOS:
        _, zonas = sf2zonas.zonas_del_programa(FLUID, spec["programa"])
        vistas, entradas, avisos = set(), [], []
        for z in sorted(zonas, key=lambda z: (z["raizEfectiva"], z["nombre"])):
            if z["tipo"] == 2:                     # canal derecho de un par estéreo
                continue
            clave = (z["nombre"], z["raizEfectiva"], z["grave"], z["agudo"])
            if clave in vistas:
                continue
            vistas.add(clave)
            audio = np.frombuffer(pcm[z["ini"] * 2:z["fin"] * 2], dtype="<i2").astype(np.float32) / 32768.0
            if len(audio) < 512:
                continue
            raiz = z["raizEfectiva"]
            esperado = 440 * 2 ** ((raiz - 69) / 12)
            medido = f0_medido(audio, z["rate"], esperado)
            if medido:
                desvio = 1200 * math.log2(medido / esperado)
                if abs(desvio) > 60:
                    avisos.append(f"{z['nombre']}: raiz {raiz} pero suena {desvio:+.0f} cents")
            destino = DESTINO / f"{spec['banco']}-gm" / f"{spec['banco']}_{raiz}.flac"
            if args.escribir:
                escribir_flac(audio, z["rate"], z["centsTotal"], destino)
            entradas.append({"file": str(destino.relative_to(REPO)).replace("\\", "/"),
                             "midi": raiz, "midiHigh": max(raiz, z["agudo"]),
                             "velLow": 1, "velHigh": 127})
        entradas.sort(key=lambda e: e["midi"])
        notas = [e["midi"] for e in entradas]
        print(f"{spec['banco']:10} {len(entradas):3} zonas · midi {notas[0]}-{notas[-1]} "
              f"· plucked={spec['plucked']}" + (f"   ⚠ {len(avisos)}" if avisos else "   ✓ afinación OK"))
        for aviso in avisos[:4]:
            print(f"             {aviso}")
        if args.escribir:
            (MANIFESTS / f"{spec['banco']}-manifest.json").write_text(json.dumps({
                "name": spec["label"],
                "__licencia": "FluidR3 GM por Frank Wen, licencia MIT (ver LICENSE.txt del banco). "
                              "Alturas tomadas de los GENERADORES del soundfont, no de los nombres.",
                "rootMidi": notas[len(notas) // 2],
                "velocityLayers": False,
                "files": entradas,
            }, indent=2) + "\n")
    if args.escribir:
        print("\nmanifests escritos.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
