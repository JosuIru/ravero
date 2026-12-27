#!/usr/bin/env python3
"""
GENERADOR DE MANIFESTS PARA LAS ARTICULACIONES DEL BAJO RICKENBACKER.

Por qué existe: el banco `bass-electric-real` traía TRES articulaciones en disco
(Fingered and Picked, Muted, Slapped = 1.260 archivos) y el motor solo tenía
cableada la primera (105 muestras). El slap define el funk/disco y el muted define
el reggae/Motown: material ya descargado y procesado al que solo le faltaba el
manifest.

MÉTODO — se MIDE, nunca se lee el nombre. Los nombres de esta librería no son de
fiar: `Fingered1#G2_1.wav` y `Fingered1#G2_3.wav` llevan el mismo nombre de nota y
el manifest padre los declara en octavas distintas (midi 31 y 43). Derivar el midi
del nombre habría metido notas una octava fuera — justo el bug que la auditoría de
pitch existe para cazar. Se usa el mismo estimador de f0 que `sample-pitch.py`.

Pero la medida NO es fiable en todas las articulaciones, y eso decide la estrategia:
  · SLAP — notas largas (2,4-5 s de sostén). El estimador mide las 105 sin fallar
    una. Se usa la MEDIDA.
  · MUTED — notas apagadas de 0,18-0,6 s: casi puro ataque, sin sostén del que sacar
    un fundamental. Medidas caóticas (la misma nota B2 daba 50, 95, 63, 63 y 55 Hz
    según la capa). NO se mide: se hereda el mapeo (nombre, capa) → midi del SLAP,
    que es el mismo instrumento, el mismo esquema de nombres y sí se pudo medir.

Regla de fondo: medir donde la medida es fiable, heredar del hermano verificado
donde no, y jamás caer al nombre del archivo.

AVISO para quien venga detrás: el patrón "solo armónicos pares sobre el f0
declarado" NO prueba que un banco esté una octava mal. El banco de control
bass-electric-cc0, verificado e independiente, lo presenta igual. Comprobarlo
contra un banco conocido-bueno ANTES de reescribir nada.

Uso:
  python3 scripts/audit/build-bass-articulation-manifests.py            # informe
  python3 scripts/audit/build-bass-articulation-manifests.py --escribir # escribe
"""
import argparse
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from importlib import import_module

_pitch = import_module("sample-pitch")
decode_audio_mono = _pitch.decode_audio_mono
estimate_fundamental_hz = _pitch.estimate_fundamental_hz

REPO = Path(__file__).resolve().parents[2]
BANCO_DIR = REPO / "assets" / "multisamples" / "ready-lite" / "bass-electric-real"
MANIFESTS_DIR = REPO / "assets" / "multisamples"

# Las cinco capas de velocidad del Rickenbacker, idénticas al manifest padre.
RANGOS_DE_VELOCIDAD = {
    1: (1, 25), 2: (26, 51), 3: (52, 77), 4: (78, 102), 5: (103, 127),
}

# Una articulación = una carpeta, un prefijo de archivo y un banco de destino.
# Se toma UNA variante (Slap1 / Fingered1) y no las dos: el tope de carga de los
# bancos multicapa es 72 archivos, así que meter la segunda variante como
# round-robin no añadiría timbre — solo diluiría la cobertura de notas al repartir
# ese tope entre el doble de entradas.
ARTICULACIONES = [
    {
        "banco": "bass-electric-slap",
        "nombre": "Electric Bass (Rickenbacker) — Slap",
        "carpeta": BANCO_DIR / "Slapped" / "Samples",
        "prefijo": "Slap1#Long-",
        "medir": True,     # sostén largo: el estimador acierta las 105
    },
    {
        "banco": "bass-electric-muted",
        "nombre": "Electric Bass (Rickenbacker) — Muted",
        "carpeta": BANCO_DIR / "Muted" / "Samples",
        "prefijo": "Fingered1#Muted-",
        "medir": False,    # notas de 0,2 s: se hereda el mapeo medido del slap
    },
]


