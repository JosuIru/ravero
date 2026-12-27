#!/usr/bin/env python3
"""IA · RECORTAR CLIPS — un WAV largo → clips de 2,97 s, 44 100 Hz, mono, sin silencios.

Es el formato de Medley-solos-DB (el lado real del detector de docs/PLAN-IA-2026-11-09.md):
si Ravero y lo real no llegan en el MISMO formato, el detector aprende el formato y no el
instrumento. Por la misma razón se descartan los clips casi mudos: Medley solo guarda tramos
donde el instrumento suena, y un detector que viera silencios solo en Ravero acertaría por eso.

Uso: recortar-clips.py <wav> <carpeta_destino> <prefijo>
"""
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
import torch
import torchaudio.functional as funciones_audio

# Medley-solos-DB viene a 44 100 Hz, 131 072 muestras (2,97 s), mono (comprobado el 11-09). Se
# guarda igual y sin bajar la frecuencia: los agudos pueden ser justo lo que delata a la máquina.
FRECUENCIA_DESTINO = 44100
MUESTRAS_POR_CLIP = 131072
# Un clip cuenta como «suena» si su rms supera −45 dBFS y al menos la mitad de sus ventanas
# de 46 ms pasan de −50 dBFS: un golpe aislado entre silencios no es una frase de guitarra.
RMS_MINIMO_DB = -45.0
VENTANA_ACTIVA_DB = -50.0
FRACCION_ACTIVA_MINIMA = 0.5


def decibelios(valor):
    return 20 * np.log10(max(float(valor), 1e-12))


def clip_suena(clip):
    if decibelios(np.sqrt(np.mean(clip ** 2))) < RMS_MINIMO_DB:
        return False
    ventanas = clip[: len(clip) // 2048 * 2048].reshape(-1, 2048)
    rms_por_ventana = np.sqrt(np.mean(ventanas ** 2, axis=1))
    activas = np.mean(20 * np.log10(np.maximum(rms_por_ventana, 1e-12)) > VENTANA_ACTIVA_DB)
    return activas >= FRACCION_ACTIVA_MINIMA


def main():
    ruta_wav, carpeta_destino, prefijo = Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3]
    audio, frecuencia = sf.read(ruta_wav, dtype="float32", always_2d=True)
    mono = torch.from_numpy(audio.mean(axis=1))
    mono = funciones_audio.resample(mono, frecuencia, FRECUENCIA_DESTINO).numpy()
    carpeta_destino.mkdir(parents=True, exist_ok=True)
    guardados = descartados = 0
    for indice in range(len(mono) // MUESTRAS_POR_CLIP):
        clip = mono[indice * MUESTRAS_POR_CLIP:(indice + 1) * MUESTRAS_POR_CLIP]
        if not clip_suena(clip):
            descartados += 1
            continue
        sf.write(carpeta_destino / f"{prefijo}__{indice:03d}.wav", clip, FRECUENCIA_DESTINO, subtype="PCM_16")
        guardados += 1
    print(f"{guardados} clips guardados, {descartados} mudos descartados")


if __name__ == "__main__":
    main()
