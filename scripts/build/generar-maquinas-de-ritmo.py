#!/usr/bin/env python3
"""
LAS MÁQUINAS DE RITMO — 808, 909, 707, 727, CR-78 y 606 sintetizadas OFFLINE (2026-11-23).

Por qué: el usuario pidió «explorar las Roland» y que el mando sea «nuestra Makina». La 808 y la 909 ya estaban
repartidas por el motor (presets sintéticos, el kit 909 de house), pero NO había una máquina entera que se pudiera
elegir —todas las piezas de un mismo aparato, con su carácter— y faltaban del todo:
  · la CR-78: la caja de ritmos frágil del synth-pop temprano (bombo que hace «bom», charles que es un «tic»,
    güiro, maracas, claves), para las caras íntimas que hoy suenan con una batería de verdad o con nada;
  · la 707: muestras digitales de pocos bits —caja seca, palmada brillante, cencerro— la del italo y el primer
    house de Chicago;
  · la 727: la percusión latina de la misma familia (bongós, congas, timbal, agogó, cabasa).
Nada de material de terceros: cada pieza es un modelo propio del circuito o del proceso (osciladores cuadrados
desafinados del charles analógico, puente en T del bombo, ráfagas de la palmada; en las digitales, la muestra
pasada por un conversor de 6-8 bits y baja frecuencia, que es lo que les da el filo). Licencia del proyecto.

Salida: assets/multisamples/ready-lite/maquina-<id>/<pieza>-v<banda>-<rr>.wav (3 bandas de velocidad; 2
alternancias en las piezas del pulso, 1 en el resto), 44,1 kHz, 16 bit, MONO (una caja de ritmos es mono: el
paneo lo pone la mezcla) + manifest.json con lo que hay. Mismo esquema de nombres que los kits de real-drum-samples
para que el kit de la cara los use sin código de carga nuevo. Nivel: el golpe (primeros 50 ms) igualado al de la
pieza equivalente del kit de club (medido 11-23), así cambiar de máquina no mueve la mezcla. Determinista.

Uso: ~/.local/share/mesa-oido/.venv/bin/python scripts/build/generar-maquinas-de-ritmo.py
"""
import json
import os

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, fftconvolve

FRECUENCIA = 44100
RAIZ_DE_SALIDA = os.path.join(os.path.dirname(__file__), '..', '..', 'assets', 'multisamples', 'ready-lite')
azar = np.random.default_rng(1978)

# Nivel del golpe (RMS de los primeros 50 ms, dBFS) en la banda media, medido en drumkit-club y drumkit (11-23).
# Las piezas sin equivalente se colocan donde se sientan junto a esas: percusión de mano como un tom, la de
# sacudir como un charles.
NIVEL_DEL_GOLPE_DB = {
    'kick': -5.0, 'snare': -12.0, 'clap': -18.5, 'rimshot': -14.0, 'hihat': -21.9, 'hihat-open': -18.8,
    'ride': -18.6, 'crash': -20.3, 'tom-hi': -10.5, 'tom-lo': -10.5, 'conga': -12.0, 'bongo': -13.0,
    'cowbell': -17.0, 'claves': -18.0, 'maracas': -24.0, 'guiro': -22.0, 'tambourine': -21.0,
}
# La banda suave y la fuerte, alrededor de la media (dB). Un golpe flojo de máquina analógica no es solo más
# bajo: el circuito se dispara con menos tensión y suena más corto y oscuro (lo hace cada modelo con `fuerza`).
DESVIO_POR_BANDA_DB = {1: -6.0, 2: 0.0, 3: 2.5}
FUERZA_POR_BANDA = {1: 0.45, 2: 0.75, 3: 1.0}
PIEZAS_CON_DOS_ALTERNANCIAS = {'kick', 'snare', 'clap', 'hihat', 'hihat-open'}


# ── herramientas ───────────────────────────────────────────────────────────────────────────────────────────
def instantes(segundos):
    return np.arange(int(FRECUENCIA * segundos)) / FRECUENCIA


def caida(muestras, constante_s):
    return np.exp(-np.arange(muestras) / (FRECUENCIA * constante_s))


def filtro(tipo, corte, orden=2, corte_alto=None):
    if tipo == 'banda':
        return butter(orden, [corte, corte_alto], btype='bandpass', fs=FRECUENCIA, output='sos')
    return butter(orden, corte, btype=tipo, fs=FRECUENCIA, output='sos')


def ruido(muestras):
    return azar.standard_normal(muestras)


