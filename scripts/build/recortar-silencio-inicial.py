#!/usr/bin/env python3
"""
RECORTAR EL SILENCIO INICIAL DE UN BANCO (2026-10-04).
=======================================================
El usuario, en salsa: "hay notas de piano que solo se escuchan un poquitín, como si no llegaran bien hasta
la cuerda". Medido: las muestras del piano de Iowa (piano-acoustic) tardaban de MEDIANA 165 ms —hasta 770—
en salir de −30 dB de su pico: silencio de sala antes del martillo (su ficha lo delataba: ataque70 de 270 ms
en un instrumento de golpe; el banjo de la misma tabla tiene 10). El motor no lo descuenta, así que cada nota
de piano sonaba TARDE, y una nota de montuno de ~250 ms se acababa antes de que el martillo llegara.

Recorta cada muestra hasta MARGEN_MS antes de que salga de UMBRAL_DB de su pico, con un fundido de entrada
de FUNDIDO_MS (sin clic), conservando frecuencia y profundidad de bits. Idempotente: una muestra ya recortada
no pierde más que el margen.

    python3 scripts/build/recortar-silencio-inicial.py assets/multisamples/ready-lite/piano-iowa --seco
    python3 scripts/build/recortar-silencio-inicial.py assets/multisamples/ready-lite/piano-iowa

Tras recortar: regenerar las fichas (npm run fichas:material o el generador de fichas-de-instrumento.js).
OJO al reconstruir un banco con build-banco-por-nombre.py: hay que volver a pasar esto después.
"""
import glob
import json
import os
import subprocess
import sys
import tempfile

import numpy as np
from scipy.io import wavfile

UMBRAL_DB = -30.0
MARGEN_MS = 3.0
FUNDIDO_MS = 2.0
MINIMO_A_RECORTAR_MS = 8.0   # por debajo no merece la pena tocar el archivo


def leer(ruta):
    crudo = subprocess.run(['ffmpeg', '-v', 'quiet', '-i', ruta, '-f', 'wav', '-acodec', 'pcm_f32le', '-'],
                           capture_output=True, check=True).stdout
    with tempfile.NamedTemporaryFile(suffix='.wav') as temporal:
        temporal.write(crudo)
        temporal.flush()
        frecuencia, datos = wavfile.read(temporal.name)
    return frecuencia, datos


def bits_de(ruta):
    salida = subprocess.run(['ffprobe', '-v', 'quiet', '-print_format', 'json', '-show_streams', ruta],
                            capture_output=True, check=True).stdout
    flujo = json.loads(salida)['streams'][0]
    return int(flujo.get('bits_per_raw_sample') or 16)


def recortar(ruta, seco):
    frecuencia, datos = leer(ruta)
    envolvente = np.abs(datos).max(axis=1) if datos.ndim == 2 else np.abs(datos)
    pico = float(envolvente.max())
    if pico <= 0:
        return 0.0
    primera = int(np.argmax(envolvente > pico * 10 ** (UMBRAL_DB / 20)))
    corte = max(0, primera - int(frecuencia * MARGEN_MS / 1000))
    milisegundos = 1000.0 * corte / frecuencia
    if milisegundos < MINIMO_A_RECORTAR_MS or seco:
        return milisegundos
    formato = 's32' if bits_de(ruta) > 16 else 's16'
    temporal = ruta + '.recortando.flac'
    subprocess.run(['ffmpeg', '-v', 'quiet', '-y', '-i', ruta,
                    '-af', f'atrim=start_sample={corte},asetpts=PTS-STARTPTS,afade=t=in:d={FUNDIDO_MS / 1000}',
                    '-c:a', 'flac', '-sample_fmt', formato, '-ar', str(frecuencia), temporal], check=True)
    os.replace(temporal, ruta)
    return milisegundos


def main():
    carpetas = [argumento for argumento in sys.argv[1:] if not argumento.startswith('--')]
    seco = '--seco' in sys.argv
    for carpeta in carpetas:
        archivos = sorted(glob.glob(os.path.join(carpeta, '*.flac')))
        quitados = [recortar(ruta, seco) for ruta in archivos]
        tocados = [ms for ms in quitados if ms >= MINIMO_A_RECORTAR_MS]
        mediana = float(np.median(quitados)) if quitados else 0.0
        print(f"{carpeta}: {len(archivos)} muestras · {'recortaría' if seco else 'recortadas'} {len(tocados)} · "
              f"silencio quitado mediana {mediana:.0f} ms, máx {max(quitados or [0]):.0f} ms")


if __name__ == '__main__':
    main()
