#!/usr/bin/env python3
"""
FLAC DE 24 A 16 BITS EN EL DEPLOY — la mitad o un tercio de descarga, sin diferencia audible.

Medido el 2026-09-24: 35 bancos del deploy iban en FLAC de 24 bits y sumaban 655 MB de los
957 MB publicados. Los bits de más de un sample de 24 bits son ruido de fondo, y el ruido no
se comprime: a 16 bits con dither triangular un piano pasa de 615 a 307 KB y un bajo de 318 a
110 KB, con el mismo número de muestras (los puntos de bucle no se mueven) y un residuo a
−91 dB (el pico del sample, a −5,6: 85 dB por debajo). La radio arranca antes (la mayor parte
de su espera era descargar bancos) y toda la app pesa menos.

SOLO ACTÚA SOBRE web-deploy/: el repo y el entorno local conservan los originales de 24 bits
(reescribirlos en git dejaría ~650 MB para siempre en la historia).

CACHÉ (dist/cache-flac16/): deploy:preparar vuelve a copiar assets/ sobre web-deploy/ con rsync
en cada pasada, así que sin caché se reconvertiría todo cada vez y, peor, la subida incremental
(lftp --only-newer) vería archivos "nuevos" y los resubiría. Con caché, cada original se
convierte UNA vez; las pasadas siguientes copian el convertido conservando su fecha (la de la
conversión): la primera subida lo manda porque es más nuevo que el de 24 bits publicado, y las
siguientes lo saltan. Si el original cambia, se reconvierte. La huella es el CONTENIDO (tamaño +
MD5), no la fecha: optimizar-assets-flac.py recrea desde WAV algunos FLAC en cada pasada, con
fecha nueva y bytes idénticos, y por fecha se reconvertían (y se resubían) 27 en cada deploy.

    python3 scripts/deploy/flac-a-16-bits.py            # convertir lo que falte
    python3 scripts/deploy/flac-a-16-bits.py --dry-run  # solo contar
"""
import hashlib
import json
import os
import shutil
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ASSETS_DEPLOY = os.path.join(RAIZ, "web-deploy", "assets")
CACHE = os.path.join(RAIZ, "dist", "cache-flac16")
INDICE_CACHE = os.path.join(CACHE, "indice.json")
SOLO_MIRAR = "--dry-run" in sys.argv


def bits_por_muestra(ruta):
    """Lee los bits por muestra del bloque STREAMINFO del FLAC (sin lanzar ffprobe por archivo)."""
    with open(ruta, "rb") as archivo:
        cabecera = archivo.read(42)
    if len(cabecera) < 42 or cabecera[:4] != b"fLaC":
        return None
    streaminfo = cabecera[8:42]
    return (((streaminfo[12] & 0x01) << 4) | (streaminfo[13] >> 4)) + 1


def huella_de_contenido(ruta):
    resumen = hashlib.md5()
    with open(ruta, "rb") as archivo:
        for bloque in iter(lambda: archivo.read(1 << 20), b""):
            resumen.update(bloque)
    return f"{os.path.getsize(ruta)}:{resumen.hexdigest()}"


def convertir(ruta_origen, ruta_destino):
    os.makedirs(os.path.dirname(ruta_destino), exist_ok=True)
    temporal = ruta_destino + ".tmp.flac"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", ruta_origen,
                    "-af", "aresample=dither_method=triangular", "-sample_fmt", "s16",
                    "-map_metadata", "0", "-c:a", "flac", temporal], check=True)
    os.replace(temporal, ruta_destino)


def main():
    if not os.path.isdir(ASSETS_DEPLOY):
        print("no existe web-deploy/assets: corre antes el rsync de deploy:preparar")
        return 1
    try:
        with open(INDICE_CACHE, encoding="utf-8") as archivo:
            indice = json.load(archivo)
    except (OSError, ValueError):
        indice = {}

    pendientes = []   # (ruta_en_deploy, relativa, huella)
    for carpeta, _, archivos in os.walk(ASSETS_DEPLOY):
        for nombre in archivos:
            if not nombre.endswith(".flac"):
                continue
            ruta = os.path.join(carpeta, nombre)
            if bits_por_muestra(ruta) != 24:
                continue
            relativa = os.path.relpath(ruta, ASSETS_DEPLOY)
            pendientes.append((ruta, relativa, huella_de_contenido(ruta)))

    antes = sum(os.path.getsize(entrada[0]) for entrada in pendientes)
    if SOLO_MIRAR:
        print(f"{len(pendientes)} FLAC a 24 bits en el deploy ({antes / 1048576:.0f} MB)")
        return 0

    convertidos = 0
    reutilizados = 0

    def procesar(entrada):
        ruta, relativa, huella = entrada
        en_cache = os.path.join(CACHE, relativa)
        if indice.get(relativa) != huella or not os.path.exists(en_cache):
            convertir(ruta, en_cache)
            indice[relativa] = huella
            resultado = "convertido"
        else:
            resultado = "reutilizado"
        # copy2 conserva la fecha del convertido: la subida incremental lo manda una sola vez.
        shutil.copy2(en_cache, ruta)
        return resultado

    with ThreadPoolExecutor(max_workers=max(2, (os.cpu_count() or 4) - 1)) as grupo:
        for resultado in grupo.map(procesar, pendientes):
            if resultado == "convertido":
                convertidos += 1
            else:
                reutilizados += 1

    os.makedirs(CACHE, exist_ok=True)
    with open(INDICE_CACHE, "w", encoding="utf-8") as archivo:
        json.dump(indice, archivo, indent=0, sort_keys=True)
    despues = sum(os.path.getsize(entrada[0]) for entrada in pendientes)
    print(f"FLAC 24→16 bits: {len(pendientes)} archivos ({convertidos} convertidos, {reutilizados} de caché) · "
          f"{antes / 1048576:.0f} → {despues / 1048576:.0f} MB")
    return 0


if __name__ == "__main__":
    sys.exit(main())
