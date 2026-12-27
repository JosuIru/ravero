#!/usr/bin/env python3
"""
COMPARAR CON REFERENCIA (2026-10-20) — ¿en qué se diferencia nuestro render de la grabación real, A LA VISTA?
============================================================================
Iguala la sonoridad de una referencia y de uno o varios renders del motor y los abre en Sonic
Visualiser, en paneles con el tiempo sincronizado: espectrograma y espectro uno encima del otro.

Por qué igualar: el que suena más fuerte parece mejor, siempre. El 10-19 la psy de referencia iba
5,5 dB por encima de nuestro goa, y así no hay forma de juzgar el bombo ni el bajo. Todo sale a
-14 LUFS integrados en WAV de coma flotante (subir no recorta nada: el pico pasa de 0 dBFS
sin deformarse, y Sonic Visualiser lo reproduce tal cual).

Lo que habría enseñado de un vistazo el 10-19: el pico del bombo en 27 Hz frente a 48, los +5,5 dB
en 150-400 Hz y la forma plana sin break. Las medidas de abajo (LUFS, rango de sonoridad, pico real,
crest) son las de ffmpeg/sox; el juicio sigue siendo del oído.

Acepta archivos (wav, webm, mp3, ogg, flac) o carpetas: una de referencias/<genero>/ toma la
grabación más reciente, y una de reportes/oido/wav/<render>/ toma su WAV principal y, si están, los
stems -drums/-music como paneles aparte.

Uso: npm run comparar -- referencias/goa reportes/oido/wav/goa-s7
     npm run comparar -- ref.webm render.wav --png      # además, espectrogramas PNG (para leerlos sin abrir nada)
     npm run comparar -- ref.wav render.wav --sin-abrir # solo medir e igualar
     npm run comparar -- ref.wav render.wav --audacity  # en Audacity, una pista cada uno (medidores LSP)
A CIEGAS no es esto: es ronda-ciega.html, que ya iguala, recorta y baraja.
Lo igualado queda en reportes/oido/comparar/<fecha-hora>/.
"""
import argparse
import math
import re
import shutil
import subprocess
import sys
from datetime import datetime
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
SONORIDAD_OBJETIVO_LUFS = -14.0
EXTENSIONES_DE_AUDIO = {'.wav', '.webm', '.mp3', '.ogg', '.oga', '.opus', '.flac', '.m4a'}


def resolver_entrada(ruta_dada):
    """Devuelve [(etiqueta, archivo)] para un archivo o una carpeta."""
    ruta = Path(ruta_dada)
    if not ruta.is_absolute():
        ruta = (Path.cwd() / ruta) if (Path.cwd() / ruta).exists() else RAIZ / ruta
    if ruta.is_file():
        return [(ruta.stem, ruta)]
    if not ruta.is_dir():
        sys.exit(f'no existe: {ruta_dada}')
    audios = [archivo for archivo in ruta.iterdir() if archivo.suffix.lower() in EXTENSIONES_DE_AUDIO]
    if not audios:
        sys.exit(f'sin audio en {ruta_dada}')
    stems = sorted(archivo for archivo in audios if re.search(r'-(drums|music)$', archivo.stem))
    principales = [archivo for archivo in audios if archivo not in stems]
    if principales and not ruta.is_relative_to(RAIZ / 'referencias'):
        # Carpeta de render: el WAV principal y sus stems, con el nombre de la carpeta delante (todos se llaman <genero>-s7).
        principal = sorted(principales)[0]
        return [(f'{ruta.name}-{principal.stem}', principal)] + [(f'{ruta.name}-{stem.stem}', stem) for stem in stems]
    # Carpeta de referencias: la grabación más reciente.
    reciente = max(audios, key=lambda archivo: archivo.stat().st_mtime)
    return [(reciente.stem, reciente)]


def medir_sonoridad(archivo):
    salida = subprocess.run(
        ['ffmpeg', '-hide_banner', '-nostats', '-i', str(archivo), '-af', 'ebur128=peak=true', '-f', 'null', '-'],
        capture_output=True, text=True).stderr
    # El resumen va al final; las líneas por bloque de 100 ms también llevan «I:», por eso se lee desde «Summary».
    resumen = salida[salida.rfind('Summary'):]
    def valor(patron):
        encontrado = re.search(patron, resumen)
        return float(encontrado.group(1)) if encontrado else None
    return {
        'lufs': valor(r'I:\s+(-?[\d.]+) LUFS'),
        'rango': valor(r'LRA:\s+(-?[\d.]+) LU'),
        'pico_real': valor(r'Peak:\s+(-?[\d.]+|-inf) dBFS'),
    }


def medir_crest(archivo_wav):
    # Pico sobre RMS, de la columna general de sox stats (en estéreo sox deja «Crest factor» general en
    # blanco, así que se resta). Mucho crest = pegada; poco = aplastado por el limitador.
    salida = subprocess.run(['sox', str(archivo_wav), '-n', 'stats'], capture_output=True, text=True).stderr
    pico = re.search(r'^Pk lev dB\s+(-?[\d.]+)', salida, re.MULTILINE)
    rms = re.search(r'^RMS lev dB\s+(-?[\d.]+)', salida, re.MULTILINE)
    if not (pico and rms):
        return {'crest_db': None}
    return {'crest_db': float(pico.group(1)) - float(rms.group(1))}


