#!/usr/bin/env python3
"""
DENSIFICA el banco fm-piano: de 3 muestras (48/60/72, estirón ±6 st en vivo) a
zonas cada 3 st (48..72) pre-renderizadas con rubberband.

Por que rubberband y no el playbackRate del motor: el motor estira DURACION y
brillo a la vez (una nota a −6 st dura un 41% mas y suena a camara lenta — la
misma clase de fallo que el ney, oido 2026-08-07 "estira notas"). rubberband
cambia el pitch CONSERVANDO la duracion y la envolvente temporal; el residuo es
solo timbrico y a ±3 st es sutil. fm-piano es lead de palimpsesto/edm y stab de
hardcore: con 3 muestras cada frase melodica cruzaba zonas de ±6.

Las 3 muestras origen son las de siempre (DX7-EPiano-C3/FM-Piano-C4/DX7-EPiano-C5);
cada zona nueva sale de la muestra MAS CERCANA. No borra las originales.

Uso:  python3 scripts/ingest/densify-fm-piano.py --escribir
"""
import argparse
import json
import subprocess
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
BANCO = REPO / "assets" / "multisamples" / "ready-lite" / "fm-piano"
MANIFEST = REPO / "assets" / "multisamples" / "fm-piano-manifest.json"

# fuente: (archivo, desvio en CENTS medido 2026-08-07 — C3 y C5 vienen +67 cents
# AGUDAS del propio wav (y clipando a 1.36/1.01), C4 esta afinada: el banco vivo
# llevaba 2/3 del rango desafinado 2/3 de semitono respecto al centro).
FUENTES = {
    48: ("DX7-EPiano-C3.wav", +67),
    60: ("FM-Piano-C4.wav", -4),
    72: ("DX7-EPiano-C5.wav", +67),
}
OBJETIVOS = list(range(48, 73, 3))   # 48,51,54,...,72
PICO_OBJETIVO = 0.79                 # ~-2 dBFS (las fuentes C3/C5 CLIPAN)


def render(origen, destino, factor_pitch):
    """rubberband al factor pedido + normalizacion de pico a -2 dBFS (2 pasadas)."""
    import numpy as np
    filtros = f"rubberband=pitch={factor_pitch:.9f}" if abs(factor_pitch - 1.0) > 1e-6 else "anull"
    pcm = subprocess.run(["ffmpeg", "-v", "quiet", "-i", str(origen), "-af", filtros,
                          "-f", "f32le", "-ac", "1", "-ar", "44100", "-"],
                         capture_output=True, check=True).stdout
    x = np.frombuffer(pcm, dtype=np.float32)
    pico = float(np.abs(x).max()) or 1.0
    x = np.clip(x * (PICO_OBJETIVO / pico), -1.0, 1.0)
    subprocess.run(["ffmpeg", "-v", "quiet", "-y", "-f", "s16le", "-ar", "44100", "-ac", "1",
                    "-i", "-", str(destino)],
                   input=(x * 32767).astype("<i2").tobytes(), check=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--escribir", action="store_true")
    args = parser.parse_args()
    entradas = []
    for objetivo in OBJETIVOS:
        raiz = min(FUENTES, key=lambda r: (abs(objetivo - r), r))
        archivo, desvio_cents = FUENTES[raiz]
        destino = f"fm-piano_{objetivo}.flac"
        # pitch total = transposicion a la zona + correccion del desvio de la fuente
        factor = 2 ** ((objetivo - raiz) / 12) * 2 ** (-desvio_cents / 1200)
        if args.escribir:
            render(BANCO / archivo, BANCO / destino, factor)
        print(f"  {objetivo}: {archivo} {objetivo - raiz:+d} st {-desvio_cents:+d} cents -> {destino}")
        entradas.append({"file": f"assets/multisamples/ready-lite/fm-piano/{destino}",
                         "midi": objetivo, "velLow": 1, "velHigh": 127})
    for i, e in enumerate(entradas):
        e["midiHigh"] = (entradas[i + 1]["midi"] - 1) if i < len(entradas) - 1 else e["midi"] + 6
    if args.escribir:
        MANIFEST.write_text(json.dumps({
            "name": "FM Piano (DX7)",
            "__nota": "Densificado 2026-08-07: zonas cada 3 st via rubberband (pitch sin tocar "
                      "duracion) desde las 3 muestras originales. Ver densify-fm-piano.py.",
            "rootMidi": 60,
            "velocityLayers": False,
            "files": entradas,
        }, indent=2) + "\n")
        print("manifest escrito:", MANIFEST.name)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