def saturar(senal, empuje):
    return np.tanh(senal * (1 + empuje)) / np.tanh(1 + empuje)


def cuadrada(frecuencia, tiempos, fase=0.0):
    return np.sign(np.sin(2 * np.pi * frecuencia * tiempos + fase))


def seno_con_barrido(tiempos, frecuencia_final, frecuencia_inicial, constante_barrido_s):
    """Seno cuyo tono cae exponencialmente: el «bom» de un bombo analógico (el puente en T que se dispara)."""
    fase = 2 * np.pi * (frecuencia_final * tiempos
                        + (frecuencia_inicial - frecuencia_final) * constante_barrido_s * (1 - np.exp(-tiempos / constante_barrido_s)))
    return np.sin(fase)


def sala_corta(senal, segundos, mezcla, paso_alto=400.0, paso_bajo=7000.0):
    """Cola de sala corta por convolución con ruido: la palmada de una máquina no es seca del todo."""
    muestras = int(FRECUENCIA * segundos)
    respuesta = ruido(muestras) * caida(muestras, segundos / 6.9)
    respuesta = sosfilt(filtro('high', paso_alto), respuesta)
    respuesta = sosfilt(filtro('low', paso_bajo), respuesta)
    respuesta /= np.abs(respuesta).sum() / 30 + 1e-9
    mojada = fftconvolve(senal, respuesta)[: len(senal) + muestras]
    seca = np.zeros(len(mojada))
    seca[: len(senal)] = senal
    return seca * (1 - mezcla) + mojada * mezcla


def conversor_digital(senal, bits, frecuencia_de_muestreo):
    """La muestra de una 707/727: se guardó a pocos bits y a baja frecuencia. Se baja de frecuencia SIN filtrar
    (las imágenes de la retención son parte del filo), se cuantiza, y el filtro de salida suaviza un poco."""
    paso = FRECUENCIA / frecuencia_de_muestreo
    indices = (np.floor(np.arange(len(senal)) / paso) * paso).astype(int)
    retenida = senal[np.clip(indices, 0, len(senal) - 1)]
    niveles = 2 ** (bits - 1)
    cuantizada = np.round(retenida * niveles) / niveles
    return sosfilt(filtro('low', min(frecuencia_de_muestreo * 0.62, 18000), 2), cuantizada)


def metal_analogico(tiempos, frecuencias, paso_banda=(6500, 11000)):
    """Seis osciladores cuadrados desafinados sumados y pasados por banda: el charles y los platos de las
    máquinas analógicas (la suma no tiene tono: es un ruido metálico con estructura)."""
    suma = np.zeros(len(tiempos))
    for indice, frecuencia in enumerate(frecuencias):
        suma += cuadrada(frecuencia, tiempos, fase=indice * 0.9)
    suma /= len(frecuencias)
    return sosfilt(filtro('banda', paso_banda[0], 4, paso_banda[1]), suma)


def ajustar_nivel(senal, pieza, banda):
    """Golpe (50 ms) al nivel de la pieza equivalente del kit de club, con el desvío de la banda."""
    objetivo_db = NIVEL_DEL_GOLPE_DB[pieza] + DESVIO_POR_BANDA_DB[banda]
    golpe = senal[: int(FRECUENCIA * 0.05)]
    actual = np.sqrt(np.mean(golpe ** 2)) + 1e-12
    ajustada = senal * (10 ** (objetivo_db / 20) / actual)
    pico = np.max(np.abs(ajustada))
    if pico > 0.97:   # nunca recortar: si el golpe pide más de lo que cabe, se queda en el techo
        ajustada *= 0.97 / pico
    return ajustada


# ── TR-808 ─────────────────────────────────────────────────────────────────────────────────────────────────
# Las frecuencias de los seis osciladores del charles y el cencerro son las del circuito publicado.
OSCILADORES_808 = [205.3, 304.4, 369.6, 522.7, 540.0, 800.0]


def r808_kick(fuerza, alternancia):
    tiempos = instantes(0.55 + 0.75 * fuerza)
    cuerpo = seno_con_barrido(tiempos, 49 + alternancia, 110 + 40 * fuerza, 0.012)
    cola = caida(len(tiempos), 0.18 + 0.32 * fuerza)
    chasquido = sosfilt(filtro('banda', 800, 2, 3000), ruido(len(tiempos))) * caida(len(tiempos), 0.0015) * 0.25 * fuerza
    return saturar(cuerpo * cola + chasquido, 0.25 + 0.4 * fuerza)


