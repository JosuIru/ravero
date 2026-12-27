#!/usr/bin/env python3
"""
¿SUENA A FIDDLE? — la interpretación de un violín solista, medida contra un violinista real.
============================================================================
Nació el 2026-10-11, cuando el usuario comparó nuestros violines con el vídeo «30 Different Fiddle Styles»
(«nos falta una barbaridad… parece más una gaita que violines… no se están haciendo bien»). Mide lo que separa
a un violinista de un violín leyendo partitura, nota a nota, con un detector de altura YIN (solo numpy/scipy):

  · notas/s y notas cortas (<80 ms): la densidad y los adornos (cuts, rolls, golpes de shuffle)
  · vibrato en las notas largas (≥300 ms): cuántas vibran, a qué velocidad y cuánto
  · entrada deslizando (notas ≥150 ms): cuántas entran desde abajo (slide) en vez de clavadas
  · el timbre que respira: cuánto se mueve el brillo DENTRO de la nota (la presión del arco; un tono inmóvil
    suena a puntero de gaita)
  · lilt: cuánto se desigualan los pares de corcheas
  · registro (p10, mediana, p90) y ataque (ms hasta el 90 % del pico)

Lo medido aquel día (referencia, grabada en directo del vídeo mientras sonaba): notas/s 6,4-10,6, cortas
47-77 %, brillo que respira 6-8,3 %, corcheas desiguales 6,2-7,7 % (mediana), registro La3-Fa#5, ataque ~12 ms.

OJO, trampas que costaron una noche:
  · mide SOLO violín: con `renderizar.js --solo=lead` comprueba antes qué banco suena (la cara rota el solista:
    gankino salía saz) con --sonda='window.UtilesDeClipMidi.bancoEfectivoDePista("lead")'.
  · la referencia de YouTube lleva acompañamiento y viene en Opus: su espectro bajo 500 Hz y sobre 4 kHz no vale.
  · dobles cuerdas y bordones confunden al detector (lo leen como vibrato).

Uso:
  python3 scripts/oido/fiddle.py reportes/oido/wav/<etiqueta>/*.wav
  python3 scripts/oido/fiddle.py --referencia ~/pistas-ravero/fiddle-oldtime.wav nuestro.wav
Grabar la referencia mientras suena en el navegador: bash scripts/oido/grabar-salida.sh 30 ~/pistas-ravero/x.wav
"""
import sys
import numpy as np
import scipy.io.wavfile as wavfile
from scipy.signal import resample_poly

FRECUENCIA = 22050
VENTANA = 1024
SALTO = 128
F_MINIMA, F_MAXIMA = 180.0, 1800.0
TASA = FRECUENCIA / SALTO
NOMBRES = ['Do', 'Do#', 'Re', 'Re#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Si']


