#!/usr/bin/env python3
"""
MÁQUINAS RÍTMICAS DE INDUSTRIAL — prensa, motor y robot oxidado, fabricados offline (2026-10-15).
============================================================================
El usuario, con un vídeo de una prensa hidráulica abierto: «es un sonido que me gustaría para industrial, como
un traqueteo» → «me gusta el sonido y el ritmo y la idea, pero no busco eso mismo» → «solo en algunas caras, y
otros ritmos tipo motor, prensa, robot oxidado».

LO MEDIDO EN LA PRENSA (30 s del vídeo, solo como inspiración: su audio no se usa, tiene derechos):
  · golpes cada ~320 ms (entre 300 y 450: un galope irregular), en ráfagas dentro de un ciclo de ~2,5 s;
  · el 58 % de la energía entre 80 y 500 Hz, resonancias en 223 y 469 Hz (cuerpo de metal, casi la octava),
    una banda aparte de 4-8 kHz (el chasquido y el siseo hidráulico) y casi nada entre 1 y 2 kHz: hueco;
  · nunca baja al silencio: 12,8 dB entre golpe y fondo.
Aquí se fabrica una familia PROPIA con ese carácter: los modos se sortean alrededor (no son 223/469 clavados),
cada máquina tiene su física y su ritmo lo escribe el motor (src/audio/maquinas-ritmicas.js).

PIEZAS (mono, 44,1 kHz, 16 bit, en assets/maquinas/, fuera de multisamples a propósito: la preparación del
deploy convierte y poda solo ahí):
  prensa-golpe-v{1,2,3}-{1,2}   golpe sordo (dos modos a ~la octava, caída de tono por la masa) + chasquido 4-8 kHz
  prensa-siseo-{1,2}            el hidráulico que suelta: ruido 2,5-6 kHz que crece y se va, con retumbe grave
  motor-golpe-v{1,2,3}-{1,2}    la explosión: thump grave con caída de tono + escape (ruido 300-900 Hz) + clic de biela
  robot-chirrido-{1..4}         servo con óxido: fricción stick-slip (pulsos irregulares) por tres resonancias que se mueven
  robot-golpe-v{1,2,3}-{1,2}    chapa oxidada: modos inarmónicos de placa + la pieza suelta que rebota dos o tres veces

La fuerza no es solo volumen: más fuerte = más brillo (chasquido, modos altos) y más caída de tono.
Determinista (semilla fija). Uso: ~/.local/share/mesa-oido/.venv/bin/python scripts/build/generar-maquinas.py
"""
from pathlib import Path

import numpy as np
import soundfile
from scipy.signal import butter, sosfilt

REPO = Path(__file__).resolve().parents[2]
SALIDA = REPO / "assets" / "maquinas"
FRECUENCIA = 44100
FUERZAS = {1: 0.45, 2: 0.75, 3: 1.0}


def tiempo(segundos):
    return np.arange(int(segundos * FRECUENCIA)) / FRECUENCIA


def banda(senal, baja, alta, orden=2):
    sos = butter(orden, [baja, alta], btype="bandpass", fs=FRECUENCIA, output="sos")
    return sosfilt(sos, senal)


def paso_bajo(senal, corte, orden=2):
    return sosfilt(butter(orden, corte, btype="low", fs=FRECUENCIA, output="sos"), senal)


def modo(t, frecuencia, caida, fase=0.0, deriva=0.0):
    """Un modo de vibración: seno amortiguado, con una caída de tono opcional al principio (la masa que se asienta)."""
    frecuencias = frecuencia * (1 + deriva * np.exp(-t / 0.03))
    return np.sin(2 * np.pi * np.cumsum(frecuencias) / FRECUENCIA + fase) * np.exp(-t / caida)


def normalizar(senal, pico=0.89):
    maximo = float(np.max(np.abs(senal))) or 1.0
    salida = senal * (pico / maximo)
    final = int(0.004 * FRECUENCIA)
    salida[-final:] *= np.linspace(1.0, 0.0, final)
    return salida


def prensa_golpe(fuerza, generador):
    t = tiempo(0.95)
    grave = generador.uniform(205, 240)          # alrededor de lo medido, nunca el mismo número
    octava = grave * generador.uniform(2.03, 2.14)
    cuerpo = (modo(t, grave, 0.16 + 0.14 * fuerza, deriva=0.10 * fuerza)
              + 0.55 * modo(t, octava, 0.10 + 0.08 * fuerza, fase=1.1, deriva=0.06 * fuerza)
              + 0.18 * modo(t, grave * 3.9, 0.05, fase=0.4))
    ruido = generador.standard_normal(len(t))
    thud = paso_bajo(ruido, 180) * np.exp(-t / 0.035) * 2.2
    chasquido = banda(ruido, 4200, 7800) * np.exp(-t / (0.012 + 0.018 * fuerza)) * (0.35 + 0.9 * fuerza)
    return normalizar(cuerpo + thud + chasquido) * (0.55 + 0.45 * fuerza)


def prensa_siseo(generador):
    t = tiempo(0.9)
    envolvente = np.minimum(1.0, t / 0.12) * np.exp(-np.maximum(0.0, t - 0.12) / 0.28)
    ruido = generador.standard_normal(len(t))
    siseo = banda(ruido, 2500, 6000) * envolvente
    retumbe = paso_bajo(ruido, 90) * envolvente * 1.6
    return normalizar(siseo + retumbe) * 0.6