def midi_desde_hz(hz):
    import math
    return int(round(69 + 12 * math.log2(hz / 440.0)))


def mapa_del_padre():
    """(nombreDeNota, capa) → midi, tomado del manifest ya verificado por medición."""
    padre = json.loads((MANIFESTS_DIR / "bass-electric-manifest.json").read_text())
    mapa = {}
    for entrada in padre.get("files", []):
        base = Path(entrada["file"]).name
        coincidencia = re.match(r"^.*#([A-G]\d)_(\d)\.wav$", base)
        if coincidencia:
            mapa[(coincidencia.group(1), int(coincidencia.group(2)))] = entrada["midi"]
    return mapa


def construir(articulacion, respaldo):
    """Devuelve (entradas, medidos, heredados, discrepancias, mapa_propio)."""
    entradas, medidos, heredados, discrepancias = [], 0, 0, []
    mapa_propio = {}
    archivos = sorted(articulacion["carpeta"].glob(articulacion["prefijo"] + "*.wav"))
    for ruta in archivos:
        coincidencia = re.match(r"^.*?([A-G]\d)_(\d)\.wav$", ruta.name)
        if not coincidencia:
            continue
        nota, capa = coincidencia.group(1), int(coincidencia.group(2))
        midi_heredado = respaldo.get((nota, capa))
        midi = None
        if articulacion["medir"]:
            hz = estimate_fundamental_hz(decode_audio_mono(ruta))
            if hz and 20 <= hz <= 1000:
                midi = midi_desde_hz(hz)
                medidos += 1
                if midi_heredado is not None and midi != midi_heredado:
                    discrepancias.append((ruta.name, midi, midi_heredado, hz))
        if midi is None:
            if midi_heredado is None:
                continue
            midi = midi_heredado
            heredados += 1
        mapa_propio[(nota, capa)] = midi
        vel_baja, vel_alta = RANGOS_DE_VELOCIDAD[capa]
        entradas.append({
            "file": str(ruta.relative_to(REPO)).replace("\\", "/"),
            "midi": midi, "midiHigh": midi,
            "velLow": vel_baja, "velHigh": vel_alta,
        })
    entradas.sort(key=lambda e: (e["midi"], e["velLow"]))
    return entradas, medidos, heredados, discrepancias, mapa_propio


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--escribir", action="store_true", help="escribe los manifests")
    args = parser.parse_args()

    respaldo = mapa_del_padre()
    print(f"mapa (nota,capa)→midi del manifest padre: {len(respaldo)} entradas\n")
    # El SLAP se mide primero y su mapa alimenta al MUTED (mismo instrumento, mismos
    # nombres, pero notas demasiado cortas para medirlas).
    for articulacion in ARTICULACIONES:
        entradas, medidos, heredados, discrepancias, mapa_propio = construir(articulacion, respaldo)
        if articulacion["medir"]:
            respaldo = {**respaldo, **mapa_propio}
        notas = sorted({e["midi"] for e in entradas})
        print(f"{articulacion['banco']}: {len(entradas)} muestras · "
              f"{medidos} medidas · {heredados} heredadas")
        print(f"  rango midi {notas[0]}-{notas[-1]} ({len(notas)} notas distintas)")
        if discrepancias:
            print(f"  la medida corrige al padre en {len(discrepancias)} muestras:")
            for nombre, medido, padre_midi, hz in discrepancias[:6]:
                print(f"    {nombre}: medido {medido} ({hz:.1f}Hz) vs padre {padre_midi}")
        if args.escribir:
            destino = MANIFESTS_DIR / f"{articulacion['banco']}-manifest.json"
            destino.write_text(json.dumps({
                "name": articulacion["nombre"],
                "rootMidi": 36,
                "velocityLayers": True,
                "files": entradas,
            }, indent=2) + "\n")
            print(f"  escrito → {destino.relative_to(REPO)}")
        print()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