def r808_snare(fuerza, alternancia):
    tiempos = instantes(0.32)
    tonos = (np.sin(2 * np.pi * (238 + 3 * alternancia) * tiempos) * caida(len(tiempos), 0.04)
             + 0.6 * np.sin(2 * np.pi * 476 * tiempos) * caida(len(tiempos), 0.025))
    # El «snappy» es ruido por paso alto, pero el de la máquina no pasa de ~9 kHz (sin el paso bajo salía a 11 k de
    # centroide: una caja de siseo, no la de la 808).
    chispa = sosfilt(filtro('banda', 1800, 2, 9000), ruido(len(tiempos))) * caida(len(tiempos), 0.035 + 0.04 * fuerza)
    return tonos * (0.9 - 0.25 * fuerza) + chispa * (0.4 + 0.6 * fuerza)


def r808_clap(fuerza, alternancia):
    tiempos = instantes(0.42)
    senal = np.zeros(len(tiempos))
    for rafaga in range(4):
        inicio = int(FRECUENCIA * (0.0105 * rafaga + 0.0008 * alternancia * rafaga))
        largo = len(tiempos) - inicio
        constante = 0.006 if rafaga < 3 else 0.09 + 0.05 * fuerza
        senal[inicio:] += sosfilt(filtro('banda', 750, 2, 1600), ruido(largo)) * caida(largo, constante)
    return senal


def r808_rimshot(fuerza, alternancia):
    tiempos = instantes(0.06)
    senal = np.sin(2 * np.pi * 1667 * tiempos) + 0.8 * np.sin(2 * np.pi * 455 * tiempos)
    return sosfilt(filtro('high', 300, 2), saturar(senal * caida(len(tiempos), 0.008), 1.5))


def r808_hat(fuerza, alternancia, abierto):
    tiempos = instantes(0.7 if abierto else 0.12)
    senal = metal_analogico(tiempos, [frecuencia * (1 + 0.002 * alternancia) for frecuencia in OSCILADORES_808])
    constante = (0.16 + 0.12 * fuerza) if abierto else (0.012 + 0.012 * fuerza)
    return senal * caida(len(tiempos), constante)


def r808_cymbal(fuerza, alternancia):
    tiempos = instantes(1.8)
    grave = metal_analogico(tiempos, OSCILADORES_808, (3000, 7000)) * caida(len(tiempos), 0.35)
    agudo = metal_analogico(tiempos, OSCILADORES_808, (7000, 13000)) * caida(len(tiempos), 0.5 + 0.4 * fuerza)
    return grave * 0.5 + agudo


def r808_cowbell(fuerza, alternancia):
    tiempos = instantes(0.45)
    senal = cuadrada(540, tiempos) + cuadrada(800, tiempos)
    senal = sosfilt(filtro('banda', 700, 2, 4200), senal)
    # dos tramos: un golpe corto y una cola larga, como el circuito
    envolvente = 0.6 * caida(len(tiempos), 0.012) + 0.4 * caida(len(tiempos), 0.09 + 0.05 * fuerza)
    return senal * envolvente


def r808_tom(frecuencia):
    def tom(fuerza, alternancia):
        tiempos = instantes(0.5)
        cuerpo = seno_con_barrido(tiempos, frecuencia, frecuencia * 1.35, 0.03) * caida(len(tiempos), 0.12 + 0.12 * fuerza)
        ruidito = sosfilt(filtro('banda', frecuencia * 2, 2, frecuencia * 8), ruido(len(tiempos))) * caida(len(tiempos), 0.02) * 0.15
        return cuerpo + ruidito
    return tom


def r808_conga(frecuencia):
    def conga(fuerza, alternancia):
        tiempos = instantes(0.3)
        return seno_con_barrido(tiempos, frecuencia, frecuencia * 1.15, 0.01) * caida(len(tiempos), 0.06 + 0.04 * fuerza)
    return conga


def r808_claves(fuerza, alternancia):
    tiempos = instantes(0.08)
    return np.sin(2 * np.pi * 2500 * tiempos) * caida(len(tiempos), 0.012)


def r808_maracas(fuerza, alternancia):
    tiempos = instantes(0.07)
    return sosfilt(filtro('high', 5000, 4), ruido(len(tiempos))) * caida(len(tiempos), 0.012 + 0.008 * fuerza)


