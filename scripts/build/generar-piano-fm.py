#!/usr/bin/env python3
"""
PIANO FM — el piano eléctrico de síntesis FM, fabricado offline como banco propio (2026-12-27).
============================================================================
Por qué: el banco `fm-piano` eran TRES muestras de freewavesamples.com (un DX7 en do3 y do5 y un ESQ-1 en do4)
estiradas a nueve zonas. Su licencia deja alojarlas en una web pero no ofrecerlas «para descarga», y el usuario
no quiere ningún banco que estorbe el día que Ravero cobre («sin perder nada de calidad, como mucho ganarla»).
Un piano FM es una fórmula, no una grabación: se calcula.

QUÉ GANA frente al banco que sustituye:
  · cada nota se calcula a su altura (una cada 2 semitonos): ya no hay notas estiradas hasta 6 semitonos;
  · el timbre cambia de forma continua a lo largo del teclado: antes había dos saltos de instrumento
    (en la3 pasaba del DX7 al ESQ-1 y en do5 volvía al DX7);
  · tres capas por fuerza: un golpe flojo es más apagado y uno fuerte más brillante (antes, una sola capa);
  · estéreo suave: la voz afinada al centro y una voz desafinada ±1,6 cents, más baja, a cada lado (antes, mono).

EL MODELO (por nota): modulación de fase.
  · CUERPO: una portadora con tres moduladoras en razón 1, 2 y 3 cuyo índice cae en unas décimas de segundo
    hasta un suelo: el ataque es brillante y la nota se queda redonda, que es lo que hace sonar «a piano
    eléctrico» a la FM. La fuerza escala el índice.
  · PÚA: una portadora con moduladora en razón 14, corta: el «tin» metálico del martillo.
  · ENVOLVENTE: ataque de 1,5 ms y caída en dos tramos (rápido + cola lenta).
Los once parámetros están dados en notas ancla y se interpolan por semitono: el timbre se ajustó en do3, do4 y do5
(en las demás anclas ya va interpolado) y la caída en siete notas de fa#3 a do5. Se afinaron
midiendo el banco anterior: el timbre, con evolución diferencial sobre la tabla de armónicos en nueve instantes
(relativa al armónico más fuerte de cada uno); la caída, sobre su curva de nivel alisada por encima del batido; el banco anterior no entra en el audio: aquí solo hay senos.

SALIDA: assets/multisamples/ready-lite/piano-fm/<midi>-<nota>-<capa>.flac (capas P/M/F), de MIDI 42 a 84 cada
2 semitonos, 44,1 kHz, 16 bit, estéreo, 6 s, + assets/multisamples/piano-fm-manifest.json y SOURCE.txt.
Nivel: el RMS del primer segundo de cada nota es el de la zona del banco anterior que la cubría (tabla
NIVEL_POR_ZONA, medida una vez), igual en las tres capas: la capa cambia el timbre, el volumen lo pone el motor
con la velocidad, como hasta ahora. Determinista. Sin material de terceros.

Uso: ~/.local/share/mesa-oido/.venv/bin/python scripts/build/generar-piano-fm.py
"""
import json
from pathlib import Path

import numpy as np
import soundfile

REPO = Path(__file__).resolve().parents[2]
SALIDA = REPO / "assets" / "multisamples" / "ready-lite" / "piano-fm"
MANIFEST = REPO / "assets" / "multisamples" / "piano-fm-manifest.json"
FRECUENCIA = 44100
DURACION_S = 6.0
NOTAS = list(range(42, 85, 2))
NOMBRES = ["C", "Cs", "D", "Ds", "E", "F", "Fs", "G", "Gs", "A", "As", "B"]
DESAFINACION_CENTS = 1.6   # de cada voz lateral respecto al centro: un batido de ~0,1-0,5 Hz, el coro lento del piano eléctrico
NIVEL_DEL_CORO = 0.3

