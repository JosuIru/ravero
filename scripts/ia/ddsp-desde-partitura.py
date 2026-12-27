#!/usr/bin/env python3
"""IA · DDSP desde la PARTITURA: el violín neuronal tocando las notas que Ravero escribió (2026-11-11).

El oído del 11-09 lo dejó claro: CREPE sobre el sampler de Ravero tiembla y «desafina»; con la altura de la
partitura «afina mejor, pero suena sintético». Aquí la entrada es la partitura de verdad: las notas del lead que
registró `__sampleTriggerLog` en el render (json de scripts/oido/renderizar.js con la sonda de notas), pasadas a
una curva de f0 por cuadro, con un vibrato de violinista (arranca tras el ataque, 5-6 Hz, pocos cents) para que
no suene a órgano. La sonoridad se toma del render del sampler (lo que Ravero quería de fuerte en cada instante)
y se recentra en la del modelo, como hace `ddsp-violin.py transferir --ajustar-nivel`.

Uso: python scripts/ia/ddsp-desde-partitura.py <render.json> <render.wav> <salida.wav> [--nombre violin-largo]
       [--vibrato-cents 12] [--vibrato-hz 5.5] [--portamento-ms 30]
"""
import argparse
import json
from pathlib import Path

import numpy as np
import soundfile as sf
import torch

import importlib.util


def cargar_vecino(nombre_de_archivo, nombre_de_modulo):
    espec = importlib.util.spec_from_file_location(nombre_de_modulo, Path(__file__).with_name(nombre_de_archivo))
    modulo = importlib.util.module_from_spec(espec)
    espec.loader.exec_module(modulo)
    return modulo


preparar = cargar_vecino("ddsp-preparar.py", "ddsp_preparar")
violin = cargar_vecino("ddsp-violin.py", "ddsp_violin")


def f0_de_la_partitura(notas, cuadros, sr, hop, vibrato_cents, vibrato_hz, portamento_ms):
    tiempos = np.arange(cuadros) * hop / sr
    f0 = np.zeros(cuadros, dtype=np.float32)
    ultima_hz = 440.0
    for nota in sorted(notas, key=lambda n: n["t"]):
        inicio, fin = nota["t"], nota["t"] + max(0.05, float(nota.get("d", 0.2)))
        hz = 440.0 * 2 ** ((float(nota["n"]) - 69) / 12)
        dentro = (tiempos >= inicio) & (tiempos < fin)
        if not dentro.any():
            continue
        t_rel = tiempos[dentro] - inicio
        # Portamento corto desde la nota anterior y vibrato que entra tras el ataque (un violinista no vibra el ataque).
        glisando = np.exp(-t_rel / max(1e-3, portamento_ms / 1000.0))
        curva = ultima_hz * glisando + hz * (1 - glisando)
        entrada_del_vibrato = np.clip((t_rel - 0.12) / 0.25, 0, 1)
        cents = vibrato_cents * entrada_del_vibrato * np.sin(2 * np.pi * vibrato_hz * t_rel)
        f0[dentro] = curva * 2 ** (cents / 1200)
        ultima_hz = hz
    # Donde no hay nota, la última altura (la sonoridad ya está a −120 dB y el modelo calla).
    for i in range(cuadros):
        if f0[i] <= 0:
            f0[i] = f0[i - 1] if i and f0[i - 1] > 0 else ultima_hz
    return f0


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("render_json"); parser.add_argument("render_wav"); parser.add_argument("salida")
    parser.add_argument("--nombre", default="violin-largo")
    parser.add_argument("--vibrato-cents", type=float, default=12.0)
    parser.add_argument("--vibrato-hz", type=float, default=5.5)
    parser.add_argument("--portamento-ms", type=float, default=30.0)
    argumentos = parser.parse_args()
    modelo, punto = violin.cargar_modelo(argumentos.nombre)
    sr, hop = punto["sr"], punto["hop"]
    datos = json.load(open(argumentos.render_json))
    notas = datos["sonda"]["resultado"]["valor"]["notas"]
    desde = float(datos.get("desde") or 0)
    # El render guardado empieza en `desde`; la sonda da tiempos de la canción entera.
    notas = [dict(n, t=n["t"] - desde) for n in notas if n["t"] - desde >= -0.05]
    audio, sr_origen = sf.read(argumentos.render_wav, dtype="float32", always_2d=True)
    mono = torch.from_numpy(audio.mean(axis=1))
    if sr_origen != sr:
        import torchaudio.functional as F
        mono = F.resample(mono, sr_origen, sr)
    mono = mono[: (len(mono) // hop) * hop]
    loud = preparar.loudness_por_cuadro(mono, sr, hop)
    cuadros = loud.shape[-1]
    f0 = torch.from_numpy(f0_de_la_partitura(notas, cuadros, sr, hop, argumentos.vibrato_cents, argumentos.vibrato_hz, argumentos.portamento_ms)).unsqueeze(0)
    loud = loud.unsqueeze(0).to(violin.DISPOSITIVO)
    f0 = f0.to(violin.DISPOSITIVO)
    suenan = loud > -80
    if suenan.any():
        loud = loud + (torch.as_tensor(modelo.loudness_media, device=loud.device) - loud[suenan].mean())
    with torch.no_grad():
        salida = modelo(f0, loud)[0].cpu().numpy()
    sf.write(argumentos.salida, salida, sr)
    print(f"{argumentos.salida}: {cuadros * hop / sr:.1f} s · {len(notas)} notas · f0 mediana {float(f0.median()):.0f} Hz · modelo {argumentos.nombre}")


if __name__ == "__main__":
    main()
