#!/usr/bin/env python3
"""
PANTALLAS DE GUITARRA GRABADAS — Jester's Brutal Pack (Jester Dyne Productions, CC0) · 2026-09-29
================================================================================================
El usuario: "las guitarras no tienen mucho sonido de género" (referencias: Skunk Anansie, Jane's
Addiction, Rage Against the Machine, Metallica). El ampli por pista acababa en dos biquads (un
lowpass a 3,5 kHz y un estante) que hacían de "pantalla". Una pantalla real es una respuesta con
resonancia en el grave, picos y valles entre 2 y 5 kHz y un corte brusco por encima: es lo que pone
el sonido de rock y metal, y ningún par de filtros lo imita.

ORIGEN Y LICENCIA. Jester's Brutal Pack v1.0: 15 impulsos de una 4x12 cerrada (Behringer BG412S
modificada) con Celestion Vintage 30, Celestion Rockdriver Jr y Eminence DV-77, microfoneada con
SM57, e606 y PDMIC75. El manual del paquete dice, literal: "LICENSED 2022 UNDER: CC0 … allows
reusers to distribute, remix, adapt, and build upon the material in any medium or format, with no
conditions." Autor: Bastian Karschewski (Jester Dyne Productions). Descarga usada (el sitio del autor
no resolvía): https://darwinscat.com/sound-utils/cabinet-ir-utility/samples/jesters-brutal-pack.zip
(el mismo zip que enlaza https://www.jester-dyne-productions.com/brutal-ir-pack/).

QUÉ HACE. De los 15 elige 5 (uno por carácter de género, ver ELEGIDOS), en sus versiones de 44,1 y
48 kHz, los pasa a mono, los recorta a 250 ms con un fundido de 30 ms (la respuesta de una pantalla
cabe en ~50 ms; el resto del archivo era silencio) y los normaliza a pico 0,9. Salida:
assets/impulses/guitarra/<clave>-<44|48>.wav, 16 bits.

Uso: ~/.local/share/mesa-oido/.venv/bin/python scripts/ingest/pantallas-de-guitarra.py <carpeta Impulses del zip>
"""
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

RAIZ = Path(__file__).resolve().parents[2]
DESTINO = RAIZ / "assets/impulses/guitarra"
DURACION_S = 0.25
FUNDIDO_S = 0.03

# clave → número del paquete. Medido (dB respecto a 400 Hz-1 kHz): todos caen 15-20 dB por encima
# de 6 kHz, que es lo que quita el fizz; se diferencian en el grave y en la presencia.
ELEGIDOS = {
    "v30-clasica": 1,     # Cookie Monster · V30 + SM57: la 4x12 con V30 de siempre (Mesa, Metallica)
    "v30-mordida": 14,    # Cathode Ray Fleshburn · V30 + SM57: la que más presencia 1,5-5 kHz (RATM, Skunk Anansie)
    "v30-equilibrada": 12,  # World Collider · V30 + SM57: plana, rock
    "v30-dv77": 7,        # Manslaughter Joe · V30 + DV-77, dos micros: medios adelante, áspera (punk)
    "rockdriver-v30": 8,  # Big Bubba · Rockdriver + V30, dos micros: más oscura y pesada (grunge)
}


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    origen = Path(sys.argv[1])
    DESTINO.mkdir(parents=True, exist_ok=True)
    for clave, numero in ELEGIDOS.items():
        for carpeta, sufijo in (("44.1kHz", "44"), ("48kHz", "48")):
            candidatos = sorted((origen / carpeta).glob(f"{numero}_*.wav"))
            if not candidatos:
                sys.exit(f"no encuentro el impulso {numero} en {origen / carpeta}")
            audio, tasa = sf.read(candidatos[0])
            if audio.ndim > 1:
                audio = audio.mean(axis=1)
            muestras = int(DURACION_S * tasa)
            fundido = int(FUNDIDO_S * tasa)
            recorte = np.pad(audio, (0, max(0, muestras - len(audio))))[:muestras].copy()
            recorte[-fundido:] *= np.linspace(1.0, 0.0, fundido)
            recorte *= 0.9 / max(1e-9, float(np.max(np.abs(recorte))))
            salida = DESTINO / f"{clave}-{sufijo}.wav"
            sf.write(salida, recorte, tasa, subtype="PCM_16")
            print(f"{salida.relative_to(RAIZ)} ← {candidatos[0].name} ({tasa} Hz)")


if __name__ == "__main__":
    main()