def motor_golpe(fuerza, generador):
    t = tiempo(0.28)
    fundamental = generador.uniform(62, 78)
    thump = modo(t, fundamental, 0.05 + 0.03 * fuerza, deriva=0.6 * fuerza)
    ruido = generador.standard_normal(len(t))
    escape = banda(ruido, 300, 900) * np.exp(-t / (0.025 + 0.02 * fuerza)) * (0.5 + 0.6 * fuerza)
    biela = banda(ruido, 2500, 4000) * np.exp(-t / 0.004) * 0.4 * fuerza
    return normalizar(1.4 * thump + escape + biela) * (0.55 + 0.45 * fuerza)


def robot_chirrido(generador):
    duracion = generador.uniform(0.22, 0.48)
    t = tiempo(duracion)
    # Fricción stick-slip: pulsos a un ritmo que se atasca y se suelta (40-90 por segundo, irregular).
    excitacion = np.zeros(len(t))
    instante = 0.0
    while instante < duracion:
        indice = int(instante * FRECUENCIA)
        if indice < len(t):
            excitacion[indice] = generador.uniform(0.5, 1.0)
        instante += 1.0 / generador.uniform(40, 90)
    glide = 1 + 0.35 * np.sin(np.pi * t / duracion) * generador.choice([-1, 1])
    salida = np.zeros(len(t))
    for centro, peso in ((720, 1.0), (1180, 0.8), (1950, 0.5)):
        resonador = np.zeros(len(t))
        # Resonador de dos polos cuya frecuencia se mueve con el glide (el servo que cambia de esfuerzo).
        r = 0.9975
        y1 = y2 = 0.0
        for i in range(len(t)):
            w = 2 * np.pi * centro * glide[i] / FRECUENCIA
            y = excitacion[i] + 2 * r * np.cos(w) * y1 - r * r * y2
            resonador[i] = y
            y2, y1 = y1, y
        salida += peso * resonador
    envolvente = np.minimum(1.0, t / 0.02) * np.minimum(1.0, (duracion - t) / 0.06)
    return normalizar(salida * envolvente) * 0.5


def robot_golpe(fuerza, generador):
    t = tiempo(0.7)
    base = generador.uniform(280, 340)
    cuerpo = np.zeros(len(t))
    # Placa: modos inarmónicos (1 · 2,32 · 4,25 · 6,63 · 9,2), los altos más cortos y más fuertes si se golpea fuerte.
    for indice, (razon, caida) in enumerate(((1.0, 0.30), (2.32, 0.20), (4.25, 0.12), (6.63, 0.07), (9.2, 0.04))):
        peso = (0.8 ** indice) * (0.6 + 0.6 * fuerza if indice >= 2 else 1.0)
        cuerpo += peso * modo(t, base * razon * generador.uniform(0.985, 1.015), caida, fase=generador.uniform(0, 6.28))
    ruido = generador.standard_normal(len(t))
    golpe = banda(ruido, 1500, 5000) * np.exp(-t / 0.006) * (0.5 + 0.8 * fuerza)
    salida = cuerpo + golpe
    # La pieza suelta: rebota dos o tres veces, cada vez antes y más flojo (el óxido no la deja quieta).
    retraso, nivel = generador.uniform(0.035, 0.06), 0.45
    for _ in range(generador.integers(2, 4)):
        desde = int(retraso * FRECUENCIA)
        if desde >= len(t):
            break
        rebote = banda(generador.standard_normal(len(t) - desde), 900, 3500) * np.exp(-t[: len(t) - desde] / 0.01)
        salida[desde:] += nivel * rebote
        retraso += generador.uniform(0.02, 0.045)
        nivel *= 0.55
    return normalizar(salida) * (0.55 + 0.45 * fuerza)


def main():
    SALIDA.mkdir(parents=True, exist_ok=True)
    generador = np.random.default_rng(1015)
    piezas = {}
    for capa, fuerza in FUERZAS.items():
        for alternancia in (1, 2):
            piezas[f"prensa-golpe-v{capa}-{alternancia}"] = prensa_golpe(fuerza, generador)
            piezas[f"motor-golpe-v{capa}-{alternancia}"] = motor_golpe(fuerza, generador)
            piezas[f"robot-golpe-v{capa}-{alternancia}"] = robot_golpe(fuerza, generador)
    for alternancia in (1, 2):
        piezas[f"prensa-siseo-{alternancia}"] = prensa_siseo(generador)
    for alternancia in (1, 2, 3, 4):
        piezas[f"robot-chirrido-{alternancia}"] = robot_chirrido(generador)
    for nombre, audio in piezas.items():
        soundfile.write(SALIDA / f"{nombre}.wav", audio.astype(np.float32), FRECUENCIA, subtype="PCM_16")
    (SALIDA / "SOURCE.txt").write_text(
        "Máquinas rítmicas de industrial (prensa, motor, robot oxidado), sintetizadas offline por\n"
        "scripts/build/generar-maquinas.py (mesa-mezclas, misma licencia que el proyecto). Sin material de terceros:\n"
        "la prensa del vídeo que inspiró la idea solo se midió (ritmo, bandas, resonancias), no se usa.\n",
        encoding="utf-8")
    print(f"{len(piezas)} piezas en {SALIDA.relative_to(REPO)}")


if __name__ == "__main__":
    main()
