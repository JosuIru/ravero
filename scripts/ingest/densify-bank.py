#!/usr/bin/env python3
"""
DENSIFICA un banco de muestras: inserta zonas intermedias donde el manifest tiene
huecos mayores que --hueco-max, renderizadas con rubberband desde la muestra REAL
mas cercana (pitch shift CONSERVANDO duracion y envolvente — el playbackRate del
motor estira la duracion, que es el artefacto "estira notas" del oido 2026-08-07).

Generalizacion de densify-fm-piano.py. Las muestras nuevas se llaman
<banco>_<midi>d.flac (la 'd' de derivada: distinguibles de las reales a simple
vista) y el manifest se reescribe con todas las zonas ordenadas.

NO corrige afinacion de las fuentes (eso es de sample-pitch-fix / caso fm-piano);
asume que las muestras reales estan afinadas.

Uso:  python3 scripts/ingest/densify-bank.py --banco celesta --hueco-max 3 --escribir
"""
import argparse
import json
import subprocess
from pathlib import Path

import numpy as np

REPO = Path(__file__).resolve().parents[2]
MANIFESTS = REPO / "assets" / "multisamples"
PICO_OBJETIVO = 0.79   # ~-2 dBFS


def render(origen, destino, semitonos):
    filtros = f"rubberband=pitch={2 ** (semitonos / 12):.9f}"
    pcm = subprocess.run(["ffmpeg", "-v", "quiet", "-i", str(origen), "-af", filtros,
                          "-f", "f32le", "-ac", "1", "-ar", "44100", "-"],
                         capture_output=True, check=True).stdout
    x = np.frombuffer(pcm, dtype=np.float32)
    pico = float(np.abs(x).max()) or 1.0
    # solo BAJA al techo (no sube: conserva la dinamica relativa del banco)
    if pico > PICO_OBJETIVO:
        x = np.clip(x * (PICO_OBJETIVO / pico), -1.0, 1.0)
    destino.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(["ffmpeg", "-v", "quiet", "-y", "-f", "s16le", "-ar", "44100", "-ac", "1",
                    "-i", "-", str(destino)],
                   input=(x * 32767).astype("<i2").tobytes(), check=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--banco", required=True)
    parser.add_argument("--hueco-max", type=int, default=3,
                        help="hueco maximo tolerado entre zonas (st); los mayores se rellenan")
    parser.add_argument("--extender-abajo", type=int, default=None,
                        help="ademas de los huecos, anade zonas por DEBAJO de la mas grave hasta este midi "
                             "(caso ney: el banco empieza en 71 y el arreglo escribe desde 62 — sin esto el "
                             "motor CLAMPA al suelo y toda la linea se amontona en el agudo)")
    parser.add_argument("--escribir", action="store_true")
    args = parser.parse_args()
    ruta_manifest = MANIFESTS / f"{args.banco}-manifest.json"
    j = json.loads(ruta_manifest.read_text())
    reales = sorted({e["midi"]: e for e in j["files"]}.values(), key=lambda e: e["midi"])
    zonas = [e["midi"] for e in reales]
    nuevas = []
    for a, b in zip(zonas, zonas[1:]):
        hueco = b - a
        if hueco <= args.hueco_max:
            continue
        # reparto uniforme: puntos intermedios a distancia <= hueco-max de algo
        cuantas = (hueco - 1) // args.hueco_max
        for k in range(1, cuantas + 1):
            objetivo = a + round(k * hueco / (cuantas + 1))
            if objetivo in zonas or objetivo in [n[0] for n in nuevas]:
                continue
            raiz = min(zonas, key=lambda z: (abs(objetivo - z), z))
            nuevas.append((objetivo, raiz))
    if args.extender_abajo is not None and args.extender_abajo < zonas[0]:
        objetivo = zonas[0] - args.hueco_max
        while objetivo >= args.extender_abajo:
            nuevas.append((objetivo, zonas[0]))
            objetivo -= args.hueco_max
        if nuevas and nuevas[-1][0] > args.extender_abajo:
            nuevas.append((args.extender_abajo, zonas[0]))
    if not nuevas:
        print(f"{args.banco}: sin huecos > {args.hueco_max} st — nada que hacer")
        return 0
    origen_por_midi = {e["midi"]: e["file"] for e in reales}
    entradas = list(reales)
    for objetivo, raiz in nuevas:
        destino_rel = f"assets/multisamples/ready-lite/{args.banco}/{args.banco}_{objetivo}d.flac"
        print(f"  {objetivo}: desde {Path(origen_por_midi[raiz]).name} {objetivo - raiz:+d} st")
        if args.escribir:
            render(REPO / origen_por_midi[raiz], REPO / destino_rel, objetivo - raiz)
        entradas.append({"file": destino_rel, "midi": objetivo, "velLow": 1, "velHigh": 127})
    entradas.sort(key=lambda e: e["midi"])
    for i, e in enumerate(entradas):
        e["midiHigh"] = (entradas[i + 1]["midi"] - 1) if i < len(entradas) - 1 else max(e["midi"], e.get("midiHigh", e["midi"]))
    j["files"] = entradas
    nota = f"Densificado {len(nuevas)} zonas via rubberband (densify-bank.py, hueco-max {args.hueco_max})."
    j["__nota"] = (j.get("__nota", "") + " " + nota).strip()
    if args.escribir:
        ruta_manifest.write_text(json.dumps(j, indent=2) + "\n")
        print(f"{args.banco}: manifest escrito ({len(entradas)} zonas, {len(nuevas)} nuevas)")
    else:
        print(f"{args.banco}: ensayo — {len(nuevas)} zonas nuevas (usa --escribir)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
