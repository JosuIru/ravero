#!/usr/bin/env python3
"""
RECORTAR LA COLA MUERTA TRAS EL BUCLE (2026-09-16).

Los bancos CC0 que sustituyen a Philharmonia traen tomas largas (Weresax: 6 s por nota)
mientras que las de Philharmonia duraban 1 s. Una vez horneado el bucle
(`hornear-loops.py`), TODO lo que va después de `loopEnd` solo sirve como cola de
release: el motor entra en el bucle y no vuelve a salir hasta que suelta la nota. Sin
recortar, el banco de saxo pesaba 34 MB frente a los 14 MB del que sustituye — y son
19 géneros los que lo cargan, en móvil incluido.

Recorta cada archivo en loopEnd + <cola> segundos. No toca loopStart/loopEnd (son
tiempos absolutos desde el principio, y el principio no se mueve).

Uso:  python3 scripts/build/recortar-tras-bucle.py <banco> [--cola 0.30] [--escribir]
"""
import argparse, json, os, subprocess, sys

RAIZ = os.path.join(os.path.dirname(__file__), "..", "..")

def main():
    p = argparse.ArgumentParser()
    p.add_argument("banco")
    p.add_argument("--cola", type=float, default=0.30)
    p.add_argument("--escribir", action="store_true")
    args = p.parse_args()

    ruta_manifest = os.path.join(RAIZ, "assets", "multisamples", f"{args.banco}-manifest.json")
    manifest = json.load(open(ruta_manifest, encoding="utf8"))
    bytes_antes = bytes_despues = 0
    recortados = 0
    for entrada in manifest["files"]:
        if "loopEnd" not in entrada:
            continue
        ruta = os.path.join(RAIZ, entrada["file"])
        if not os.path.exists(ruta):
            continue
        duracion = float(subprocess.check_output([
            "ffprobe", "-v", "error", "-show_entries", "format=duration",
            "-of", "csv=p=0", ruta]).strip())
        objetivo = entrada["loopEnd"] + args.cola
        bytes_antes += os.path.getsize(ruta)
        if objetivo >= duracion - 0.01:
            bytes_despues += os.path.getsize(ruta)
            continue
        if args.escribir:
            tmp = ruta + ".tmp.flac"
            subprocess.check_call(["ffmpeg", "-v", "error", "-y", "-i", ruta,
                                   "-t", f"{objetivo:.6f}", tmp])
            os.replace(tmp, ruta)
        bytes_despues += os.path.getsize(ruta) if args.escribir else int(os.path.getsize(ruta) * objetivo / duracion)
        recortados += 1
    print(f"[{args.banco}] {recortados} archivo(s) recortados · "
          f"{bytes_antes/1e6:.1f} MB → {bytes_despues/1e6:.1f} MB"
          f"{'' if args.escribir else '  (simulación: --escribir para aplicar)'}")

main()