# ── TR-909 ─────────────────────────────────────────────────────────────────────────────────────────────────
# Analógica en bombo, caja y toms; los charles y platos de la de verdad son muestras de 6 bits en ROM.
def r909_kick(fuerza, alternancia):
    tiempos = instantes(0.4 + 0.3 * fuerza)
    cuerpo = seno_con_barrido(tiempos, 52 + alternancia, 230 + 60 * fuerza, 0.008)
    cola = caida(len(tiempos), 0.11 + 0.14 * fuerza)
    golpe = sosfilt(filtro('banda', 1500, 2, 7000), ruido(len(tiempos))) * caida(len(tiempos), 0.003) * (0.4 + 0.5 * fuerza)
    return saturar(cuerpo * cola + golpe, 0.9 + 0.8 * fuerza)


def r909_snare(fuerza, alternancia):
    tiempos = instantes(0.3)
    tonos = (seno_con_barrido(tiempos, 182 + 4 * alternancia, 260, 0.01) * caida(len(tiempos), 0.05)
             + 0.5 * np.sin(2 * np.pi * 330 * tiempos) * caida(len(tiempos), 0.03))
    chispa = sosfilt(filtro('banda', 1200, 2, 9000), ruido(len(tiempos))) * caida(len(tiempos), 0.06 + 0.05 * fuerza)
    return saturar(tonos * 0.65 + chispa * (0.5 + 0.5 * fuerza), 0.35)


def r909_clap(fuerza, alternancia):
    tiempos = instantes(0.5)
    senal = np.zeros(len(tiempos))
    for rafaga in range(4):
        inicio = int(FRECUENCIA * (0.009 * rafaga + 0.0006 * alternancia * rafaga))
        largo = len(tiempos) - inicio
        constante = 0.005 if rafaga < 3 else 0.11 + 0.06 * fuerza
        senal[inicio:] += sosfilt(filtro('banda', 900, 2, 2600), ruido(largo)) * caida(largo, constante)
    return sala_corta(senal, 0.35, 0.18, 600, 8000)


def r909_rimshot(fuerza, alternancia):
    tiempos = instantes(0.05)
    senal = np.sin(2 * np.pi * 1100 * tiempos) + 0.7 * np.sin(2 * np.pi * 480 * tiempos) + 0.3 * ruido(len(tiempos))
    return conversor_digital(sosfilt(filtro('high', 400), senal * caida(len(tiempos), 0.006)), 8, 32000)


def r909_hat(fuerza, alternancia, abierto):
    tiempos = instantes(0.75 if abierto else 0.14)
    metal = metal_analogico(tiempos, [313, 397, 467, 571, 709, 919], (7000, 14000))
    brillo = sosfilt(filtro('high', 8000, 4), ruido(len(tiempos))) * 0.6
    constante = (0.15 + 0.12 * fuerza) if abierto else (0.016 + 0.014 * fuerza)
    return conversor_digital((metal + brillo) * caida(len(tiempos), constante), 6, 32000)


def r909_platillo(largo_s, constante_s, banda):
    def platillo(fuerza, alternancia):
        tiempos = instantes(largo_s)
        metal = metal_analogico(tiempos, [287, 411, 523, 647, 781, 1013], banda)
        ruido_alto = sosfilt(filtro('banda', banda[0], 2, banda[1]), ruido(len(tiempos))) * 0.8
        return conversor_digital((metal + ruido_alto) * caida(len(tiempos), constante_s * (0.7 + 0.3 * fuerza)), 6, 32000)
    return platillo


def r909_tom(frecuencia):
    def tom(fuerza, alternancia):
        tiempos = instantes(0.45)
        cuerpo = seno_con_barrido(tiempos, frecuencia, frecuencia * 1.6, 0.02) * caida(len(tiempos), 0.1 + 0.1 * fuerza)
        golpe = sosfilt(filtro('banda', 1000, 2, 5000), ruido(len(tiempos))) * caida(len(tiempos), 0.006) * 0.3
        return saturar(cuerpo + golpe, 0.4)
    return tom


# ── TR-707 (y la 727, su hermana latina) ───────────────────────────────────────────────────────────────────
# Toda muestra: se modela el golpe acústico/electrónico que se grabó y se pasa por el conversor de la época
# (8 bits y ~25 kHz). Más seca y más corta que la 909, con el brillo áspero de lo digital temprano.
def digital_707(senal):
    return conversor_digital(senal, 8, 25000)


def r707_kick(fuerza, alternancia):
    tiempos = instantes(0.32)
    cuerpo = seno_con_barrido(tiempos, 58 + alternancia, 170, 0.01) * caida(len(tiempos), 0.07 + 0.06 * fuerza)
    golpe = sosfilt(filtro('banda', 2000, 2, 6000), ruido(len(tiempos))) * caida(len(tiempos), 0.004) * 0.6
    return digital_707(saturar(cuerpo + golpe, 0.8))


