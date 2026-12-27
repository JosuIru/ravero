#!/usr/bin/env python3
"""
AFINACIÓN POR NOTA (2026-11-16) — ¿esta pista desafina, y en qué notas?
============================================================================
El usuario: «las melodías de clarinete suenan como que desafinan a veces». La pregunta se respondió a mano tres
veces en una tarde, y la primera medida ENGAÑÓ: ventanas de 93 ms sobre las notas de 0,1 s de una kopanica mezclaban
cada nota con la siguiente y dieron un «saz +13 cents en el La#» que con ventanas de 46 ms era casi todo artefacto
(de 13 % de notas >15 c a 4 %). Esto lo hace siempre igual y con su control:
  · render de UNA pista sola (scripts/oido/renderizar.js --solo), o el WAV que se le pase;
  · altura con yin a ventana CORTA (1.024 muestras a 22.050 Hz = 46 ms, paso 6 ms) y puerta de energía (pyin con
    resolución fina no marca cuadros sonoros en renders; con la de defecto cuantiza a 10 cents);
  · notas = tramos de ≥80 ms en la misma nota redondeada; de cada una, la mediana de su TERCIO CENTRAL (fuera el
    deslizamiento de entrada y el de salida);
  · por nombre de nota, la desviación mediana frente al temperado (La 440): una nota SISTEMÁTICAMENTE alta o baja
    es lo que se oye como «desafina a veces».
CONTROL (--control): una secuencia sintética de notas de 0,1 s con armónicos y desafinaciones CONOCIDAS (+25 c en
una clase, 0 en el resto). Falla si no encuentra la desviada o si se inventa otra: así se sabe si la medida sirve
con notas tan cortas antes de acusar a un instrumento.
No juzga el vibrato ni el timbre: solo dónde cae la altura de cada nota.

Uso (con el venv del oído):
  npm run afinacion -- balkan:racenica:lead            # render de la pista sola (semilla 7, 40 s desde el 45) y medida
  npm run afinacion -- balkan:lead                     # sin cara: la que salga
  npm run afinacion -- archivo.wav [otro.wav ...]      # medir audio ya renderizado
  npm run afinacion -- --control                       # el control con desafinaciones conocidas
"""
import collections
import subprocess
import sys
from pathlib import Path

import librosa
import numpy as np

RAIZ = Path(__file__).resolve().parents[2]
FRECUENCIA = 22050
VENTANA = 1024
PASO = 128
NOTA_MINIMA_SEG = 0.08
UMBRAL_SE_OYE_C = 15
UMBRAL_SISTEMATICA_C = 8
SUELO_HZ = 80
SUELO_MIDI = float(librosa.hz_to_midi(SUELO_HZ))
NOMBRES = 'Do Do# Re Re# Mi Fa Fa# Sol Sol# La La# Si'.split()