def igualar(archivo, lufs_medidos, destino):
    ganancia = SONORIDAD_OBJETIVO_LUFS - lufs_medidos
    subprocess.run(
        ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', str(archivo),
         '-af', f'volume={ganancia:.2f}dB', '-ar', '44100', '-c:a', 'pcm_f32le', str(destino)],
        check=True)
    return ganancia


def dibujar_espectrograma(archivo_wav, titulo, destino_png, frecuencia_maxima_hz):
    # A 22 kHz de muestreo los graves ocupan una franja de pocos píxeles; remuestrear a 2×frecuencia_maxima
    # estira esa franja a toda la altura (el bombo en 27 frente a 48 Hz del 10-19 solo se ve así).
    subprocess.run(
        ['sox', str(archivo_wav), '-n', 'remix', '-', 'rate', str(2 * frecuencia_maxima_hz), 'spectrogram',
         '-x', '1600', '-y', '513', '-z', '90', '-t', titulo, '-o', str(destino_png)],
        check=True)


def formatear(numero, sufijo):
    return f'{numero:6.1f} {sufijo}' if isinstance(numero, float) else f'{"—":>6} {sufijo}'


def main():
    analizador = argparse.ArgumentParser(description=(__doc__ or '').strip().split('\n')[0])
    analizador.add_argument('entradas', nargs='+', help='referencia primero; luego uno o varios renders')
    analizador.add_argument('--png', action='store_true', help='espectrogramas PNG de cada uno')
    analizador.add_argument('--sin-abrir', action='store_true', help='no abrir Sonic Visualiser')
    analizador.add_argument('--audacity', action='store_true', help='abrir en Audacity en vez de Sonic Visualiser')
    argumentos = analizador.parse_args()

    for herramienta in ('ffmpeg', 'sox'):
        if not shutil.which(herramienta):
            sys.exit(f'falta {herramienta}')

    pistas = [pista for entrada in argumentos.entradas for pista in resolver_entrada(entrada)]
    carpeta = RAIZ / 'reportes/oido/comparar' / datetime.now().strftime('%Y-%m-%d-%Hh%M%S')
    carpeta.mkdir(parents=True, exist_ok=True)

    print(f'\nIgualado a {SONORIDAD_OBJETIVO_LUFS:.0f} LUFS → {carpeta.relative_to(RAIZ)}/\n')
    print(f'  {"":4}{"pista":38} {"LUFS":>10} {"rango":>9} {"pico real":>11} {"crest":>9} {"ganancia":>10}')
    igualados = []
    for indice, (etiqueta, archivo) in enumerate(pistas):
        sonoridad = medir_sonoridad(archivo)
        if sonoridad['lufs'] is None:
            print(f'  ⚠ {etiqueta}: ffmpeg no pudo medirlo (¿silencio?)')
            continue
        destino = carpeta / f'{indice + 1:02d}-{etiqueta}.wav'
        ganancia = igualar(archivo, sonoridad['lufs'], destino)
        crest = medir_crest(destino)
        marca = 'REF ' if indice == 0 else '    '
        print(f'  {marca}{etiqueta[:38]:38} {formatear(sonoridad["lufs"], "LUFS")} {formatear(sonoridad["rango"], "LU")}'
              f' {formatear(sonoridad["pico_real"], "dBTP")} {formatear(crest["crest_db"], "dB")} {ganancia:+8.1f} dB')
        igualados.append(destino)
        if argumentos.png:
            titulo = f'{etiqueta} (igualado a {SONORIDAD_OBJETIVO_LUFS:.0f} LUFS)'
            dibujar_espectrograma(destino, titulo, destino.with_suffix('.png'), 11025)
            dibujar_espectrograma(destino, f'{titulo}, graves 0-500 Hz', destino.with_name(f'{destino.stem}-graves.png'), 500)

    print('\n  rango = cuánto cambia la sonoridad a lo largo del tema (forma plana ≈ 2 LU, con break ≥ 6);'
          '\n  crest = pico sobre RMS (pegada); ganancia = lo que se le sumó para igualar.')
    if argumentos.png:
        print(f'  espectrogramas: {carpeta.relative_to(RAIZ)}/*.png')

    if argumentos.sin_abrir or not igualados:
        pass
    elif argumentos.audacity:
        if not shutil.which('audacity'):
            sys.exit('falta audacity (apt install audacity)')
        # Una lista .lof abre todos los archivos como pistas del MISMO proyecto (sin «window» = sin ventana nueva):
        # solo y silencio por pista para cambiar de una a otra, y Efecto → LSP para medir loudness y espectro.
        lista = carpeta / 'pistas.lof'
        lista.write_text(''.join(f'file "{igualado}"\n' for igualado in igualados), encoding='utf-8')
        subprocess.Popen(['audacity', str(lista)],
                         stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
        print('\n  Audacity: botón Solo de cada pista para alternar; Analizar/Efecto → LSP para medidores.')
    else:
        if not shutil.which('sonic-visualiser'):
            sys.exit('falta sonic-visualiser (apt install sonic-visualiser)')
        # Cada archivo más allá del primero entra como pane nuevo, con el tiempo enlazado.
        subprocess.Popen(['sonic-visualiser', *map(str, igualados)],
                         stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
        print('\n  Sonic Visualiser: en cada panel, menú Layer → Add Spectrogram (o Add Melodic Range'
              '\n  Spectrogram, que detalla los graves) y Add Spectrum para el espectro del instante.')
    print()


if __name__ == '__main__':
    main()
