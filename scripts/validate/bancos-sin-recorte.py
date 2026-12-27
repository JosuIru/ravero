#!/usr/bin/env python3
"""
GUARDIÁN: ningún banco publicado con muestras RECORTADAS (2026-09-16).

El caso: los tres constructores de bancos normalizan a RMS −17,5 dB para que las capas de
velocidad tengan el mismo TIMBRE, y ninguno miraba el pico. En un pizzicato o un golpe de
púa el transitorio está 20 dB por encima del RMS, así que la ganancia que deja el cuerpo en
−17,5 empuja el pico fuera de escala y el FLAC guarda la onda YA CORTADA. Medido ese día:
15 bancos publicados con muestras a tope, uno de ellos con todas.

No se puede arreglar después: el recorte está grabado en el archivo. O se construye bien o
hay que reconstruir desde el material original. De ahí este guardián: lo caza en el commit,
no meses más tarde en forma de "suena áspero".

Qué cuenta como recorte: tres o más valores SEGUIDOS pegados al tope de escala. Uno suelto
puede ser una muestra legítima que llega justo; una meseta es una onda decapitada.

Baseline: `scripts/audit/recorte-baseline.json` (bancos que ya venían recortados de antes y
necesitan reconstruirse desde su material original). Actualizar a sabiendas con --update.

Uso:  python3 scripts/validate/bancos-sin-recorte.py [--update] [--todos]
"""
import json, os, subprocess, sys
import numpy as np

RAIZ = os.path.join(os.path.dirname(__file__), "..", "..")
DIR = os.path.join(RAIZ, "assets", "multisamples")
BASELINE = os.path.join(RAIZ, "scripts", "audit", "recorte-baseline.json")
POR_BANCO = 8          # muestras revisadas por banco: con 8 repartidas basta para cazarlo
# CACHÉ POR ARCHIVO (2026-09-17): decodificar ~500 FLAC con ffmpeg se llevaba 142 de los 152 s de
# `npm run check`, y los samples casi nunca cambian. Clave = ruta + tamaño + mtime: si el archivo
# se reconstruye, se vuelve a medir. --sin-cache la ignora.
CACHE = os.path.join(RAIZ, "reportes", "cache", "recorte-por-archivo.json")


def manifests_que_suenan():
    salida = subprocess.run(
        ["grep", "-rho", "-E", r"[a-z0-9-]+-manifest\.json", "src", "app.js", "index.html"],
        cwd=RAIZ, capture_output=True, text=True).stdout
    return set(salida.split())


def meseta_en(ruta, mezcla):
    crudo = subprocess.check_output(
        ["ffmpeg", "-v", "error", "-i", ruta, *mezcla, "-f", "f32le", "-ar", "44100", "-"])
    x = np.frombuffer(crudo, dtype=np.float32)
    if len(x) < 256:
        return False
    tope = (np.abs(x) >= 0.9999).astype(np.int8)
    if not tope.any():
        return False
    bordes = np.diff(np.concatenate(([0], tope, [0])))
    inicios = np.where(bordes == 1)[0]
    finales = np.where(bordes == -1)[0]
    return bool(len(inicios)) and int((finales - inicios).max()) >= 3


def recorta(ruta):
    if not meseta_en(ruta, ["-ac", "1"]):
        return False
    # ESTÉREO SUMADO NO ES RECORTE (2026-12-27, piano-fm): al pasar a mono en coma flotante ffmpeg suma los canales sin
    # normalizar, y un estéreo casi igual en los dos lados con pico 0,89 daba 1,25. Lo que salta se confirma canal a canal.
    canales = int(subprocess.check_output(
        ["ffprobe", "-v", "error", "-select_streams", "a:0", "-show_entries", "stream=channels", "-of", "csv=p=0", ruta]).split()[0])
    return canales < 2 or any(meseta_en(ruta, ["-af", f"pan=mono|c0=c{canal}"]) for canal in range(canales))


def recorta_con_cache(ruta, cache):
    estado = os.stat(ruta)
    clave = f"{os.path.relpath(ruta, RAIZ)}|{estado.st_size}|{int(estado.st_mtime)}"
    if cache.get(clave) is True:   # un sí de antes del 12-27 no estaba confirmado por canales: se vuelve a mirar
        clave += "|canales"
    if clave not in cache:
        cache[clave] = recorta(ruta)
    return cache[clave]


def main():
    cache = {}
    if "--sin-cache" not in sys.argv and os.path.exists(CACHE):
        try:
            cache = json.load(open(CACHE, encoding="utf8"))
        except ValueError:
            cache = {}
    citados = manifests_que_suenan()
    culpables = {}
    for fichero in sorted(os.listdir(DIR)):
        if not fichero.endswith("-manifest.json") or fichero not in citados:
            continue
        manifest = json.load(open(os.path.join(DIR, fichero), encoding="utf8"))
        archivos = [os.path.join(RAIZ, e["file"]) for e in manifest.get("files", [])
                    if os.path.exists(os.path.join(RAIZ, e["file"]))]
        if len(archivos) < 3:
            continue
        paso = max(1, len(archivos) // POR_BANCO)
        recortadas = sum(1 for ruta in archivos[::paso][:POR_BANCO] if recorta_con_cache(ruta, cache))
        if recortadas:
            culpables[fichero.replace("-manifest.json", "")] = recortadas
    os.makedirs(os.path.dirname(CACHE), exist_ok=True)
    json.dump(cache, open(CACHE, "w"))

    if "--update" in sys.argv:
        json.dump({"bancos": sorted(culpables)}, open(BASELINE, "w"), indent=1, ensure_ascii=False)
        print(f"Baseline de recorte actualizado: {len(culpables)} banco(s).")
        return

    conocidos = set(json.load(open(BASELINE, encoding="utf8"))["bancos"]) if os.path.exists(BASELINE) else set()
    nuevos = {b: n for b, n in culpables.items() if b not in conocidos}
    if nuevos:
        print(f"\n  ✗ {len(nuevos)} banco(s) NUEVO(s) con muestras recortadas:")
        for banco, n in sorted(nuevos.items()):
            print(f"      {banco}: {n} de {POR_BANCO} revisadas")
        print("\n  El recorte está GRABADO en el archivo: no se quita normalizando después.")
        print("  Reconstruye el banco desde su material original (el constructor ya pone")
        print("  techo de pico a −1 dBFS), o declara el banco en el baseline con --update.")
        sys.exit(1)
    resueltos = conocidos - set(culpables)
    print(f"✓ Sin bancos recortados nuevos ({len(conocidos)} conocidos en baseline"
          + (f", {len(resueltos)} ya resueltos" if resueltos else "") + ").")


main()
