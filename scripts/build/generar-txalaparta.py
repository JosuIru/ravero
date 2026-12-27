#!/usr/bin/env python3
"""
TXALAPARTA — cuatro tablas de madera con los modos medidos en una de verdad (2026-12-24).
============================================================================
EL PROBLEMA (el usuario: «chalaparta, que no suena chalaparta»): el banco era un sucedáneo, dos muestras del
tambor de hendidura de VCSL. Medido: casi toda la energía en UN tono grave (108 y 155 Hz) y el resto 15-20 dB
por debajo: un «bum» afinado, no el «tak» de una tabla.

DE DÓNDE SALEN LOS NÚMEROS: «Txalaparta» de kushif (Freesound 201160, CC0; Santurtzi). La toma está saturada y las
tablas se pisan, así que no sirve como banco, pero en sus golpes sueltos se leen las cuatro tablas y sus parciales
(MODOS_MEDIDOS_HZ) y lo que duran (T60 de 110 a 270 ms: madera sobre apoyos blandos, muy seca). Se usa el cuartil
largo de las medidas: el corto son golpes que el siguiente tapó. La fundamental es lo único que no se pudo medir en
duración: T60_FUNDAMENTAL_S está puesto a mano, algo por encima del segundo modo.

EL MODELO: suma de modos de una tabla larga (barra libre-libre). Cuánto suena cada modo depende de DÓNDE cae la
makila (la forma del modo en ese punto), y por eso cada toma golpea en un sitio; un golpe flojo toca la madera más
rato y excita menos agudos. Encima, el choque de madera contra madera y el cuerpo de la propia makila.

LOS OTROS MATERIALES (24-12, el usuario: «cambiar el sonido material de los tablones»): piedra, hierro y hielo, los
otros tablones con los que se toca la txalaparta. Mismo modelo con otra física: barra rígida ideal (los parciales de la
barra libre-libre, 1 : 2,76 : 5,40 : 8,93), la piedra algo más larga que la madera, el hierro que se queda cantando y el
hielo agudo y brevísimo, con el crujido del choque. NO están medidos en una grabación, como sí lo está la madera: los
números son de oído y de manual, y se corrigen a oído.

Uso: python3 scripts/build/generar-txalaparta.py      (determinista: mismas semillas, mismos wav)
"""
import json
import os
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
CARPETA = 'assets/multisamples/ready-lite/txalaparta-tablas'
MANIFIESTO = 'assets/multisamples/txalaparta-manifest.json'
FRECUENCIA_DE_MUESTREO = 44100
DURACION_S = 0.6
PICO = 0.708                      # −3 dBFS, como el resto de los bancos de percusión
TOMAS = 3

MODOS_MEDIDOS_HZ = {              # nota del motor → parciales de esa tabla en la grabación
    36: [304, 576, 919, 1320, 1754],
    38: [351, 652, 1026, 1435, 1880],
    41: [397, 729, 1138, 1598, 2090],
    43: [445, 834, 1269, 1756, 2280],
}
T60_FUNDAMENTAL_S = 0.28
T60_DE_LOS_MODOS_S = [T60_FUNDAMENTAL_S, 0.215, 0.21, 0.18, 0.15]
# Raíces de la barra libre-libre: dan la forma de cada modo a lo largo de la tabla.
RAICES_DE_LA_BARRA = [4.7300, 7.8532, 10.9956, 14.1372, 17.2788]
SITIOS_DEL_GOLPE = [0.44, 0.36, 0.57]     # fracción del largo: cerca del centro, donde se toca
BANDAS = [                        # nombre, velocidad del motor, choque (s): más fuerte, contacto más corto
    ('suave', 0, 84, 0.00060, 0.45),
    ('fuerte', 85, 127, 0.00028, 1.0),
]