def r707_snare(fuerza, alternancia):
    tiempos = instantes(0.25)
    tono = seno_con_barrido(tiempos, 200 + 5 * alternancia, 300, 0.008) * caida(len(tiempos), 0.035)
    chispa = sosfilt(filtro('banda', 2000, 2, 9000), ruido(len(tiempos))) * caida(len(tiempos), 0.05 + 0.03 * fuerza)
    return digital_707(sala_corta(tono * 0.5 + chispa, 0.12, 0.15, 800, 9000))


def r707_clap(fuerza, alternancia):
    tiempos = instantes(0.3)
    senal = np.zeros(len(tiempos))
    for rafaga in range(3):
        inicio = int(FRECUENCIA * (0.008 * rafaga + 0.0005 * alternancia))
        largo = len(tiempos) - inicio
        senal[inicio:] += sosfilt(filtro('banda', 1200, 2, 4500), ruido(largo)) * caida(largo, 0.004 if rafaga < 2 else 0.06)
    return digital_707(sala_corta(senal, 0.2, 0.2, 900, 9000))


def r707_rimshot(fuerza, alternancia):
    tiempos = instantes(0.04)
    return digital_707(sosfilt(filtro('banda', 700, 2, 5000), ruido(len(tiempos)) + np.sin(2 * np.pi * 1700 * tiempos))
                       * caida(len(tiempos), 0.005))


def r707_hat(fuerza, alternancia, abierto):
    tiempos = instantes(0.5 if abierto else 0.09)
    senal = sosfilt(filtro('high', 7000, 4), ruido(len(tiempos))) + 0.5 * metal_analogico(tiempos, [345, 431, 533, 677, 811, 1021], (8000, 14000))
    constante = (0.11 + 0.08 * fuerza) if abierto else (0.012 + 0.008 * fuerza)
    return digital_707(senal * caida(len(tiempos), constante))


def r707_cowbell(fuerza, alternancia):
    tiempos = instantes(0.3)
    senal = sosfilt(filtro('banda', 600, 2, 3500), np.sin(2 * np.pi * 562 * tiempos) + np.sin(2 * np.pi * 845 * tiempos)
                    + 0.3 * cuadrada(845, tiempos))
    return digital_707(senal * (0.5 * caida(len(tiempos), 0.01) + 0.5 * caida(len(tiempos), 0.07)))


def r707_tambourine(fuerza, alternancia):
    tiempos = instantes(0.3)
    sonajas = np.zeros(len(tiempos))
    for sonaja in range(5):
        inicio = int(FRECUENCIA * 0.004 * sonaja)
        sonajas[inicio:] += metal_analogico(tiempos[: len(tiempos) - inicio], [2900 + 211 * sonaja, 4100, 5300, 6700, 7900, 9100], (6000, 13000))
    return digital_707(sonajas * caida(len(tiempos), 0.06 + 0.03 * fuerza))


def r707_tom(frecuencia):
    def tom(fuerza, alternancia):
        tiempos = instantes(0.35)
        return digital_707(seno_con_barrido(tiempos, frecuencia, frecuencia * 1.4, 0.02) * caida(len(tiempos), 0.08 + 0.06 * fuerza)
                           + sosfilt(filtro('banda', 1500, 2, 5000), ruido(len(tiempos))) * caida(len(tiempos), 0.005) * 0.3)
    return tom


def r707_platillo(largo_s, constante_s):
    def platillo(fuerza, alternancia):
        tiempos = instantes(largo_s)
        senal = sosfilt(filtro('banda', 3500, 2, 13000), ruido(len(tiempos))) + 0.6 * metal_analogico(tiempos, [299, 401, 557, 683, 787, 1009], (4000, 12000))
        return digital_707(senal * caida(len(tiempos), constante_s * (0.7 + 0.3 * fuerza)))
    return platillo


def r727_parche(frecuencia, constante_s, golpe_alto):
    """Bongó, conga o timbal de la 727: parche con su tono, una pizca de inarmónico y el chasquido de la mano."""
    def parche(fuerza, alternancia):
        tiempos = instantes(0.45)
        fundamental = seno_con_barrido(tiempos, frecuencia, frecuencia * 1.08, 0.006)
        inarmonico = 0.35 * np.sin(2 * np.pi * frecuencia * 1.59 * tiempos) * caida(len(tiempos), constante_s * 0.4)
        mano = sosfilt(filtro('banda', golpe_alto * 0.5, 2, golpe_alto), ruido(len(tiempos))) * caida(len(tiempos), 0.004) * 0.4
        return digital_707((fundamental + inarmonico) * caida(len(tiempos), constante_s * (0.8 + 0.3 * fuerza)) + mano)
    return parche


