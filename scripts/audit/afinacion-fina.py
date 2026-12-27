#!/usr/bin/env python3
"""
AFINACIÓN FINA POR MUESTRA — "el clarinete a veces desafina" (oído del usuario en balkan, 2026-10-18).
=====================================================================================================
Las otras sondas de afinación (sample-pitch.py + sample-pitch-fix.py, pitch-declarado-vs-real.py)
buscan el SEMITONO mal etiquetado. Esta mide lo que queda dentro del semitono: los CENTS que cada
grabación se desvía de su nota temperada (La 440). Es el "a veces desafina": depende de qué nota y
qué capa de dinámica toque, así que una frase suena bien y la siguiente no.

Medido el 2026-10-18 antes de escribir esto:
  · violin (U Iowa): zonas a +45 (Re5 v1), +42 (Do#4 v1), −46 (Sol#3 v0), −36 (La#3) cents.
  · clarinet (U Iowa): la capa pp va ~+8 c alta y la mf ~−9 c baja → la misma nota salta hasta
    27 c al cruzar de capa.
  · trumpet: 14 de 87 zonas fuera de ±15 c.
  · Y el render lo reproduce: el violín de balkan kopanica toca Re5 a +42 c, como su muestra.

MÉTODO: YIN (diferencia normalizada acumulada) en tramas de 46 ms sobre el CUERPO de la nota (el
bucle si el manifest lo declara; si no, del 15 % al 80 %), buscando SOLO a ±0,75 semitonos del
`midi` declarado — aquí no se discute la nota, solo su afinación (de discutir la nota se encargan
las otras sondas). Calibrado: un tono sintético a +10 c se lee +10,9 c.
Se ESCRIBE `centsDeAfinacion` en la entrada del manifest solo si la medida es fiable (≥3 tramas
con tono y dispersión ≤6 c) y el desvío pasa de ±5 c; si pasa de ±50 c no se escribe (eso ya es
otra nota o un archivo roto: oído). El reproductor (trigger-one-shot) lo compensa en el
playbackRate; knob AFINA_CADA_MUESTRA=false lo apaga para el A/B.

Uso:
  python3 scripts/audit/afinacion-fina.py violin clarinet          # informe (no escribe)
  python3 scripts/audit/afinacion-fina.py violin clarinet --apply  # escribe los manifests
  python3 scripts/audit/afinacion-fina.py transverse-flute --disp=16 --apply
LOS VIENTOS CON VIBRATO (2026-10-26, el usuario: «la flauta travesera desafina»): la flauta lleva vibrato y soplo,
su dispersión por trama es de 6-15 c y con el tope de 6 c quedaban SIN corregir 70 de 73 muestras, que suben
hasta +26 c en la octava alta y +43/+47 en las tres de arriba (la flauta real se va alta soplando fuerte). Con
muchas tramas la mediana es estable aunque el vibrato disperse: `--disp=N` sube el tope, pero solo para medidas
de al menos 20 tramas.
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np

REPO = Path(__file__).resolve().parents[2]
FRECUENCIA_DE_MUESTREO = 44100
UMBRAL_ESCRIBIR_CENTS = 5.0
TOPE_CENTS = 75.0   # = el tope del cargador (sampler-bank-loading.js); era 50 y la gaita se quedaba 12 c baja
DISPERSION_MAXIMA_CENTS = 6.0
TRAMAS_MINIMAS = 3
SOLO_NOTA_BAJA = '--solo-nota-baja' in sys.argv


def cargar_audio(ruta):
    crudo = subprocess.run(['ffmpeg', '-v', 'quiet', '-i', str(ruta), '-ac', '1', '-ar', str(FRECUENCIA_DE_MUESTREO),
                            '-f', 'f32le', '-'], capture_output=True).stdout
    return np.frombuffer(crudo, dtype=np.float32)


def desvio_de_trama(trama, midi_declarado):
    """Cents de la trama respecto a su nota declarada (None si no hay tono claro)."""
    frecuencia_esperada = 440 * 2 ** ((midi_declarado - 69) / 12)
    lag_minimo = int(FRECUENCIA_DE_MUESTREO / (frecuencia_esperada * 2 ** (0.75 / 12)))
    lag_maximo = int(FRECUENCIA_DE_MUESTREO / (frecuencia_esperada / 2 ** (0.75 / 12))) + 2
    largo = len(trama)
    if lag_maximo + 2 >= largo:
        return None
    trama = trama - trama.mean()
    espectro = np.fft.rfft(trama, 2 * largo)
    autocorrelacion = np.fft.irfft(espectro * np.conj(espectro))[:largo]
    energia_acumulada = np.cumsum(trama[::-1] ** 2)[::-1]
    diferencia = (energia_acumulada[0] + energia_acumulada - 2 * autocorrelacion)[:lag_maximo + 2]
    normalizada = np.ones_like(diferencia)
    suma_acumulada = np.cumsum(diferencia[1:])
    normalizada[1:] = diferencia[1:] * np.arange(1, len(diferencia)) / np.maximum(suma_acumulada, 1e-12)
    lag = int(np.argmin(normalizada[lag_minimo:lag_maximo])) + lag_minimo
    if normalizada[lag] > 0.2:
        return None
    izquierda, centro, derecha = normalizada[lag - 1], normalizada[lag], normalizada[lag + 1]
    denominador = izquierda - 2 * centro + derecha
    lag_fino = lag + (0.5 * (izquierda - derecha) / denominador if denominador else 0)
    return 1200 * np.log2(FRECUENCIA_DE_MUESTREO / lag_fino / frecuencia_esperada)


def medir_entrada(entrada):
    audio = cargar_audio(REPO / entrada['file'])
    duracion = len(audio) / FRECUENCIA_DE_MUESTREO
    if duracion < 0.2:
        return None
    if entrada.get('loopEnd', 0) > entrada.get('loopStart', 0) > 0:
        inicio, fin = entrada['loopStart'], min(entrada['loopEnd'], duracion)
    else:
        inicio, fin = duracion * 0.15, duracion * 0.8
    largo_trama = int(0.046 * FRECUENCIA_DE_MUESTREO)
    salto = int(0.02 * FRECUENCIA_DE_MUESTREO)
    cuerpo = audio[int(inicio * FRECUENCIA_DE_MUESTREO):int(fin * FRECUENCIA_DE_MUESTREO)]
    if len(cuerpo) < largo_trama:
        return None
    # Las colas casi mudas no cuentan: la reverb de sala y el ruido de fondo no son la nota.
    umbral_energia = np.sqrt(np.mean(cuerpo ** 2)) * 0.4
    desvios = []
    for posicion in range(0, len(cuerpo) - largo_trama, salto):
        trama = cuerpo[posicion:posicion + largo_trama]
        if np.sqrt(np.mean(trama ** 2)) < umbral_energia:
            continue
        desvio = desvio_de_trama(trama, entrada['midi'])
        if desvio is not None:
            desvios.append(desvio)
    # EL TRINO (2026-11-22, violín de clásica): la muestra alterna su nota con la de arriba, y los cuadros de la de arriba
    # y de las transiciones dispersaban la medida (60-600 c) → «sin medida fiable», y el banco se quedaba con las
    # correcciones COPIADAS del violín sostenido (el trino 74_v2 sonaba −34 c por un +26,8 ajeno). Con --solo-nota-baja
    # cuentan solo los cuadros a ±60 c de la nota declarada: la nota del trino, que es la que se afina.
    if SOLO_NOTA_BAJA:
        desvios = [desvio for desvio in desvios if abs(desvio) <= 60]
    if len(desvios) < TRAMAS_MINIMAS:
        return None
    desvios = np.array(desvios)
    return float(np.median(desvios)), float(np.std(desvios)), len(desvios)


INICIO_DEL_ATAQUE_SEG = 0.06     # antes, el golpe de aire o de lengüeta: no tiene altura que medir
FIN_DEL_ATAQUE_SEG = 0.45        # lo que dura una nota de danza a 180 BPM, con margen
DIFERENCIA_MINIMA_ATAQUE_C = 4.0
# El ataque se mueve más que el cuerpo: se pide menos quietud. 8 → 14 (11-22, violín de clásica): el La4 v0 entra a −33 c y
# sube hasta 0 en 0,7 s — el que más se oye desafinar es justamente el que más se mueve, y la rampa del reproductor
# (del ataque al cuerpo) dibuja esa misma subida al revés.
DISPERSION_MAXIMA_ATAQUE_C = 14.0


def medir_ataque(entrada):
    """(cents, dispersión, tramas) del tramo que suena en una nota CORTA: del golpe hasta el bucle (o 0,45 s)."""
    audio = cargar_audio(REPO / entrada['file'])
    fin = min(FIN_DEL_ATAQUE_SEG, entrada.get('loopStart') or FIN_DEL_ATAQUE_SEG, len(audio) / FRECUENCIA_DE_MUESTREO)
    largo_trama = int(0.046 * FRECUENCIA_DE_MUESTREO)
    salto = int(0.01 * FRECUENCIA_DE_MUESTREO)
    tramo = audio[int(INICIO_DEL_ATAQUE_SEG * FRECUENCIA_DE_MUESTREO):int(fin * FRECUENCIA_DE_MUESTREO)]
    if len(tramo) < largo_trama * 2:
        return None
    umbral_energia = np.sqrt(np.mean(tramo ** 2)) * 0.4
    desvios = [desvio_de_trama(tramo[posicion:posicion + largo_trama], entrada['midi'])
               for posicion in range(0, len(tramo) - largo_trama, salto)
               if np.sqrt(np.mean(tramo[posicion:posicion + largo_trama] ** 2)) >= umbral_energia]
    desvios = np.array([desvio for desvio in desvios if desvio is not None])
    if len(desvios) < TRAMAS_MINIMAS:
        return None
    return float(np.median(desvios)), float(np.std(desvios)), len(desvios)


def main_ataque(bancos, aplicar):
    """--ataque: la afinación del ATAQUE (2026-11-22, el usuario en celta: «a veces desafina un poco entre frases»,
    acordeón y flauta). `centsDeAfinacion` se mide en el bucle, pero una corchea de reel a 180 BPM dura 0,16 s y nunca
    llega a él: suena el ataque. Medido: la flauta de pico va +8…+16 c alta en su primer medio segundo (Sol5, La#5, Re5,
    La#4) con el bucle ya afinado, y el acordeón arranca −12…−14 c bajo en Si3, Re4, Do5 y Do6 — en unísono, 15-25 c
    entre los dos en las notas rápidas, y afinados en las largas. Se escribe `centsDeAtaque` (desvío del tramo del golpe
    al bucle) solo si se aparta ≥4 c de la corrección del cuerpo; el reproductor arranca la nota con él y llega al del
    cuerpo cuando la muestra entra en el bucle (AfinacionDelAtaque)."""
    for banco in bancos:
        ruta_manifest = REPO / 'assets' / 'multisamples' / f'{banco}-manifest.json'
        if not ruta_manifest.exists():
            print(f"{banco:16s} sin manifest propio: se salta")
            continue
        texto_original = ruta_manifest.read_text()
        manifest = json.loads(texto_original)
        segunda_linea = texto_original.split('\n')[1] if '\n' in texto_original else ''
        sangria = max(1, len(segunda_linea) - len(segunda_linea.lstrip(' ')))
        escritas = []
        for entrada in manifest['files']:
            if not isinstance(entrada, dict) or not np.isfinite(entrada.get('midi', np.nan)):
                continue
            medida = medir_ataque(entrada)
            cuerpo = float(entrada.get('centsDeAfinacion', 0) or 0)
            entrada.pop('centsDeAtaque', None)
            if medida is None or medida[1] > DISPERSION_MAXIMA_ATAQUE_C:
                continue
            ataque = round(medida[0], 1)
            if abs(ataque) <= TOPE_CENTS and abs(ataque - cuerpo) >= DIFERENCIA_MINIMA_ATAQUE_C:
                entrada['centsDeAtaque'] = ataque
                escritas.append(f"{Path(entrada['file']).stem} {ataque - cuerpo:+.0f}")
        print(f"{banco:20s} ataque corregido en {len(escritas)} de {len(manifest['files'])}: {', '.join(escritas)}")
        if aplicar:
            ruta_manifest.write_text(json.dumps(manifest, ensure_ascii=False, indent=sangria) + '\n')
    if not aplicar:
        print('(informe: --apply escribe los manifests)')


def main():
    argumentos = [a for a in sys.argv[1:] if not a.startswith('--')]
    aplicar = '--apply' in sys.argv
    if '--ataque' in sys.argv:
        return main_ataque(argumentos, aplicar)
    tope_a_mano = next((float(a.split('=', 1)[1]) for a in sys.argv[1:] if a.startswith('--disp=')), None)
    for banco in argumentos:
        ruta_manifest = REPO / 'assets' / 'multisamples' / f'{banco}-manifest.json'
        if not ruta_manifest.exists():
            print(f"{banco:16s} sin manifest propio (¿alias de otro banco?): se salta")
            continue
        texto_original = ruta_manifest.read_text()
        manifest = json.loads(texto_original)
        # Se respeta la sangría del archivo (los hay a 1 y a 2 espacios) para que el diff sea solo el campo nuevo.
        segunda_linea = texto_original.split('\n')[1] if '\n' in texto_original else ''
        sangria = max(1, len(segunda_linea) - len(segunda_linea.lstrip(' ')))
        escritas, borradas, sin_medida, a_oido = 0, 0, 0, []
        for entrada in manifest['files']:
            if not isinstance(entrada, dict) or not np.isfinite(entrada.get('midi', np.nan)):
                continue
            medida = medir_entrada(entrada)
            tope_de_dispersion = tope_a_mano if (tope_a_mano and medida is not None and medida[2] >= 20) else DISPERSION_MAXIMA_CENTS
            fiable = medida is not None and medida[1] <= tope_de_dispersion
            if not fiable or medida is None:
                sin_medida += 1
                if 'centsDeAfinacion' in entrada:
                    del entrada['centsDeAfinacion']
                    borradas += 1
                continue
            cents = round(medida[0], 1)
            if abs(cents) > TOPE_CENTS:
                a_oido.append(f"{Path(entrada['file']).name} {cents:+.0f} c")
                continue
            if abs(cents) >= UMBRAL_ESCRIBIR_CENTS:
                entrada['centsDeAfinacion'] = cents
                escritas += 1
            elif 'centsDeAfinacion' in entrada:
                del entrada['centsDeAfinacion']
                borradas += 1
        corregidas = [e['centsDeAfinacion'] for e in manifest['files'] if isinstance(e, dict) and 'centsDeAfinacion' in e]
        peor = max(corregidas, key=abs) if corregidas else 0
        print(f"{banco:16s} {len(manifest['files'])} muestras · corregidas {escritas} (peor {peor:+.0f} c) · "
              f"sin medida fiable {sin_medida} · a oído {len(a_oido)}{(': ' + ', '.join(a_oido)) if a_oido else ''}")
        if aplicar:
            ruta_manifest.write_text(json.dumps(manifest, ensure_ascii=False, indent=sangria) + '\n')
    if not aplicar:
        print('(informe: --apply escribe los manifests)')


if __name__ == '__main__':
    main()