PARCIALES_DE_LA_BARRA_IDEAL = [1, 2.756, 5.404, 8.933]
MATERIALES = {   # tomas, duración (s), fundamental de cada tabla, T60 de cada modo, brillo de los modos altos y del choque
    'piedra': {'titulo': 'piedra', 'tomas': 2, 'duracion_s': 0.8, 'fundamentales_hz': [520, 610, 705, 790],
               't60_s': [0.50, 0.36, 0.24, 0.15], 'choque': 0.8, 't60_agudos_s': (0.02, 0.06), 'caida_del_ruido_s': 0.0018},
    'hierro': {'titulo': 'hierro', 'tomas': 2, 'duracion_s': 1.5, 'fundamentales_hz': [392, 466, 554, 622],
               't60_s': [1.50, 1.20, 0.80, 0.50], 'choque': 0.6, 't60_agudos_s': (0.10, 0.35), 'caida_del_ruido_s': 0.0012},
    'hielo': {'titulo': 'hielo', 'tomas': 2, 'duracion_s': 0.5, 'fundamentales_hz': [700, 830, 965, 1100],
              't60_s': [0.28, 0.20, 0.13, 0.08], 'choque': 0.6, 't60_agudos_s': (0.010, 0.030), 'caida_del_ruido_s': 0.0045},
}


def forma_del_modo(raiz, posicion):
    sigma = (np.cosh(raiz) - np.cos(raiz)) / (np.sinh(raiz) - np.sin(raiz))
    angulo = raiz * posicion
    return (np.cosh(angulo) + np.cos(angulo) - sigma * (np.sinh(angulo) + np.sin(angulo))) / 2


def golpe(modos_hz, sitio, contacto_s, dureza, azar, duracion_s=DURACION_S, t60_s=T60_DE_LOS_MODOS_S, choque=1.0,
          t60_agudos_s=(0.015, 0.045), caida_del_ruido_s=0.0025):
    tiempo = np.arange(int(duracion_s * FRECUENCIA_DE_MUESTREO)) / FRECUENCIA_DE_MUESTREO
    onda = np.zeros_like(tiempo)

    def sumar(frecuencia, t60, amplitud):
        # El choque dura `contacto_s`: por encima de su inversa casi no excita.
        excitacion = 1 / (1 + (frecuencia * contacto_s * 1.6) ** 2)
        onda[:] += amplitud * excitacion * np.exp(-6.91 * tiempo / t60) * np.sin(2 * np.pi * frecuencia * tiempo)

    for frecuencia, t60, raiz in zip(modos_hz, t60_s, RAICES_DE_LA_BARRA):
        amplitud = abs(forma_del_modo(raiz, sitio)) + 0.12      # la tabla no es ideal: ningún modo calla del todo
        desvio = 1 + azar.normal(0, 0.0015)
        sumar(frecuencia * desvio, t60 * azar.uniform(0.9, 1.1), amplitud)
        # Torsión: la tabla es ancha y cada modo lleva un compañero cercano, más flojo (en la toma, a un 5-7 %).
        sumar(frecuencia * desvio * azar.uniform(1.05, 1.07), t60 * 0.6, amplitud * 0.16)
    # Los modos altos, muchos y brevísimos: el «t» de la madera.
    for _ in range(14):
        sumar(azar.uniform(2500, 7500), azar.uniform(*t60_agudos_s), azar.uniform(0.1, 0.35) * dureza)
    # La makila: un palo corto que también suena, un instante.
    sumar(1480 * azar.uniform(0.97, 1.03), 0.035, 0.35 * dureza)

    ruido = azar.normal(0, 1, len(tiempo)) * np.exp(-tiempo / caida_del_ruido_s)
    ruido = sosfilt(butter(2, [900, 6500], 'bp', fs=FRECUENCIA_DE_MUESTREO, output='sos'), ruido)
    onda += 0.55 * dureza * choque * ruido
    onda = sosfilt(butter(2, 80, 'hp', fs=FRECUENCIA_DE_MUESTREO, output='sos'), onda)   # nada útil por debajo
    onda *= np.minimum(1, tiempo / 0.0004)                       # sin clic digital en la primera muestra
    onda *= np.clip((duracion_s - tiempo) / 0.05, 0, 1)
    return onda / np.max(np.abs(onda)) * PICO