def r727_agogo(fuerza, alternancia):
    tiempos = instantes(0.45)
    campana = sum(amplitud * np.sin(2 * np.pi * 980 * relacion * tiempos)
                  for relacion, amplitud in ((1.0, 1.0), (2.76, 0.45), (5.4, 0.2)))
    return digital_707(campana * caida(len(tiempos), 0.11 + 0.05 * fuerza))


def r727_cabasa(fuerza, alternancia):
    tiempos = instantes(0.12)
    granos = sosfilt(filtro('banda', 4000, 4, 12000), ruido(len(tiempos)))
    envolvente = np.minimum(1, np.arange(len(tiempos)) / (FRECUENCIA * 0.012)) * caida(len(tiempos), 0.025)
    return digital_707(granos * envolvente)


def r727_quijada(fuerza, alternancia):
    tiempos = instantes(0.6)
    dientes = np.zeros(len(tiempos))
    for diente in range(14):
        inicio = int(FRECUENCIA * (0.008 + 0.022 * diente * (1 + 0.05 * diente)))
        if inicio >= len(tiempos):
            break
        largo = len(tiempos) - inicio
        dientes[inicio:] += sosfilt(filtro('banda', 2500, 2, 6000), ruido(largo)) * caida(largo, 0.006) * (0.92 ** diente)
    return digital_707(dientes)


# ── CR-78 ──────────────────────────────────────────────────────────────────────────────────────────────────
# Toda la percusión es un circuito resonante que «suena» cuando se le pega: tonos muy puros, ataques suaves y
# poca cola. Es lo que le da el aire de juguete delicado.
def resonador(frecuencia, constante_s, largo_s=0.4):
    """Un filtro resonante golpeado: un seno que se apaga, con el clic del pulso que lo dispara."""
    def golpe(fuerza, alternancia):
        tiempos = instantes(largo_s)
        tono = np.sin(2 * np.pi * frecuencia * (1 + 0.003 * alternancia) * tiempos) * caida(len(tiempos), constante_s * (0.75 + 0.35 * fuerza))
        pulso = np.zeros(len(tiempos))
        pulso[:24] = np.hanning(48)[24:] * 0.15
        return tono + pulso
    return golpe


def cr78_kick(fuerza, alternancia):
    tiempos = instantes(0.35)
    return seno_con_barrido(tiempos, 64 + alternancia, 80, 0.02) * caida(len(tiempos), 0.07 + 0.04 * fuerza)


def cr78_snare(fuerza, alternancia):
    tiempos = instantes(0.22)
    tono = np.sin(2 * np.pi * (330 + 4 * alternancia) * tiempos) * caida(len(tiempos), 0.018)
    soplo = sosfilt(filtro('banda', 2500, 2, 7500), ruido(len(tiempos))) * caida(len(tiempos), 0.03 + 0.02 * fuerza)
    return tono * 0.6 + soplo * 0.7


def cr78_hat(fuerza, alternancia, abierto):
    """El «tic» de la CR-78: un pulso que hace sonar un resonador agudo + un poco de ruido; abierto, el platillo."""
    tiempos = instantes(0.6 if abierto else 0.05)
    tic = np.sin(2 * np.pi * (6400 + 40 * alternancia) * tiempos) * caida(len(tiempos), 0.004)
    siseo = sosfilt(filtro('high', 7500, 4), ruido(len(tiempos))) * caida(len(tiempos), (0.13 + 0.08 * fuerza) if abierto else 0.006)
    return tic * (0.25 if abierto else 1.0) + siseo * (1.0 if abierto else 0.5)


def cr78_guiro(fuerza, alternancia):
    tiempos = instantes(0.22)
    rascado = sosfilt(filtro('banda', 1800, 2, 5500), ruido(len(tiempos)))
    dientes = 0.55 + 0.45 * np.sign(np.sin(2 * np.pi * 85 * tiempos))   # las estrías, a 85 por segundo
    envolvente = np.minimum(1, np.arange(len(tiempos)) / (FRECUENCIA * 0.03)) * caida(len(tiempos), 0.08)
    return rascado * dientes * envolvente


