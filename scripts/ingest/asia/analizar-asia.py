#!/usr/bin/env python3
"""Mide cada previa de asia-raw: duración, golpes, caída, f0 por dos métodos y pico espectral dominante.
Uso: analizar-asia.py <raiz-del-repo> <carpeta-asia-raw> [grupo ...]"""
import json, math, sys, importlib.util
from pathlib import Path
import numpy as np

REPO, RAIZ = Path(sys.argv[1]), Path(sys.argv[2])
GRUPOS = sys.argv[3:]

def cargar(nombre, ruta):
    especificacion = importlib.util.spec_from_file_location(nombre, ruta)
    modulo = importlib.util.module_from_spec(especificacion)
    especificacion.loader.exec_module(modulo)
    return modulo

altura = cargar("sp", REPO / "scripts/audit/sample-pitch.py")
altura_fina = cargar("spf", REPO / "scripts/audit/sample-pitch-fix.py")
FRECUENCIA_MUESTREO = altura.ANALYSIS_SAMPLE_RATE

def nombre_de_nota(midi):
    return ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"][int(midi) % 12] + str(int(midi) // 12 - 1)

def medir(ruta):
    audio = altura.decode_audio_mono(ruta)
    if audio is None or len(audio) == 0:
        return {"error": "no decodifica"}
    pico = float(np.max(np.abs(audio))) or 1e-9
    envolvente = np.convolve(np.abs(audio), np.ones(441) / 441, mode="same")
    umbral_ataque = pico * 10 ** (-30 / 20)
    inicio = int(np.argmax(envolvente > umbral_ataque))
    maximo = int(np.argmax(envolvente))
    por_encima = np.where(envolvente > pico * 10 ** (-40 / 20))[0]
    final = int(por_encima[-1]) if len(por_encima) else len(audio)
    # golpes: subidas bruscas de la envolvente en ventanas de 10 ms
    ventana = 441
    energia = np.array([np.sqrt(np.mean(audio[i:i + ventana] ** 2)) for i in range(0, len(audio) - ventana, ventana)])
    energia_db = 20 * np.log10(energia + 1e-9)
    subidas = np.where((energia_db[3:] - energia_db[:-3] > 12) & (energia_db[3:] > 20 * math.log10(pico) - 25))[0]
    golpes = []
    for indice in subidas:
        if not golpes or indice - golpes[-1] > 8:
            golpes.append(int(indice))
    tramo = audio[maximo:maximo + FRECUENCIA_MUESTREO // 2] if maximo + 4096 < len(audio) else audio
    f0_espectral = altura.estimate_fundamental_hz(tramo)
    f0_autocorrelacion = altura_fina.autocorr_f0_near(tramo, f0_espectral) if f0_espectral else None
    espectro = np.abs(np.fft.rfft(tramo[:65536] * np.hanning(min(len(tramo), 65536))))
    frecuencias = np.fft.rfftfreq(min(len(tramo), 65536), 1 / FRECUENCIA_MUESTREO)
    espectro[frecuencias < 40] = 0
    pico_dominante = float(frecuencias[int(np.argmax(espectro))])
    resultado = {
        "dur": round(len(audio) / FRECUENCIA_MUESTREO, 2), "inicio": round(inicio / FRECUENCIA_MUESTREO, 3),
        "cola": round((final - maximo) / FRECUENCIA_MUESTREO, 2), "golpes": len(golpes),
        "rms_db": round(float(20 * np.log10(np.sqrt(np.mean(audio ** 2)) + 1e-9)), 1),
        "pico_dom_hz": round(pico_dominante, 1),
    }
    if f0_espectral:
        midi = 69 + 12 * math.log2(f0_espectral / 440)
        resultado["f0"] = round(f0_espectral, 1)
        resultado["nota"] = nombre_de_nota(round(midi)) + f"{(midi - round(midi)) * 100:+.0f}c"
        if f0_autocorrelacion:
            resultado["acuerdo_c"] = round(altura_fina.cents_between(f0_autocorrelacion, f0_espectral))
    midi_dominante = 69 + 12 * math.log2(pico_dominante / 440) if pico_dominante > 0 else 0
    # parcial SOSTENIDO: en un metalófono la nota es la línea que queda cuando se apagan los parciales altos
    tramo_tardio = audio[maximo + FRECUENCIA_MUESTREO // 2: maximo + FRECUENCIA_MUESTREO * 3]
    if len(tramo_tardio) > 8192:
        espectro_tardio = np.abs(np.fft.rfft(tramo_tardio * np.hanning(len(tramo_tardio))))
        frecuencias_tardias = np.fft.rfftfreq(len(tramo_tardio), 1 / FRECUENCIA_MUESTREO)
        espectro_tardio[frecuencias_tardias < 40] = 0
        sostenido = float(frecuencias_tardias[int(np.argmax(espectro_tardio))])
        midi_sostenido = 69 + 12 * math.log2(sostenido / 440)
        resultado["sost_hz"] = round(sostenido, 1)
        resultado["nota_sost"] = nombre_de_nota(round(midi_sostenido)) + f"{(midi_sostenido - round(midi_sostenido)) * 100:+.0f}c"
    resultado["nota_dom"] = nombre_de_nota(round(midi_dominante)) + f"{(midi_dominante - round(midi_dominante)) * 100:+.0f}c"
    return resultado

informe = {}
for carpeta in sorted(p for p in RAIZ.iterdir() if p.is_dir() and (not GRUPOS or p.name in GRUPOS)):
    print(f"\n### {carpeta.name}")
    for archivo in sorted(carpeta.glob("*.mp3")):
        medida = medir(archivo)
        informe[f"{carpeta.name}/{archivo.name}"] = medida
        print(f"{archivo.name[:48]:48} " + " ".join(f"{k}={v}" for k, v in medida.items()))
(RAIZ / "analisis.json").write_text(json.dumps(informe, ensure_ascii=False, indent=1))
