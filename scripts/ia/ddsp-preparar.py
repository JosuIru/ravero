#!/usr/bin/env python3
"""IA · DDSP, paso 1: de cada clip de violín real, su tono y su intensidad cuadro a cuadro.

F3 de docs/PLAN-IA-2026-11-09.md (violín neuronal). Un modelo DDSP no aprende «violín» de la
onda: aprende a convertir dos curvas que Ravero YA calcula nota a nota —altura (f0) y nivel
(loudness)— en el sonido de un violín de verdad. Aquí se sacan esas dos curvas de las
grabaciones reales (Medley-solos-DB, clase «violin», CC BY 4.0) para que el modelo aprenda la
correspondencia; después, la misma extracción sobre un bounce del violín de Ravero da el
«Ravero compone, la red pone el sonido».

Por qué así:
  · f0 con CREPE (torchcrepe, modelo completo, en la GPU): el pitch tracker más robusto a
    vibrato y ataques de arco; pyin confunde la octava en los armónicos del violín.
  · loudness en dB con ponderación A, media por cuadro: es la medida del paper de DDSP y lo
    que hace que el modelo aprenda «cuánto suena» independiente del timbre.
  · 16 kHz en el PILOTO (--sr): el estándar de DDSP, cuatro veces más barato que 44,1 k, y la
    pregunta del piloto es «¿suena a arco?», no «¿tiene aire por encima de 8 kHz?». Si sale
    bien, se reentrena a 32 o 44,1 k (memoria: en PC capaz, máxima calidad).
  · 250 cuadros/s (hop 64 a 16 kHz): resolución de un vibrato de 6 Hz con 40 puntos por ciclo.

Salida: ~/.local/share/mesa-ia/datos/ddsp-violin/<sr>/<uuid>.npz (audio int16, f0, periodicidad,
loudness) + indice.json (clips, canción de origen, media y desviación de la loudness).
Uso: ddsp-preparar.py [--sr 16000] [--instrumento 7]
"""
import argparse
import csv
import json
from pathlib import Path

import numpy as np
import soundfile as sf
import torch
import torchaudio.functional as funciones_audio
import torchcrepe

BASE = Path.home() / ".local/share/mesa-ia"
MEDLEY = BASE / "datos/medley-solos"
DISPOSITIVO = "cuda" if torch.cuda.is_available() else "cpu"
HOP = 64                      # cuadros de 4 ms a 16 kHz (250 Hz); escala con --sr
F0_MIN, F0_MAX = 150.0, 3000.0  # sol3 del violín es 196 Hz; arriba, la cuerda mi en posición alta
N_FFT_LOUDNESS = 2048


def ponderacion_a_db(frecuencias_hz):
    """Curva A (IEC 61672) en dB por bin: lo que el oído descuenta en graves y agudos extremos."""
    f2 = np.square(frecuencias_hz) + 1e-9
    razon = (12194.0 ** 2 * f2 ** 2) / ((f2 + 20.6 ** 2) * np.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194.0 ** 2))
    return 20 * np.log10(razon + 1e-20) + 2.0


def loudness_por_cuadro(audio, sr, hop):
    ventana = torch.hann_window(N_FFT_LOUDNESS, device=audio.device)
    espectro = torch.stft(audio, N_FFT_LOUDNESS, hop_length=hop, window=ventana, center=True, return_complex=True).abs().pow(2)
    frecuencias = np.linspace(0, sr / 2, espectro.shape[0])
    peso = torch.from_numpy(ponderacion_a_db(frecuencias)).float().to(audio.device).unsqueeze(1)
    potencia_db = 10 * torch.log10(espectro + 1e-10) + peso
    # Media en dB entre bins (como DDSP): un cuadro de silencio se va a −100 y la red aprende a callar.
    return potencia_db.mean(dim=0).clamp_min(-120.0)


def preparar(argumentos):
    sr = argumentos.sr
    hop = int(round(HOP * sr / 16000))
    destino = BASE / f"datos/ddsp-violin/{sr}"
    destino.mkdir(parents=True, exist_ok=True)
    filas = [fila for fila in csv.DictReader(open(MEDLEY / "metadata.csv")) if fila["instrument_id"] == str(argumentos.instrumento)]
    indice = {"sr": sr, "hop": hop, "clips": []}
    sumas = []
    for numero, fila in enumerate(filas):
        ruta = MEDLEY / "clips" / f"Medley-solos-DB_{fila['subset']}-{fila['instrument_id']}_{fila['uuid4']}.wav"
        salida = destino / f"{fila['uuid4']}.npz"
        if not ruta.exists():
            continue
        # --solo-indice: construir el índice con lo ya extraído (un piloto no necesita las 5 h de Medley:
        # CREPE a 4 clips/s tardaría 4 h en todo; con ~2000 clips, 100 min de violín, DDSP sobra).
        if argumentos.solo_indice and not salida.exists():
            continue
        if not salida.exists():
            audio, sr_origen = sf.read(ruta, dtype="float32", always_2d=True)
            mono = torch.from_numpy(audio.mean(axis=1)).to(DISPOSITIVO)
            if sr_origen != sr:
                mono = funciones_audio.resample(mono, sr_origen, sr)
            # Recorte a múltiplo del hop para que audio y cuadros casen sin padding en el entrenamiento.
            mono = mono[: (len(mono) // hop) * hop]
            with torch.no_grad():
                f0, periodicidad = torchcrepe.predict(mono.unsqueeze(0), sr, hop, F0_MIN, F0_MAX, model="full",
                                                      batch_size=2048, device=DISPOSITIVO, return_periodicity=True)
                # Mediana de 3 cuadros: quita los saltos de octava de un cuadro, respeta el vibrato.
                f0 = torchcrepe.filter.median(f0, 3)
                periodicidad = torchcrepe.filter.median(periodicidad, 3)
                loud = loudness_por_cuadro(mono, sr, hop)
            cuadros = min(f0.shape[-1], loud.shape[-1], len(mono) // hop)
            np.savez(salida, audio=(mono.cpu().numpy() * 32767).clip(-32768, 32767).astype(np.int16),
                     f0=f0[0, :cuadros].cpu().numpy().astype(np.float32),
                     periodicidad=periodicidad[0, :cuadros].cpu().numpy().astype(np.float32),
                     loudness=loud[:cuadros].cpu().numpy().astype(np.float32))
        datos = np.load(salida)
        sumas.append(datos["loudness"])
        indice["clips"].append({"archivo": salida.name, "cancion": fila["song_id"], "cuadros": int(len(datos["loudness"]))})
        if numero % 200 == 0:
            print(f"{numero}/{len(filas)}", flush=True)
    todas = np.concatenate(sumas)
    indice["loudness_media"] = float(todas.mean())
    indice["loudness_desviacion"] = float(todas.std())
    (destino / "indice.json").write_text(json.dumps(indice))
    print(f"{len(indice['clips'])} clips · loudness media {indice['loudness_media']:.1f} dB ± {indice['loudness_desviacion']:.1f} · {destino}")


if __name__ == "__main__":
    analizador = argparse.ArgumentParser()
    analizador.add_argument("--sr", type=int, default=16000)
    analizador.add_argument("--instrumento", type=int, default=7)  # 7 = violín en Medley-solos-DB
    analizador.add_argument("--solo-indice", action="store_true")
    preparar(analizador.parse_args())
