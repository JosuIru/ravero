#!/usr/bin/env python3
"""
OPTIMIZAR LOS ASSETS DEL DEPLOY: WAV → FLAC, sin perder un solo bit.

FLAC es compresión SIN PÉRDIDA: al decodificar es idéntico al WAV y Web Audio lo trata
igual. Medido sobre este catálogo, 1815 MB de WAV pasan a 534 MB — un 71% menos de
descarga con exactamente la misma calidad.

POR QUÉ REESCRIBE LOS MANIFESTS y no basta con convertir: el dev-server local sirve el
.flac hermano cuando la app pide un .wav, pero un hosting normal no hace eso. En
gailu.net los FLAC estaban subidos y NADIE LOS PEDÍA — el arpa bajaba 781 KB de WAV
teniendo 197 KB de FLAC al lado. Apuntando los manifests al fichero que de verdad
queremos servir, funciona en cualquier servidor sin tocar su configuración.

SOLO ACTÚA SOBRE web-deploy/, nunca sobre assets/ del repo: ahí los .flac no existen y
reescribir los manifests dejaría el entorno local sin sonido.

    python3 scripts/deploy/optimizar-assets-flac.py            # convertir + reescribir
    python3 scripts/deploy/optimizar-assets-flac.py --dry-run  # sólo decir qué haría
"""
import json
import os
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DEPLOY = os.path.join(RAIZ, "web-deploy")
MUESTRAS = os.path.join(DEPLOY, "assets", "multisamples")
SOLO_MIRAR = "--dry-run" in sys.argv
# real-drum-samples.js pide los kits por su .wav literal y su cargador no cae al .flac: el FLAC de
# estas carpetas nunca sonaba y solo sumaba 21 MB al hosting. (industrial-texture NO entra: su cargador
# sí cae al .flac.)
# Las máquinas de ritmo (maquinas-de-ritmo.js) igual: su manifest nombra los .wav y ese cargador tampoco cae al .flac
# (11-23: convertidas, en gailu.net no sonaban — el manifest pedía kick-v2-1.wav y solo había .flac).
CARPETAS_QUE_SE_PIDEN_EN_WAV = ("drumkit", "maquina-")


def heredar_fecha(ruta_destino, ruta_origen):
    """Sin esto cada build estrena fecha: rsync devuelve el WAV o el manifest original, aquí se rehacen
    con los mismos bytes y FileZilla («si es más nuevo») resube casi mil archivos sin cambio alguno."""
    fechas = os.stat(ruta_origen)
    os.utime(ruta_destino, (fechas.st_atime, fechas.st_mtime))


def convertir(ruta_wav):
    """Devuelve (convertido, bytes_wav, bytes_flac). No re-convierte lo ya hecho."""
    ruta_flac = ruta_wav[:-4] + ".flac"
    if os.path.exists(ruta_flac):
        return (False, os.path.getsize(ruta_wav), os.path.getsize(ruta_flac))
    if SOLO_MIRAR:
        return (True, os.path.getsize(ruta_wav), 0)
    try:
        subprocess.run(
            ["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", ruta_wav,
             "-c:a", "flac", "-compression_level", "5", ruta_flac],
            check=True, capture_output=True, timeout=180,
        )
    except Exception:
        # Un fallo de conversión no debe romper el deploy: ese banco seguirá en WAV.
        if os.path.exists(ruta_flac):
            os.remove(ruta_flac)
        return (False, os.path.getsize(ruta_wav), 0)
    heredar_fecha(ruta_flac, ruta_wav)
    return (True, os.path.getsize(ruta_wav), os.path.getsize(ruta_flac))


def main():
    if not os.path.isdir(MUESTRAS):
        print("✗ no existe web-deploy/assets/multisamples — construye y sincroniza antes")
        return 1

    # 1) convertir lo que falte
    pendientes = []
    for carpeta, _, archivos in os.walk(MUESTRAS):
        # __MACOSX son resource forks de macOS, no audio.
        if "__MACOSX" in carpeta or os.path.basename(carpeta).startswith(CARPETAS_QUE_SE_PIDEN_EN_WAV):
            continue
        for archivo in archivos:
            if archivo.lower().endswith(".wav") and not archivo.startswith("._"):
                pendientes.append(os.path.join(carpeta, archivo))

    with ThreadPoolExecutor(max_workers=8) as ejecutor:
        resultados = list(ejecutor.map(convertir, pendientes))
    nuevos = sum(1 for r in resultados if r[0])
    total_wav = sum(r[1] for r in resultados)
    total_flac = sum(r[2] for r in resultados if r[2])
    print(f"muestras: {len(pendientes)} · convertidas ahora: {nuevos}")
    if total_flac:
        print(f"peso: {total_wav / 1e6:.0f} MB en WAV → {total_flac / 1e6:.0f} MB en FLAC "
              f"({100 - total_flac / max(1, total_wav) * 100:.0f}% menos)")

    # 2) apuntar los manifests al FLAC donde exista
    reescritos = 0
    rutas_cambiadas = 0
    for archivo in sorted(os.listdir(MUESTRAS)):
        if not archivo.endswith("-manifest.json"):
            continue
        ruta_manifest = os.path.join(MUESTRAS, archivo)
        try:
            with open(ruta_manifest, encoding="utf-8") as f:
                manifest = json.load(f)
        except Exception:
            continue
        ficheros = manifest.get("files")
        if not isinstance(ficheros, list):
            continue
        cambiado = False
        for entrada in ficheros:
            ruta = entrada.get("file") if isinstance(entrada, dict) else entrada
            if not isinstance(ruta, str) or not ruta.lower().endswith(".wav"):
                continue
            # Las rutas del manifest son relativas a la raíz del sitio.
            candidata = ruta[:-4] + ".flac"
            if not os.path.exists(os.path.join(DEPLOY, candidata)):
                continue
            if isinstance(entrada, dict):
                entrada["file"] = candidata
            else:
                ficheros[ficheros.index(entrada)] = candidata
            cambiado = True
            rutas_cambiadas += 1
        if cambiado and not SOLO_MIRAR:
            fecha_original = os.stat(ruta_manifest)
            with open(ruta_manifest, "w", encoding="utf-8") as f:
                json.dump(manifest, f, ensure_ascii=False, indent=1)
            os.utime(ruta_manifest, (fecha_original.st_atime, fecha_original.st_mtime))
            reescritos += 1
        elif cambiado:
            reescritos += 1

    verbo = "se reescribirían" if SOLO_MIRAR else "reescritos"
    print(f"manifests {verbo}: {reescritos} · rutas apuntadas al FLAC: {rutas_cambiadas}")
    if SOLO_MIRAR:
        print("(--dry-run: no se ha tocado nada)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
