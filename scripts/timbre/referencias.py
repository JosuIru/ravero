#!/usr/bin/env python3
"""BANCO DE TIMBRE · perfiles de referencia de instrumentos reales (2026-11-11).

Construye `assets/training/timbre-referencias.json`: por instrumento y por JURADO, el reparto medio de energía por
bandas (el mismo cálculo que `analizar.py` aplica a Ravero) y cuánto se mueve el brillo. Solo estadísticas: ni un
segundo de audio se versiona.

Dos jurados, porque uno solo engaña (11-10: el jurado de solos en sala pedía quitar la pantalla de la guitarra y el
de producción no veía nada):
  · medley      Medley-solos-DB (CC BY 4.0): solos grabados con micro en sala. OJO: publicado a 22 kHz y remuestreado,
                no tiene nada por encima de ~11 kHz → las bandas acaban en 10 kHz.
  · produccion  el instrumento separado con demucs de las referencias de producción (privadas, `referencias/`),
                recortado por scripts/ia/*.sh a ~/.local/share/mesa-ia/datos/reales/<carpeta>.

Uso: ~/.local/share/mesa-ia/.venv/bin/python scripts/timbre/referencias.py [--clips 400]
"""
import argparse
import csv
import json
import random
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

sys.path.insert(0, str(Path(__file__).resolve().parent))
from medidas import perfil_de_bandas, movimiento_del_brillo, salto_del_brillo, vida_de_la_fundamental, BANDAS  # noqa: E402

CLIPS_CON_FUNDAMENTAL = 60   # pyin es lento: con 60 clips la mediana ya es estable
# Solo los que cantan UNA línea en 180-1600 Hz: en el piano (acordes) y la guitarra saturada pyin no sigue nada.
CON_FUNDAMENTAL = {"violin", "flauta", "clarinete", "saxo-tenor", "trompeta", "cuerdas"}

RAIZ = Path(__file__).resolve().parents[2]
DATOS = Path.home() / ".local/share/mesa-ia/datos"
MEDLEY = {"clarinete": 0, "guitarra-distorsionada": 1, "flauta": 3, "piano": 4, "saxo-tenor": 5, "trompeta": 6, "violin": 7}
PRODUCCION = {"guitarra-distorsionada": "reales/guitarras-produccion", "cuerdas": "reales/cuerdas-produccion"}


def perfil_de_clips(rutas, maximo, con_fundamental=False):
    rutas = list(rutas)
    random.Random(7).shuffle(rutas)
    acumulado, movimientos, usados, saltos, vidas = None, [], 0, [], []
    for ruta in rutas[:maximo]:
        audio, sr = sf.read(ruta, always_2d=True)
        mono = audio.mean(axis=1)
        espectro = perfil_de_bandas(mono, sr, devolver_espectro=True)
        if espectro is None:
            continue
        acumulado = espectro if acumulado is None else acumulado + espectro
        movimiento = movimiento_del_brillo(mono, sr)
        if movimiento:
            movimientos.append(movimiento)
        salto = salto_del_brillo(mono, sr)
        if salto is not None:
            saltos.append(salto)
        if con_fundamental and len(vidas) < CLIPS_CON_FUNDAMENTAL:
            vida = vida_de_la_fundamental(mono, sr)
            if vida:
                vidas.append(vida)
        usados += 1
    if acumulado is None:
        return None
    bandas = perfil_de_bandas(None, None, espectro_acumulado=acumulado)
    media = {clave: round(float(np.mean([m[clave] for m in movimientos])), 2) for clave in movimientos[0]} if movimientos else {}
    if saltos:
        media["salto_del_brillo"] = round(float(np.median(saltos)), 3)
    for clave in (vidas[0] if vidas else {}):
        media[clave] = round(float(np.median([v[clave] for v in vidas])), 2)
    return {"bandas": [round(float(x), 2) for x in bandas], "movimiento": media, "clips": usados}


def main():
    analizador = argparse.ArgumentParser()
    analizador.add_argument("--clips", type=int, default=400)
    argumentos = analizador.parse_args()
    salida = {"_meta": {"bandas_hz": BANDAS, "nota": "dB de cada banda sobre el total 30 Hz-10 kHz; generado por scripts/timbre/referencias.py"}, "medley": {}, "produccion": {}}
    filas = list(csv.DictReader(open(DATOS / "medley-solos/metadata.csv")))
    for nombre, identificador in MEDLEY.items():
        rutas = [DATOS / "medley-solos/clips" / f"Medley-solos-DB_{f['subset']}-{identificador}_{f['uuid4']}.wav" for f in filas if f["instrument_id"] == str(identificador)]
        perfil = perfil_de_clips([r for r in rutas if r.exists()], argumentos.clips, con_fundamental=nombre in CON_FUNDAMENTAL)
        if perfil:
            salida["medley"][nombre] = perfil
            print(f"medley · {nombre:24s} {perfil['clips']} clips")
    for nombre, carpeta in PRODUCCION.items():
        rutas = sorted((DATOS / carpeta).glob("*.wav"))
        perfil = perfil_de_clips(rutas, argumentos.clips, con_fundamental=nombre == "cuerdas") if rutas else None
        if perfil:
            salida["produccion"][nombre] = perfil
            print(f"produccion · {nombre:20s} {perfil['clips']} clips")
    # EL BAJO DE CLUB, POR GÉNERO (11-12): el bajo separado con demucs de las referencias de club
    # (scripts/timbre/bajos-de-club.sh). Un sub de techno y un reese de trance no se parecen: un perfil por género,
    # «bajo-club:<género>», solo si hay al menos 3 pistas (con menos sería el perfil de una canción).
    por_genero = {}
    for ruta in sorted((DATOS / "reales/bajos-club").glob("*.wav")):
        por_genero.setdefault(ruta.name.split("__")[0], []).append(ruta)
    for genero, rutas in sorted(por_genero.items()):
        pistas = {ruta.name.split("__")[1] for ruta in rutas}
        if len(pistas) < 3:
            continue
        perfil = perfil_de_clips(rutas, argumentos.clips)
        if perfil:
            perfil["pistas"] = len(pistas)
            salida["produccion"][f"bajo-club:{genero}"] = perfil
            print(f"produccion · bajo-club:{genero:12s} {perfil['clips']} clips de {len(pistas)} pistas")
    destino = RAIZ / "assets/training/timbre-referencias.json"
    destino.write_text(json.dumps(salida, ensure_ascii=False, indent=1))
    print(f"→ {destino.relative_to(RAIZ)}")


if __name__ == "__main__":
    main()
