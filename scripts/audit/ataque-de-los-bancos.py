#!/usr/bin/env python3
"""
LA VARA DEL ATAQUE — ¿qué bancos tienen tomas que ENTRAN EN CRESCENDO?
======================================================================
Origen (plan 2026-08-13, "sitar y travesera fatal"): de las 77 tomas de transverse-flute,
20 eran CRESCENDOS de hasta 1,8 s hasta el pico. Al dispararlas como nota, el ataque no
existía y "la flauta parecía una cuerda". Se curaron recortándolas al ataque con ffmpeg.
El split de UIowa que las produjo alimenta más bancos (violin, cello, sax, oboe…), así que
la pregunta abierta era si dejó más crescendos por ahí. Esto lo mide.

QUÉ MIDE. Por cada toma, el tiempo hasta el 60 % del pico de la envolvente RMS (t60), en
ventanas de 5 ms sobre el audio decodificado a mono 8 kHz — de sobra para una envolvente;
lo que se busca son cientos de milisegundos, no transitorios finos.

CÓMO LEERLO, que aquí es fácil equivocarse: **un t60 alto NO es un defecto por sí solo**.
Un violín con arco, un pad o un órgano entran despacio porque así se tocan, y esa entrada
es su timbre. Lo que delata una toma inservible es el crescendo LARGO — el instrumento
arranca en pianissimo y llega al fuerte medio segundo después — porque el motor la dispara
como si fuera una nota con ataque y lo que se oye es un fantasma que crece.
Por eso la salida no da un veredicto por archivo suelto sino el reparto del banco: cuántas
tomas pasan de 250 ms y cuántas de 500. Un banco con el 5 % es normal; el que tenía la
travesera (26 %) es el patrón a buscar. Y se comparan bancos ENTRE SÍ en la misma tanda:
sin ese contraste, "el violín tiene 300 ms de media" no significa nada.

OJO: mide el ARCHIVO, no lo que suena. Si el motor recorta por offset o el clamp de la
zona lo tapa, el defecto puede no llegar al altavoz — y al revés. La acusación de esta
sonda es una HIPÓTESIS que se confirma escuchando la toma.

Uso:
  python3 scripts/audit/ataque-de-los-bancos.py                 # los del split UIowa + control
  python3 scripts/audit/ataque-de-los-bancos.py --todos
  python3 scripts/audit/ataque-de-los-bancos.py violin cello
"""
import sys, os, json, glob, subprocess
import numpy as np

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
FRECUENCIA_ANALISIS = 8000
MS_VENTANA = 5
UMBRAL_PICO = 0.60          # "ha llegado" = 60 % del pico de la envolvente
MS_SOSPECHOSO = 250
MS_GRAVE = 500

# Los que salieron del mismo split que la travesera, más ella como CONTROL ya curado:
# si el barrido no la marca limpia, la vara está mal calibrada y no hay que creerse el resto.
BANCOS_POR_DEFECTO = ['violin', 'cello', 'sax', 'sax-tenor', 'oboe', 'clarinet',
                      'trumpet', 'flute', 'transverse-flute']


