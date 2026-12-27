#!/usr/bin/env python3
"""
PODA LOS WAV DE web-deploy/ QUE YA NADIE PIDE — después de optimizar-assets-flac.py.

El optimizador convierte y reescribe los manifests para que apunten al .flac, pero deja
el .wav al lado a propósito (un fallo de conversión no debe dejar un banco mudo). El
resultado es que el árbol crece en vez de encoger: 2026-09-07, 941 WAV (357 MB) seguían
subiendo al hosting con su FLAC gemelo al lado. Esto borra el .wav SOLO si se cumplen
las cuatro condiciones a la vez:

  1. existe el .flac hermano;
  2. ningún manifest de web-deploy/ lo menciona (ya apuntan al FLAC);
  3. ningún .js del motor lo menciona por nombre (drone-layer, atmosphere-layer…);
  4. NO está en una carpeta de kit de batería real (drumkit*): real-drum-samples.js
     construye las rutas `${dir}/${pieza}-v1-1.wav` en código, sin manifest, y pide
     el WAV literal. Borrarlos deja la batería real muda.

Uso:  python3 scripts/deploy/podar-wav-redundantes.py [--dry-run]
"""
import glob
import os
import re
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DEPLOY = os.path.join(RAIZ, "web-deploy")
ASSETS = os.path.join(DEPLOY, "assets")
SOLO_MIRAR = "--dry-run" in sys.argv
# + industrial-texture (2026-09-24, radio en el móvil: 404 en rumble-1..4.wav): la cama de rumble del
# techno (industrial-rumble-bed.js) monta `rumble-${i}.wav` con plantilla, la condición 3 no la ve y
# la poda la borraba — la cama muda en la web. (El cargador además cae al .flac si el .wav no está.)
CARPETAS_DE_CODIGO = ("drumkit", "industrial-texture")   # prefijos de carpeta cuyos WAV pide el código

def main():
    if not os.path.isdir(ASSETS):
        print("✗ no existe web-deploy/assets — sincroniza y optimiza antes"); return 1
    refs_manifest = set()
    for m in glob.glob(os.path.join(ASSETS, "**", "*.json"), recursive=True):
        try:
            refs_manifest.update(re.findall(r"[A-Za-z0-9_./ \-#()+]+\.wav", open(m, encoding="utf-8").read()))
        except Exception:
            continue
    fuentes = glob.glob(os.path.join(RAIZ, "src", "**", "*.js"), recursive=True) + [os.path.join(RAIZ, "app.js")]
    codigo = "".join(open(p, encoding="utf-8", errors="ignore").read() for p in fuentes)
    refs_codigo = set(re.findall(r"[A-Za-z0-9_./\-#]+\.wav", codigo))

    borrados, bytes_borrados, guardados = 0, 0, {"sin flac": 0, "manifest": 0, "código": 0, "kit": 0}
    for wav in glob.glob(os.path.join(ASSETS, "**", "*.wav"), recursive=True):
        rel = os.path.relpath(wav, DEPLOY)
        base = os.path.basename(wav)
        carpeta = os.path.basename(os.path.dirname(wav))
        if not os.path.exists(wav[:-4] + ".flac"):
            guardados["sin flac"] += 1; continue
        if carpeta.startswith(CARPETAS_DE_CODIGO):
            guardados["kit"] += 1; continue
        if any(r.endswith(rel) or (r.endswith(base) and carpeta in r) for r in refs_manifest):
            guardados["manifest"] += 1; continue
        if any(base in r for r in refs_codigo):
            guardados["código"] += 1; continue
        bytes_borrados += os.path.getsize(wav); borrados += 1
        if not SOLO_MIRAR:
            os.remove(wav)
    print(f"  WAV podados: {borrados} ({bytes_borrados / 1048576:.0f} MB){' [dry-run]' if SOLO_MIRAR else ''}")
    print(f"  WAV conservados: {guardados}")
    return 0

if __name__ == "__main__":
    sys.exit(main())
