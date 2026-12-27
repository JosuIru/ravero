#!/usr/bin/env python3
"""
MUESTRAS QUE SUENAN OTRA NOTA — "hay notas de violín que siguen sonando raras o fallando" (2026-10-21).
=======================================================================================================
Las tres sondas de afinación que ya había no cazaban esto: `sample-pitch.py` acusa por octavas
fantasma (428 acusaciones, 192 falsas en el triaje del 08-06), `afinacion-fina.py` solo mira a
±0,75 st de la nota declarada (da por buena la nota y mide cents) y `pitch-declarado-vs-real.py`
busca el semitono mal etiquetado. El fallo real era otro: el troceo de las escalas de U Iowa
(`trocear-escala-iowa.py`) cortó mal algunas notas y la muestra `violin-iowa_68_v0` (Sol#4 declarado)
ES un Do#4, `72_v2` (Do5) es un Re#4, `89_v1` (Fa6) es un Sol#6… y otras son ruido de fondo sin
tono. El 10-20 se sacaron cuatro a mano por espectro; aquí está la medida para sacar el resto.

MÉTODO, dos jueces que deben coincidir para condenar:
  1. YIN LIBRE (sin prior de nota, 40-3500 Hz: el Do2 del cello está en 65 Hz) en seis tramas del cuerpo → mediana y dispersión.
     Estable (dispersión ≤ 60 c) y a más de 60 c de la nota declarada → sospechosa.
     Inestable con mediana lejos → puede ser ruido (o un trino: ahí la dispersión de ~200 c es normal,
     `--disp` sube el tope).
  2. CONTIENDA DE SERIES ARMÓNICAS en el espectro del cuerpo: la energía de los armónicos 1-6 de la
     nota DECLARADA contra la de la nota que dice YIN. Si la serie de YIN pesa el doble (6 dB) o más,
     la muestra es esa otra nota: condenada. Si no, la sospecha se retira (fundamental débil, octava
     fantasma: el falso positivo clásico de las otras sondas, porque una octava o una quinta SON
     armónicos de la declarada y su serie pesa igual). Y antes que nada: si la nota declarada NO ASOMA
     (su armónico más fuerte queda 20 dB por debajo del pico más alto del cuerpo) es ruido de fondo o
     la cola de otra nota, diga lo que diga YIN: condenada.
     Un primer intento más laxo («algún pico es armónico de la declarada → se queda») exoneraba a
     Sol#4 = Do#4 porque el 3.er armónico de Do#4 coincide con el 2.º de Sol#4: de ahí la contienda.

LÍMITE: mide el CUERPO sostenido (del 20 % al 80 %). En un piano agudo (C#7 arriba) el cuerpo ya es
cola y lo condena por «ruido»: ahí no vale; para pizz/spic cortos tampoco (los salta si duran < 0,25 s).

Uso:
  npm run audit:otranota -- violin viola                            # informe
  python3 scripts/audit/muestras-otra-nota.py violin-trill --disp 250 # trinos: ±1 tono es su oficio
  python3 scripts/audit/muestras-otra-nota.py violin --apply          # saca las condenadas del manifest
Lo que saca lo apunta en `__fuera` del manifest (fecha + archivo + qué suena). La nota sigue
sonando con sus otras capas o con la vecina estirada (pick-sample-from-bank elige la raíz más cercana).
"""
import argparse
import datetime
import json
import subprocess
import sys
from pathlib import Path

import numpy as np

REPO = Path(__file__).resolve().parents[2]
SR = 44100
NOMBRES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']


def nombre(midi):
    entero = int(round(midi))
    return f"{NOMBRES[entero % 12]}{entero // 12 - 1}{(midi - entero) * 100:+.0f}"