def cargar(ruta):
    frecuencia, datos = wavfile.read(ruta)
    datos = datos.astype(np.float64)
    if datos.ndim > 1:
        datos = datos.mean(axis=1)
    datos /= (np.max(np.abs(datos)) or 1.0)
    if frecuencia != FRECUENCIA:
        divisor = np.gcd(frecuencia, FRECUENCIA)
        datos = resample_poly(datos, FRECUENCIA // divisor, frecuencia // divisor)
    return datos


def yin(senal):
    retardo_minimo, retardo_maximo = int(FRECUENCIA / F_MAXIMA), int(FRECUENCIA / F_MINIMA)
    tramas = 1 + (len(senal) - VENTANA - retardo_maximo) // SALTO
    alturas = np.full(tramas, np.nan)
    energia = np.zeros(tramas)
    for indice in range(tramas):
        trozo = senal[indice * SALTO: indice * SALTO + VENTANA + retardo_maximo]
        energia[indice] = np.sqrt(np.mean(trozo[:VENTANA] ** 2))
        tam = 1 << int(np.ceil(np.log2(len(trozo) * 2)))
        espectro = np.fft.rfft(trozo, tam)
        autocorrelacion = np.fft.irfft(espectro * np.conj(espectro))[:retardo_maximo + 1]
        acumulado = np.cumsum(trozo ** 2)
        retardos = np.arange(retardo_maximo + 1)
        desplazada = acumulado[np.minimum(retardos + VENTANA - 1, len(acumulado) - 1)] - np.concatenate(([0], acumulado[retardos[1:] - 1]))
        diferencia = acumulado[VENTANA - 1] + desplazada - 2 * autocorrelacion
        diferencia[0] = 1
        normalizada = diferencia * retardos / np.maximum(np.cumsum(diferencia), 1e-12)
        normalizada[0] = 1
        tramo = normalizada[retardo_minimo:]
        candidatos = np.where(tramo < 0.15)[0]
        retardo = candidatos[0] if len(candidatos) else int(np.argmin(tramo))
        while retardo + 1 < len(tramo) and tramo[retardo + 1] < tramo[retardo]:
            retardo += 1
        if tramo[retardo] < 0.3:
            alturas[indice] = FRECUENCIA / (retardo + retardo_minimo)
    return alturas, energia


def notas_de(alturas, energia):
    with np.errstate(invalid='ignore', divide='ignore'):
        cents = 1200 * np.log2(alturas / 440.0)
    umbral = np.nanpercentile(energia, 30)
    notas, actual = [], []
    for indice, valor in enumerate(cents):
        valido = np.isfinite(valor) and energia[indice] > umbral
        if valido and actual and abs(valor - cents[actual[-1]]) > 70:
            notas.append(actual); actual = []
        if valido:
            actual.append(indice)
        elif actual:
            notas.append(actual); actual = []
    if actual:
        notas.append(actual)
    return [nota for nota in notas if len(nota) >= 3], cents


def medir(ruta):
    senal = cargar(ruta)
    alturas, energia = yin(senal)
    notas, cents = notas_de(alturas, energia)
    con_altura = np.isfinite(alturas).sum() / TASA
    duraciones = np.array([len(n) / TASA for n in notas])
    medida = {'notas_s': len(notas) / max(1, con_altura), 'cortas': 100 * np.mean(duraciones < 0.08)}
    vibratos, entradas, brillos, ataques = [], [], [], []
    for nota in notas:
        trozo = cents[nota]
        if len(nota) / TASA >= 0.30:
            cuerpo = trozo[int(0.08 * TASA):]
            residuo = cuerpo - np.polyval(np.polyfit(np.arange(len(cuerpo)), cuerpo, 2), np.arange(len(cuerpo)))
            vibratos.append((np.percentile(residuo, 95) - np.percentile(residuo, 5)) / 2)
        if len(nota) / TASA >= 0.15:
            entradas.append(np.median(trozo[:max(2, int(0.05 * TASA))]) - np.median(trozo[int(0.08 * TASA):]))
            centroides = []
            for indice in nota[int(0.04 * TASA)::2]:
                parte = senal[indice * SALTO: indice * SALTO + 1024]
                if len(parte) < 1024:
                    break
                magnitud = np.abs(np.fft.rfft(parte * np.hanning(1024)))
                centroides.append(np.sum(np.fft.rfftfreq(1024, 1 / FRECUENCIA) * magnitud) / (np.sum(magnitud) + 1e-12))
            if len(centroides) >= 4:
                brillos.append(100 * np.std(centroides) / np.mean(centroides))
        if len(nota) >= int(0.08 * TASA):
            envolvente = energia[nota[0]: nota[-1] + 1]
            ataques.append(1000 * int(np.argmax(envolvente >= 0.9 * envolvente.max())) / TASA)
    vibratos, entradas = np.array(vibratos), np.array(entradas)
    medida['vibrato'] = 100 * np.mean(vibratos >= 12) if len(vibratos) else float('nan')
    medida['desliza'] = 100 * np.mean(entradas <= -20) if len(entradas) else float('nan')
    medida['respira'] = np.median(brillos) if brillos else float('nan')
    medida['ataque'] = np.median(ataques) if ataques else float('nan')
    inicios = np.array([n[0] / TASA for n in notas if len(n) >= 6])
    intervalos = np.diff(inicios)
    corchea = np.median(intervalos[(intervalos > 0.07) & (intervalos < 0.35)]) if len(intervalos) else float('nan')
    pares = [x / (x + y) for x, y in zip(intervalos, intervalos[1:])
             if 0.6 * corchea < x < 1.6 * corchea and 0.6 * corchea < y < 1.6 * corchea]
    medida['lilt'] = 100 * np.median(np.abs(np.array(pares) - 0.5)) if pares else float('nan')
    validas = alturas[np.isfinite(alturas) & (np.nan_to_num(alturas) > 150) & (energia > np.nanpercentile(energia, 40))]
    midi = 69 + 12 * np.log2(validas / 440) if len(validas) else np.array([np.nan])
    medida['registro'] = [np.nanpercentile(midi, p) for p in (10, 50, 90)]
    return medida


def nombre_de(midi):
    if not np.isfinite(midi):
        return '—'
    entero = int(round(midi))
    return NOMBRES[entero % 12] + str(entero // 12 - 1)


COLUMNAS = [('notas_s', 'notas/s', '{:.1f}'), ('cortas', 'cortas %', '{:.0f}'), ('vibrato', 'vibrato %', '{:.0f}'),
            ('desliza', 'desliza %', '{:.0f}'), ('respira', 'respira %', '{:.1f}'), ('lilt', 'lilt %', '{:.1f}'),
            ('ataque', 'ataque ms', '{:.0f}')]


def fila(nombre, medida, referencia=None):
    celdas = []
    for clave, _, formato in COLUMNAS:
        texto = formato.format(medida[clave])
        if referencia is not None and np.isfinite(medida[clave]) and np.isfinite(referencia[clave]):
            texto += f' ({medida[clave] - referencia[clave]:+.1f})'
        celdas.append(texto.rjust(14))
    registro = ' '.join(nombre_de(m) for m in medida['registro'])
    return nombre[:30].ljust(31) + ''.join(celdas) + '  ' + registro


if __name__ == '__main__':
    argumentos = sys.argv[1:]
    referencia, ruta_referencia = None, None
    if '--referencia' in argumentos:
        posicion = argumentos.index('--referencia')
        ruta_referencia = argumentos[posicion + 1]
        del argumentos[posicion:posicion + 2]
        referencia = medir(ruta_referencia)
    print(''.ljust(31) + ''.join(titulo.rjust(14) for _, titulo, _ in COLUMNAS) + '  registro p10 mediana p90')
    if referencia is not None:
        print(fila('REFERENCIA ' + ruta_referencia.split('/')[-1], referencia))
    for ruta in argumentos:
        print(fila('/'.join(ruta.split('/')[-2:]), medir(ruta), referencia))