def cr78_tambourine(fuerza, alternancia):
    tiempos = instantes(0.22)
    return metal_analogico(tiempos, [3100, 4300, 5600, 6900, 8200, 9500], (6000, 13000)) * caida(len(tiempos), 0.05 + 0.02 * fuerza)


def cr78_maracas(fuerza, alternancia):
    tiempos = instantes(0.06)
    return sosfilt(filtro('high', 6000, 4), ruido(len(tiempos))) * caida(len(tiempos), 0.01)


# ── TR-606 (11-23, segunda tanda: «¿algo más de las Roland?… dales») ─────────────────────────────────────────
# La hermana pequeña de la 303 y su pareja natural: todo más FINO y más corto que en la 808. Bombo agudo y seco sin
# cola de sub, caja de dos tonos altos con mucho ruido, y charles de osciladores cuadrados más agudos y con la banda
# más arriba (el «tsss» fino y frío). Sin palmada ni aro: la máquina no los tenía.
OSCILADORES_606 = [246.0, 309.0, 367.5, 418.0, 441.0, 629.0]


def r606_kick(fuerza, alternancia):
    tiempos = instantes(0.22 + 0.16 * fuerza)
    cuerpo = seno_con_barrido(tiempos, 62 + alternancia, 150 + 30 * fuerza, 0.006)
    chasquido = sosfilt(filtro('banda', 1200, 2, 4500), ruido(len(tiempos))) * caida(len(tiempos), 0.001) * 0.3 * fuerza
    return saturar(cuerpo * caida(len(tiempos), 0.06 + 0.06 * fuerza) + chasquido, 0.4 + 0.3 * fuerza)


def r606_snare(fuerza, alternancia):
    tiempos = instantes(0.22)
    tonos = (np.sin(2 * np.pi * (305 + 4 * alternancia) * tiempos) * caida(len(tiempos), 0.022)
             + 0.5 * np.sin(2 * np.pi * 520 * tiempos) * caida(len(tiempos), 0.014))
    chispa = sosfilt(filtro('banda', 2500, 2, 11000), ruido(len(tiempos))) * caida(len(tiempos), 0.03 + 0.035 * fuerza)
    return tonos * 0.55 + chispa * (0.6 + 0.5 * fuerza)


def r606_hat(fuerza, alternancia, abierto):
    tiempos = instantes(0.5 if abierto else 0.07)
    senal = metal_analogico(tiempos, [frecuencia * (1 + 0.0025 * alternancia) for frecuencia in OSCILADORES_606], (8000, 15000))
    constante = (0.09 + 0.07 * fuerza) if abierto else (0.006 + 0.007 * fuerza)
    return senal * caida(len(tiempos), constante)


def r606_cymbal(fuerza, alternancia):
    tiempos = instantes(1.3)
    grave = metal_analogico(tiempos, OSCILADORES_606, (4000, 8000)) * caida(len(tiempos), 0.22)
    agudo = metal_analogico(tiempos, OSCILADORES_606, (8000, 15000)) * caida(len(tiempos), 0.35 + 0.3 * fuerza)
    return grave * 0.4 + agudo


def r606_tom(frecuencia):
    def tom(fuerza, alternancia):
        tiempos = instantes(0.32)
        return seno_con_barrido(tiempos, frecuencia, frecuencia * 1.5, 0.018) * caida(len(tiempos), 0.07 + 0.07 * fuerza)
    return tom