def envolvente_t60_ms(ruta_audio):
    """Devuelve (t60_ms, duracion_ms) o None si el archivo no se puede decodificar."""
    try:
        crudo = subprocess.run(
            ['ffmpeg', '-v', 'quiet', '-i', ruta_audio, '-ac', '1',
             '-ar', str(FRECUENCIA_ANALISIS), '-f', 's16le', '-'],
            capture_output=True, timeout=60).stdout
    except (subprocess.SubprocessError, OSError):
        return None
    if len(crudo) < 4:
        return None
    muestras = np.frombuffer(crudo, dtype='<i2').astype(np.float32) / 32768.0
    if muestras.size < FRECUENCIA_ANALISIS // 100:
        return None
    tam_ventana = max(1, (FRECUENCIA_ANALISIS * MS_VENTANA) // 1000)
    sobra = muestras.size % tam_ventana
    if sobra:
        muestras = muestras[:-sobra]
    ventanas = muestras.reshape(-1, tam_ventana)
    rms = np.sqrt((ventanas ** 2).mean(axis=1))
    pico = float(rms.max())
    if pico <= 1e-5:
        return None                      # silencio: no es un ataque lento, es una toma vacía
    llegadas = np.nonzero(rms >= UMBRAL_PICO * pico)[0]
    if llegadas.size == 0:
        return None
    t60_ms = float(llegadas[0]) * MS_VENTANA
    duracion_ms = (muestras.size / FRECUENCIA_ANALISIS) * 1000.0
    return t60_ms, duracion_ms


def archivos_del_banco(ruta_manifest):
    try:
        with open(ruta_manifest, 'r', encoding='utf-8') as fh:
            manifest = json.load(fh)
    except (OSError, ValueError):
        return []
    entradas = manifest.get('files') or []
    rutas = []
    for entrada in entradas:
        if isinstance(entrada, dict) and entrada.get('file'):
            rutas.append(entrada['file'])
        elif isinstance(entrada, str):
            rutas.append(entrada)
    return rutas


def main():
    argumentos = [a for a in sys.argv[1:] if not a.startswith('--')]
    todos = '--todos' in sys.argv

    manifests = sorted(glob.glob(os.path.join(RAIZ, 'assets/multisamples/*-manifest.json')))
    def nombre_de(ruta):
        return os.path.basename(ruta).replace('-manifest.json', '')

    if argumentos:
        elegidos = [m for m in manifests if nombre_de(m) in argumentos]
    elif todos:
        elegidos = manifests
    else:
        elegidos = [m for m in manifests if nombre_de(m) in BANCOS_POR_DEFECTO]

    if not elegidos:
        print('Ningún banco coincide. Usa --todos o nombres de banco (sin -manifest.json).')
        return 1

    print(f'LA VARA DEL ATAQUE — {len(elegidos)} bancos · t60 = ms hasta el {int(UMBRAL_PICO*100)} % del pico\n')
    print(f'{"banco":22}{"tomas":>7}{"mediana":>9}{"p90":>8}{">250ms":>9}{">500ms":>9}  peor toma')
    print('─' * 100)

    filas = []
    for ruta_manifest in elegidos:
        banco = nombre_de(ruta_manifest)
        medidas = []
        for ruta_rel in archivos_del_banco(ruta_manifest):
            ruta_abs = os.path.join(RAIZ, ruta_rel)
            if not os.path.exists(ruta_abs):
                continue
            medida = envolvente_t60_ms(ruta_abs)
            if medida:
                medidas.append((medida[0], os.path.basename(ruta_rel)))
        if not medidas:
            print(f'{banco:22}{"—":>7}  (sin tomas legibles: manifest apuntando a archivos ausentes)')
            continue
        valores = np.array([m[0] for m in medidas])
        lentas = int((valores > MS_SOSPECHOSO).sum())
        muy_lentas = int((valores > MS_GRAVE).sum())
        peor = max(medidas, key=lambda m: m[0])
        filas.append({
            'banco': banco, 'tomas': len(medidas),
            'mediana': float(np.median(valores)), 'p90': float(np.percentile(valores, 90)),
            'pct_lentas': 100.0 * lentas / len(medidas),
            'pct_muy_lentas': 100.0 * muy_lentas / len(medidas),
            'peor_ms': peor[0], 'peor_archivo': peor[1],
        })
        print(f'{banco:22}{len(medidas):>7}{np.median(valores):>8.0f}m{np.percentile(valores,90):>7.0f}m'
              f'{100.0*lentas/len(medidas):>8.1f}%{100.0*muy_lentas/len(medidas):>8.1f}%  '
              f'{peor[1]} ({peor[0]:.0f} ms)')

    if filas:
        peores = sorted(filas, key=lambda f: f['pct_lentas'], reverse=True)[:3]
        print('\nA revisar primero (mayor fracción de tomas que entran tarde):')
        for f in peores:
            print(f'  · {f["banco"]}: {f["pct_lentas"]:.1f} % pasa de {MS_SOSPECHOSO} ms '
                  f'({f["pct_muy_lentas"]:.1f} % pasa de {MS_GRAVE}); peor {f["peor_archivo"]} a {f["peor_ms"]:.0f} ms')
        print('\nRecordatorio: esto es una HIPÓTESIS por archivo, no un veredicto. Un ataque lento')
        print('puede ser el timbre del instrumento (arco, pad, órgano). Antes de recortar nada,')
        print('escuchar la toma señalada y compararla con una del mismo banco que salga rápida.')

        destino = os.path.join(RAIZ, 'reportes')
        os.makedirs(destino, exist_ok=True)
        salida = os.path.join(destino, 'ataque-de-los-bancos.json')
        with open(salida, 'w', encoding='utf-8') as fh:
            json.dump({'umbralMs': MS_SOSPECHOSO, 'bancos': filas}, fh, indent=2, ensure_ascii=False)
        print(f'\nInforme: {os.path.relpath(salida, RAIZ)}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