# Capa → (rango de velocidad, fuerza). La M es el timbre de referencia y cubre casi todo lo que el motor toca.
CAPAS = {
    "P": ((1, 58), 0.5),
    "M": ((59, 108), 1.0),
    "F": ((109, 127), 1.3),
}

# indice1, indice2, indice3, suelo_indice, tau_indice, nivel_pua, indice_pua, tau_pua, tau_rapida, tau_lenta, mezcla_lenta
ANCLAS = {
    48: [2.1258, 0.3722, 0.0056, 0.4146, 0.3327, 0.3924, 0.2295, 0.2817, 2.4861, 2.486, 0.3154],
    54: [1.7131, 0.4073, 0.0693, 0.2689, 0.7451, 0.2381, 0.2147, 0.2629, 2.4718, 2.4719, 0.6245],
    57: [1.5068, 0.4248, 0.1012, 0.1961, 0.9513, 0.161, 0.2074, 0.2535, 1.503, 2.0, 0.01],
    60: [1.3004, 0.4424, 0.1331, 0.1232, 1.1575, 0.0838, 0.2, 0.2441, 1.5035, 2.0, 0.01],
    66: [1.4962, 0.5441, 0.2026, 0.0716, 1.2148, 0.2919, 0.2, 0.255, 1.4959, 2.0, 0.01],
    69: [1.5942, 0.5949, 0.2374, 0.0458, 1.2435, 0.396, 0.2, 0.2605, 1.5784, 2.0, 0.01],
    72: [1.6921, 0.6457, 0.2722, 0.02, 1.2722, 0.5, 0.2, 0.2659, 1.6662, 2.0, 0.01],
}

# RMS del primer segundo de cada zona del banco anterior (midi de la zona → valor), para no mover la mezcla.
NIVEL_POR_ZONA = {
    48: 0.3217,
    51: 0.3238,
    54: 0.3203,
    57: 0.2801,
    60: 0.2743,
    63: 0.2637,
    66: 0.2655,
    69: 0.2810,
    72: 0.2749,
}


def parametros_de(midi):
    """Interpola los once parámetros entre las notas ancla; fuera de ellas, la ancla del extremo."""
    anclas = sorted(ANCLAS)
    if midi <= anclas[0]:
        return np.array(ANCLAS[anclas[0]])
    if midi >= anclas[-1]:
        return np.array(ANCLAS[anclas[-1]])
    for grave, aguda in zip(anclas, anclas[1:]):
        if grave <= midi <= aguda:
            mezcla = (midi - grave) / (aguda - grave)
            return (1 - mezcla) * np.array(ANCLAS[grave]) + mezcla * np.array(ANCLAS[aguda])


def nivel_de(midi):
    zonas = sorted(NIVEL_POR_ZONA)
    return float(np.interp(midi, zonas, [NIVEL_POR_ZONA[zona] for zona in zonas]))


def voz(frecuencia_nota, parametros, fuerza):
    indice1, indice2, indice3, suelo, tau_indice, nivel_pua, indice_pua, tau_pua, tau_rapida, tau_lenta, mezcla = parametros
    tiempo = np.arange(int(DURACION_S * FRECUENCIA)) / FRECUENCIA
    fase = 2 * np.pi * frecuencia_nota * tiempo
    caida = (suelo + (1 - suelo) * np.exp(-tiempo / tau_indice)) * (0.55 + 0.45 * fuerza)
    cuerpo = np.sin(fase + indice1 * caida * np.sin(fase) + indice2 * caida * np.sin(2 * fase) + indice3 * caida * np.sin(3 * fase))
    # La púa lleva armónicos hasta 15×f: por encima de sol5 se apaga para que no pase de la mitad del muestreo.
    techo = np.clip((FRECUENCIA * 0.45 - 16 * frecuencia_nota) / (FRECUENCIA * 0.1), 0.0, 1.0)
    pua = techo * nivel_pua * min(fuerza, 1.15) * np.exp(-tiempo / tau_pua) * np.sin(fase + indice_pua * np.exp(-tiempo / (tau_pua * 0.6)) * np.sin(14 * fase))
    ataque = 1 - np.exp(-tiempo / 0.0015)
    amplitud = ataque * ((1 - mezcla) * np.exp(-tiempo / tau_rapida) + mezcla * np.exp(-tiempo / tau_lenta))
    return (cuerpo + pua) * amplitud