MAQUINAS = {
    '808': {
        'kick': r808_kick, 'snare': r808_snare, 'clap': r808_clap, 'rimshot': r808_rimshot,
        'hihat': lambda fuerza, alternancia: r808_hat(fuerza, alternancia, False),
        'hihat-open': lambda fuerza, alternancia: r808_hat(fuerza, alternancia, True),
        'crash': r808_cymbal, 'cowbell': r808_cowbell, 'tom-hi': r808_tom(165), 'tom-lo': r808_tom(98),
        'conga': r808_conga(220), 'bongo': r808_conga(370), 'claves': r808_claves, 'maracas': r808_maracas,
    },
    '909': {
        'kick': r909_kick, 'snare': r909_snare, 'clap': r909_clap, 'rimshot': r909_rimshot,
        'hihat': lambda fuerza, alternancia: r909_hat(fuerza, alternancia, False),
        'hihat-open': lambda fuerza, alternancia: r909_hat(fuerza, alternancia, True),
        'crash': r909_platillo(1.6, 0.45, (3000, 13000)), 'ride': r909_platillo(1.4, 0.35, (4500, 12000)),
        'tom-hi': r909_tom(190), 'tom-lo': r909_tom(110),
    },
    '707': {
        'kick': r707_kick, 'snare': r707_snare, 'clap': r707_clap, 'rimshot': r707_rimshot,
        'hihat': lambda fuerza, alternancia: r707_hat(fuerza, alternancia, False),
        'hihat-open': lambda fuerza, alternancia: r707_hat(fuerza, alternancia, True),
        'cowbell': r707_cowbell, 'tambourine': r707_tambourine,
        'tom-hi': r707_tom(200), 'tom-lo': r707_tom(115),
        'crash': r707_platillo(1.3, 0.38), 'ride': r707_platillo(1.1, 0.3),
    },
    # La 727 no tiene bombo, caja ni charles: MaquinasDeRitmo los toma de la 707 (su hermana).
    '727': {
        'bongo': r727_parche(400, 0.07, 6000), 'conga': r727_parche(205, 0.12, 4000),
        'tom-hi': r727_parche(540, 0.16, 8000), 'tom-lo': r727_parche(340, 0.2, 7000),   # timbal agudo y grave
        'cowbell': r727_agogo, 'maracas': r727_cabasa, 'guiro': r727_quijada,
    },
    'cr78': {
        'kick': cr78_kick, 'snare': cr78_snare, 'rimshot': resonador(1350, 0.01, 0.08),
        'hihat': lambda fuerza, alternancia: cr78_hat(fuerza, alternancia, False),
        'hihat-open': lambda fuerza, alternancia: cr78_hat(fuerza, alternancia, True),
        'cowbell': resonador(800, 0.06), 'claves': resonador(2200, 0.018, 0.12), 'bongo': resonador(420, 0.045),
        'conga': resonador(240, 0.07), 'tom-hi': resonador(300, 0.09), 'tom-lo': resonador(190, 0.11),
        'guiro': cr78_guiro, 'maracas': cr78_maracas, 'tambourine': cr78_tambourine,
    },
    # AL FINAL de la tabla: el azar es uno solo y con semilla, así las cinco de arriba salen idénticas byte a byte.
    '606': {
        'kick': r606_kick, 'snare': r606_snare,
        'hihat': lambda fuerza, alternancia: r606_hat(fuerza, alternancia, False),
        'hihat-open': lambda fuerza, alternancia: r606_hat(fuerza, alternancia, True),
        'crash': r606_cymbal, 'tom-hi': r606_tom(230), 'tom-lo': r606_tom(150),
    },
}


def main():
    total = 0
    for maquina, piezas in MAQUINAS.items():
        carpeta = os.path.join(RAIZ_DE_SALIDA, f'maquina-{maquina}')
        os.makedirs(carpeta, exist_ok=True)
        manifiesto = {}
        for pieza, modelo in piezas.items():
            alternancias = (1, 2) if pieza in PIEZAS_CON_DOS_ALTERNANCIAS else (1,)
            bandas = []
            for banda in (1, 2, 3):
                archivos = []
                for alternancia in alternancias:
                    senal = ajustar_nivel(modelo(FUERZA_POR_BANDA[banda], alternancia), pieza, banda)
                    # 1 ms de entrada y 3 ms de salida: ni salto en el transitorio ni corte a mitad de onda.
                    entrada, salida = int(FRECUENCIA * 0.001), int(FRECUENCIA * 0.003)
                    senal[:entrada] *= np.linspace(0, 1, entrada)
                    senal[-salida:] *= np.linspace(1, 0, salida)
                    nombre = f'{pieza}-v{banda}-{alternancia}.wav'
                    wavfile.write(os.path.join(carpeta, nombre), FRECUENCIA, (np.clip(senal, -1, 1) * 32767).astype(np.int16))
                    archivos.append(nombre)
                    total += 1
                bandas.append(archivos)
            manifiesto[pieza] = bandas
        with open(os.path.join(carpeta, 'manifest.json'), 'w') as archivo:
            json.dump({'maquina': maquina, 'piezas': manifiesto}, archivo, indent=1)
        with open(os.path.join(carpeta, 'SOURCE.txt'), 'w') as archivo:
            archivo.write(f'Máquina de ritmo «{maquina}» sintetizada offline por scripts/build/generar-maquinas-de-ritmo.py '
                          '(mesa-mezclas, licencia del proyecto). Modelos propios de circuito y conversor; sin material de terceros.\n')
    print(f'{total} muestras en {len(MAQUINAS)} máquinas')


if __name__ == '__main__':
    main()