def notas_de(audio):
    """[(midi_entero, desviación_c)] de cada nota: tercio central, ventana corta."""
    f0 = librosa.yin(audio, fmin=SUELO_HZ, fmax=2000, sr=FRECUENCIA, frame_length=VENTANA, hop_length=PASO)
    energia = librosa.feature.rms(y=audio, frame_length=VENTANA, hop_length=PASO)[0][:len(f0)]
    energia_db = 20 * np.log10(energia + 1e-9)
    alturas = librosa.hz_to_midi(f0)
    alturas[energia_db < np.percentile(energia_db, 95) - 25] = np.nan
    cuadro = PASO / FRECUENCIA
    tramos, inicio = [], None
    for indice in range(len(alturas) + 1):
        actual = round(alturas[indice]) if indice < len(alturas) and np.isfinite(alturas[indice]) else None
        if inicio is not None and actual != round(alturas[inicio]):
            if (indice - inicio) * cuadro >= NOTA_MINIMA_SEG:
                tramos.append((inicio, indice))
            inicio = None
        if inicio is None and actual is not None:
            inicio = indice
    notas = []
    for desde, hasta in tramos:
        tramo = alturas[desde:hasta]
        tramo = tramo[np.isfinite(tramo)]
        if len(tramo) < 6:
            continue
        centro = tramo[len(tramo) // 3: 2 * len(tramo) // 3 + 1]
        # Un tramo pegado al SUELO de la búsqueda (fmin = 80 Hz = midi 39,47) no es una nota: es soplo o cola que
        # yin no sabe leer y devuelve el límite. El 11-17 dio «Re# +46,3 c sistemática» idéntico en cuatro caras
        # celtas de flauta (midi 39, a 3 octavas por debajo de su banco): era esto, no la flauta.
        if np.median(centro) < SUELO_MIDI + 0.75:
            continue
        nota = int(round(np.median(centro)))
        notas.append((nota, float((np.median(centro) - nota) * 100)))
    return notas


def informe(nombre, notas):
    if not notas:
        print(f'== {nombre}: sin notas medibles')
        return {}
    desviaciones = np.array([d for _, d in notas])
    por_clase = collections.defaultdict(list)
    for nota, desviacion in notas:
        por_clase[nota % 12].append(desviacion)
    print(f'== {nombre} · {len(notas)} notas · mediana |{np.median(np.abs(desviaciones)):.1f}| c'
          f' · >{UMBRAL_SE_OYE_C} c: {np.mean(np.abs(desviaciones) > UMBRAL_SE_OYE_C) * 100:.0f} %'
          f' · >25 c: {np.mean(np.abs(desviaciones) > 25) * 100:.0f} %')
    medianas = {}
    for clase, valores in sorted(por_clase.items(), key=lambda par: -len(par[1])):
        mediana = float(np.median(valores))
        medianas[clase] = mediana
        aviso = '  ⚠ sistemática' if len(valores) >= 5 and abs(mediana) >= UMBRAL_SISTEMATICA_C else ''
        print(f'   {NOMBRES[clase]:5s} {len(valores):3d} notas · mediana {mediana:+5.1f} c{aviso}')
    return medianas


def control():
    """Notas de 0,1 s con armónicos; la clase La# va +25 c, el resto afinado. Debe salir solo La#."""
    azar = np.random.default_rng(7)
    escala = [57, 58, 59, 61, 62, 64, 66, 67]
    trozos = []
    for _ in range(240):
        nota = int(azar.choice(escala))
        cents = 25.0 if nota % 12 == 10 else 0.0
        frecuencia = librosa.midi_to_hz(nota) * 2 ** (cents / 1200)
        tiempo = np.arange(int(0.1 * FRECUENCIA)) / FRECUENCIA
        onda = sum(np.sin(2 * np.pi * frecuencia * armonico * tiempo) / armonico for armonico in range(1, 7))
        trozos.append(onda * np.minimum(1, np.minimum(tiempo / 0.005, (tiempo[-1] - tiempo) / 0.01 + 1e-9)))
    medianas = informe('CONTROL (La# +25 c, el resto 0, notas de 0,1 s)', notas_de(np.concatenate(trozos).astype(np.float32) * 0.3))
    desviada = medianas.get(10)
    resto = [abs(v) for clase, v in medianas.items() if clase != 10]
    bien = desviada is not None and 18 <= desviada <= 32 and resto and max(resto) < UMBRAL_SISTEMATICA_C
    print('✓ el control pasa: encuentra la nota desviada y no se inventa otras' if bien
          else '✗ el control FALLA: con notas así de cortas esta medida no sirve')
    return 0 if bien else 1


def renderizar(caso):
    partes = caso.split(':')
    genero, pista = partes[0], partes[-1]
    cara = partes[1] if len(partes) == 3 else None
    etiqueta = f'afinacion-{genero}-{cara or "cara"}-{pista}'
    orden = ['node', 'scripts/oido/renderizar.js', f'--generos={genero}', '--segundos=40', '--desde=45', '--semilla=7',
             f'--etiqueta={etiqueta}', f'--solo={pista}'] + ([f'--cara={cara}'] if cara else [])
    subprocess.run(orden, cwd=RAIZ, check=False, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    archivos = sorted((RAIZ / 'reportes' / 'oido' / 'wav' / etiqueta).glob('*.wav'))
    return archivos[0] if archivos else None


def main(argumentos):
    if not argumentos or argumentos[0] in ('-h', '--help'):
        print(__doc__)
        return 0
    if argumentos[0] == '--control':
        return control()
    for argumento in argumentos:
        ruta = Path(argumento)
        if ruta.suffix.lower() in ('.wav', '.flac', '.mp3'):
            audio, _ = librosa.load(str(ruta), sr=FRECUENCIA, mono=True)
            informe(ruta.name, notas_de(audio))
            continue
        archivo = renderizar(argumento)
        if not archivo:
            print(f'== {argumento}: el render no salió')
            continue
        audio, _ = librosa.load(str(archivo), sr=FRECUENCIA, mono=True)
        informe(argumento, notas_de(audio))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