def generar_nota(midi, fuerza):
    frecuencia = 440.0 * 2 ** ((midi - 69) / 12)
    parametros = parametros_de(midi)
    centro = voz(frecuencia, parametros, fuerza)
    lados = [voz(frecuencia * 2 ** (signo * DESAFINACION_CENTS / 1200), parametros, fuerza) for signo in (-1.0, 1.0)]
    # La voz afinada va al centro y manda; cada lado suma, más baja, una voz desafinada hacia un lado distinto.
    # Así el coro abre el estéreo y, sumado a mono, el batido se queda en ±2 dB: con dos voces iguales la nota
    # desaparecía entera cada pocos segundos (medido: −37 dB a los 2 s en fa#4).
    return np.stack([centro + NIVEL_DEL_CORO * lados[0], centro + NIVEL_DEL_CORO * lados[1]], axis=1)


def main():
    SALIDA.mkdir(parents=True, exist_ok=True)
    entradas = []
    for indice_nota, midi in enumerate(NOTAS):
        nombre = f"{midi:03d}-{NOMBRES[midi % 12]}{midi // 12 - 1}"
        siguiente = NOTAS[indice_nota + 1] - 1 if indice_nota + 1 < len(NOTAS) else midi + 1
        for capa, ((vel_baja, vel_alta), fuerza) in CAPAS.items():
            audio = generar_nota(midi, fuerza)
            primer_segundo = audio[:FRECUENCIA].mean(axis=1)
            audio *= nivel_de(midi) / float(np.sqrt(np.mean(primer_segundo ** 2)) + 1e-12)
            pico = float(np.max(np.abs(audio)))
            if pico > 0.89:
                audio *= 0.89 / pico
            final = int(0.4 * FRECUENCIA)
            audio[-final:] *= np.linspace(1.0, 0.0, final)[:, None] ** 2
            archivo = SALIDA / f"{nombre}-{capa}.flac"
            soundfile.write(archivo, audio.astype(np.float32), FRECUENCIA, subtype="PCM_16")
            entradas.append({"file": str(archivo.relative_to(REPO)), "midi": midi, "midiHigh": siguiente, "velLow": vel_baja, "velHigh": vel_alta})
        print(f"  {nombre}")
    manifest = {
        "name": "Piano FM (sintetizado, mesa-mezclas)",
        "license": "Material propio de mesa-mezclas, sintetizado offline sin material de terceros (misma licencia que el proyecto)",
        "source": "scripts/build/generar-piano-fm.py — modulación de fase: cuerpo con tres moduladoras armónicas de índice decreciente + púa en razón 14; 2026-12-27",
        "__sustituye": "fm-piano (freewavesamples.com, 3 muestras estiradas a 9 zonas; hospedable pero no ofrecible para descarga)",
        "rootMidi": 60,
        "velocityLayers": True,
        "files": entradas,
    }
    MANIFEST.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    (SALIDA / "SOURCE.txt").write_text(
        "Piano FM sintetizado offline por scripts/build/generar-piano-fm.py (mesa-mezclas, misma licencia que el proyecto).\n"
        "Modulación de fase: cuerpo con tres moduladoras armónicas de índice decreciente + púa en razón 14; solo senos.\n"
        "Sin material de terceros. Regenerar: ~/.local/share/mesa-oido/.venv/bin/python scripts/build/generar-piano-fm.py\n",
        encoding="utf-8")
    print(f"{len(entradas)} muestras → {SALIDA.relative_to(REPO)}")


if __name__ == "__main__":
    main()