def leer(ruta):
    raw = subprocess.run(['ffmpeg', '-v', 'quiet', '-i', str(REPO / ruta), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
                         capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.float32)


def yin(segmento, fmin=40, fmax=3500, umbral=0.12):
    mitad = len(segmento) // 2
    lagMax = int(SR / fmin); lagMin = int(SR / fmax)
    x = segmento[:2 * mitad].astype(np.float64)
    diferencia = np.zeros(lagMax + 1)
    for lag in range(lagMin, lagMax + 1):
        diferencia[lag] = np.sum((x[:mitad] - x[lag:lag + mitad]) ** 2)
    normalizada = np.ones(lagMax + 1); acumulado = 0.0
    for lag in range(1, lagMax + 1):
        acumulado += diferencia[lag]
        normalizada[lag] = diferencia[lag] * lag / acumulado if acumulado > 0 else 1
    for lag in range(lagMin, lagMax):
        if normalizada[lag] < umbral:
            while lag + 1 <= lagMax and normalizada[lag + 1] < normalizada[lag]:
                lag += 1
            if 0 < lag < lagMax:
                s0, s1, s2 = normalizada[lag - 1], normalizada[lag], normalizada[lag + 1]
                den = s0 - 2 * s1 + s2
                lag = lag + (0.5 * (s0 - s2) / den if den else 0)
            return SR / lag, normalizada[int(round(lag))]
    lag = int(np.argmin(normalizada[lagMin:])) + lagMin
    return SR / lag, normalizada[lag]


def tonoYin(x):
    notas = []
    for centro in np.linspace(0.2, 0.8, 6):
        inicio = int(len(x) * centro); seg = x[inicio:inicio + 4096]
        if len(seg) < 4096:
            continue
        f, calidad = yin(seg)
        if calidad < 0.3:
            notas.append(69 + 12 * np.log2(f / 440))
    if not notas:
        return None, None
    return float(np.median(notas)), float(np.ptp(notas)) * 100


def picos(x, cuantos=6):
    n = min(32768, max(2048, len(x) // 2))
    inicio = int(len(x) * 0.4); seg = x[inicio:inicio + n] * np.hanning(n)
    espectro = np.abs(np.fft.rfft(seg)); frecuencias = np.fft.rfftfreq(n, 1 / SR)
    salida = []
    for k in np.argsort(espectro)[::-1]:
        if frecuencias[k] < 90 or frecuencias[k] > 6000:
            continue
        if all(abs(frecuencias[k] - f) > frecuencias[k] * 0.03 for f, _ in salida):
            salida.append((float(frecuencias[k]), float(espectro[k])))
        if len(salida) >= cuantos:
            break
    return salida


def espectroDelCuerpo(x):
    n = min(32768, max(2048, len(x) // 2))
    inicio = int(len(x) * 0.4); seg = x[inicio:inicio + n] * np.hanning(n)
    return np.abs(np.fft.rfft(seg)), np.fft.rfftfreq(n, 1 / SR)


def pesoDeLaSerie(espectro, frecuencias, midi, toleranciaCents=50, comoMaximo=False):
    """Suma (lineal) del pico más alto en ±tolerancia alrededor de cada armónico 1-6 de la nota
    (o el mayor de ellos, con comoMaximo: «¿asoma la nota?»)."""
    f0 = 440 * 2 ** ((midi - 69) / 12)
    total = 0.0
    for armonico in range(1, 7):
        centro = f0 * armonico
        if centro > frecuencias[-1]:
            break
        bajo = centro * 2 ** (-toleranciaCents / 1200); alto = centro * 2 ** (toleranciaCents / 1200)
        mascara = (frecuencias >= bajo) & (frecuencias <= alto)
        if mascara.any():
            pico = float(espectro[mascara].max())
            total = max(total, pico) if comoMaximo else total + pico
    return total


def juzgarSenal(x, midi, topeDispersion=60):
    """El juicio sobre UNA señal ya decodificada. Devuelve (veredicto, notaQueSuena, detalle):
    veredicto None = la nota declarada está ahí; 'OTRA NOTA' o 'RUIDO' si no. notaQueSuena es el
    MIDI (float) que lee YIN cuando hay tono estable, para que quien trocea pueda recolocar la nota
    en vez de tirarla. Lo usa también scripts/build/trocear-escala-iowa.py como validador final."""
    mediana, dispersion = tonoYin(x)
    espectro, frecuencias = espectroDelCuerpo(x)
    picosEspectro = picos(x)
    textoPicos = ' '.join(nombre(69 + 12 * np.log2(f / 440)) for f, _ in sorted(picosEspectro))
    pesoDeclarada = pesoDeLaSerie(espectro, frecuencias, midi)
    maximo = float(espectro[(frecuencias >= 90) & (frecuencias <= 6000)].max()) or 1.0
    estable = mediana is not None and dispersion <= topeDispersion
    desvio = (mediana - midi) * 100 if mediana is not None else None
    # ¿Asoma la nota declarada? Su armónico más fuerte contra el pico más alto del cuerpo. En una
    # nota sana ES el pico más alto o anda cerca; en un corte caído en el ruido de fondo o en la cola
    # de otra nota queda 20 dB o más por debajo, diga lo que diga YIN (en el ruido YIN acierta por azar).
    serieAsoma = 20 * np.log10(max(pesoDeLaSerie(espectro, frecuencias, midi, 60, comoMaximo=True), 1e-9) / maximo)
    if serieAsoma < -20:
        razon = f"RUIDO: la nota declarada no asoma ({serieAsoma:.0f} dB bajo el pico más alto)" + (f"; YIN lee {nombre(mediana)}" if mediana is not None else '; sin tono')
        return 'RUIDO', (mediana if estable else None), razon + f"; picos [{textoPicos}]"
    if estable and abs(desvio) > 60:
        pesoYin = pesoDeLaSerie(espectro, frecuencias, mediana)
        if pesoYin >= 2 * pesoDeclarada:
            razon = f"OTRA NOTA: suena {nombre(mediana)} (YIN disp {dispersion:.0f} c; su serie pesa {20 * np.log10(pesoYin / max(pesoDeclarada, 1e-9)):+.0f} dB sobre la declarada)"
            return 'OTRA NOTA', mediana, razon + f"; picos [{textoPicos}]"
        return None, mediana, f"YIN dice {nombre(mediana)} pero la serie declarada pesa igual → se queda   [{textoPicos}]"
    return None, mediana, ''


def juzgar(manifestNombre, topeDispersion):
    ruta = REPO / 'assets/multisamples' / f'{manifestNombre}-manifest.json'
    manifest = json.loads(ruta.read_text())
    condenadas = []
    for zona in manifest['files']:
        x = leer(zona['file'])
        archivo = Path(zona['file']).name
        if len(x) < SR // 4:
            print(f"{archivo:34} {zona['midi']:3} demasiado corta ({len(x) / SR:.2f} s): no se juzga")
            continue
        veredicto, mediana, detalle = juzgarSenal(x, zona['midi'], topeDispersion)
        if veredicto is None:
            if detalle:
                print(f"{archivo:34} {zona['midi']:3} {nombre(zona['midi']):7} {detalle}")
            continue
        print(f"{archivo:34} {zona['midi']:3} {nombre(zona['midi']):7} CONDENADA — {detalle}")
        condenadas.append((zona, f"{archivo} ({nombre(zona['midi'])}) {veredicto.lower()}{': ' + nombre(mediana) if veredicto == 'OTRA NOTA' else ''}"))
    return ruta, manifest, condenadas


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('bancos', nargs='+')
    parser.add_argument('--disp', type=float, default=60, help='dispersión YIN tolerada en cents (trinos: 250)')
    parser.add_argument('--apply', action='store_true')
    args = parser.parse_args()
    for banco in args.bancos:
        print(f"\n=== {banco} ===")
        ruta, manifest, condenadas = juzgar(banco, args.disp)
        print(f"{len(condenadas)} condenadas de {len(manifest['files'])}")
        if not args.apply or not condenadas:
            continue
        fuera = {zona['file'] for zona, _ in condenadas}
        manifest['files'] = [z for z in manifest['files'] if z['file'] not in fuera]
        hoy = datetime.date.today().isoformat()
        nota = f"{hoy} (muestras-otra-nota.py): fuera " + '; '.join(texto for _, texto in condenadas)
        previo = manifest.get('__fuera')
        manifest['__fuera'] = (previo + ' || ' + nota) if previo else nota
        ruta.write_text(json.dumps(manifest, indent=1, ensure_ascii=False) + '\n')
        print(f"escrito {ruta.relative_to(REPO)}: quedan {len(manifest['files'])} zonas")


if __name__ == '__main__':
    main()