def escribir_material(nombre, datos):
    carpeta = f'assets/multisamples/ready-lite/txalaparta-{nombre}'
    os.makedirs(os.path.join(RAIZ, carpeta), exist_ok=True)
    notas = sorted(MODOS_MEDIDOS_HZ)
    archivos = []
    for indice, (nota, fundamental) in enumerate(zip(notas, datos['fundamentales_hz'])):
        hasta = notas[indice + 1] - 1 if indice + 1 < len(notas) else 60
        modos = [fundamental * parcial for parcial in PARCIALES_DE_LA_BARRA_IDEAL]
        for banda, (fuerza, vel_baja, vel_alta, contacto_s, dureza) in enumerate(BANDAS):
            for toma in range(datos['tomas']):
                azar = np.random.default_rng([ord(nombre[1]), nota, banda, toma])
                # Material más duro que la madera: el contacto dura la mitad y excita más arriba.
                onda = golpe(modos, SITIOS_DEL_GOLPE[toma], contacto_s / 2, dureza, azar, datos['duracion_s'], datos['t60_s'],
                             datos['choque'], datos['t60_agudos_s'], datos['caida_del_ruido_s'])
                archivo = f'{carpeta}/tabla{indice + 1}-{fuerza}-{toma + 1}.wav'
                wavfile.write(os.path.join(RAIZ, archivo), FRECUENCIA_DE_MUESTREO, np.round(onda * 32767).astype(np.int16))
                archivos.append({'file': archivo, 'midi': nota, 'midiHigh': hasta, 'velLow': vel_baja, 'velHigh': vel_alta, 'earOk': True})
    manifiesto = {
        'name': f"Txalaparta de {datos['titulo']} (cuatro tablas, síntesis modal)",
        'rootMidi': 36,
        'license': 'CC0 1.0 — síntesis propia (scripts/build/generar-txalaparta.py)',
        'files': archivos,
    }
    with open(os.path.join(RAIZ, f'assets/multisamples/txalaparta-{nombre}-manifest.json'), 'w', encoding='utf8') as salida:
        json.dump(manifiesto, salida, ensure_ascii=False, indent=1)
        salida.write('\n')
    print(f'{nombre}: {len(archivos)} muestras')


def main():
    for nombre, datos in MATERIALES.items():
        escribir_material(nombre, datos)
    os.makedirs(os.path.join(RAIZ, CARPETA), exist_ok=True)
    archivos = []
    notas = sorted(MODOS_MEDIDOS_HZ)
    for indice, nota in enumerate(notas):
        hasta = notas[indice + 1] - 1 if indice + 1 < len(notas) else 60
        for banda, (nombre, vel_baja, vel_alta, contacto_s, dureza) in enumerate(BANDAS):
            for toma in range(TOMAS):
                azar = np.random.default_rng(1000 * nota + 10 * banda + toma)
                onda = golpe(MODOS_MEDIDOS_HZ[nota], SITIOS_DEL_GOLPE[toma], contacto_s, dureza, azar)
                archivo = f'{CARPETA}/tabla{indice + 1}-{nombre}-{toma + 1}.wav'
                wavfile.write(os.path.join(RAIZ, archivo), FRECUENCIA_DE_MUESTREO, np.round(onda * 32767).astype(np.int16))
                archivos.append({'file': archivo, 'midi': nota, 'midiHigh': hasta, 'velLow': vel_baja, 'velHigh': vel_alta, 'earOk': True})
    manifiesto = {
        'name': 'Txalaparta (cuatro tablas, síntesis modal)',
        'rootMidi': 36,
        'license': 'CC0 1.0 — síntesis propia (scripts/build/generar-txalaparta.py) con los modos medidos en «Txalaparta» de kushif, Freesound 201160 (CC0)',
        'files': archivos,
    }
    with open(os.path.join(RAIZ, MANIFIESTO), 'w', encoding='utf8') as salida:
        json.dump(manifiesto, salida, ensure_ascii=False, indent=1)
        salida.write('\n')
    print(f'{len(archivos)} muestras')


if __name__ == '__main__':
    main()
