#!/usr/bin/env python3
"""
RECORTE AL ATAQUE de las tomas que entran en CRESCENDO
======================================================
Compañera de `ataque-de-los-bancos.py`: aquella MIDE y esta CORTA. El caso que la motiva
es el de transverse-flute (20 de 77 tomas eran crescendos de hasta 1,8 s, "la flauta
parecía una cuerda"), que se curó recortando al ataque a mano con ffmpeg; esto hace lo
mismo de forma reproducible y con salvaguardas.

QUÉ HACE. Para cada toma cuyo t60 supere el umbral, busca dónde EMPIEZA de verdad el
sonido —el primer instante en que la envolvente RMS llega al 25 % del pico— y corta ahí,
dejando 20 ms de margen por delante para no comerse el propio ataque, con un fundido de
entrada de 8 ms que evita el clic del corte en seco.

TRES SALVAGUARDAS, porque esto reescribe los archivos fuente del banco:
  1. SIMULACRO por defecto. Sin --aplicar no toca nada, solo dice qué haría.
  2. RESTO MÍNIMO. Si tras el corte quedan menos de 400 ms de audio, la toma NO se toca y
     se informa como NO RESCATABLE: un crescendo cuyo pico está al final no tiene una nota
     dentro que salvar, y recortarlo deja un trocito que suena peor que el problema. El
     caso extremo medido es violin_78.wav: 2830 ms de subida sobre 3085 ms totales.
  3. El banco debe estar VERSIONADO en git antes de correr esto (los de ready-lite lo
     están por excepción explícita del .gitignore), que es la única vuelta atrás real.

NO toca el manifest: las zonas siguen apuntando a los mismos archivos, solo que ahora
empiezan cuando empieza el sonido.

Uso:
  python3 scripts/audit/recortar-crescendos.py violin cello            # simulacro
  python3 scripts/audit/recortar-crescendos.py violin cello --aplicar
  python3 scripts/audit/recortar-crescendos.py violin --umbral 1000 --aplicar
"""
import sys, os, json, subprocess, shutil, tempfile
import numpy as np

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

FRECUENCIA_ANALISIS = 8000
MS_VENTANA = 5
UMBRAL_PICO_T60 = 0.60
UMBRAL_ARRANQUE = 0.25        # "aquí empieza el sonido"
MS_MARGEN = 20                # no comerse el propio ataque
MS_FUNDIDO = 8                # anticlic
MS_RESTO_MINIMO = 400         # por debajo de esto la toma no es rescatable


def envolvente(ruta_audio):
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
    tam = max(1, (FRECUENCIA_ANALISIS * MS_VENTANA) // 1000)
    sobra = muestras.size % tam
    if sobra:
        muestras = muestras[:-sobra]
    if muestras.size < tam:
        return None
    rms = np.sqrt((muestras.reshape(-1, tam) ** 2).mean(axis=1))
    pico = float(rms.max())
    if pico <= 1e-5:
        return None
    def primer_cruce(fraccion):
        idx = np.nonzero(rms >= fraccion * pico)[0]
        return float(idx[0]) * MS_VENTANA if idx.size else None
    return {
        't60_ms': primer_cruce(UMBRAL_PICO_T60),
        'arranque_ms': primer_cruce(UMBRAL_ARRANQUE),
        'duracion_ms': (muestras.size / FRECUENCIA_ANALISIS) * 1000.0,
    }


def archivos_del_banco(banco):
    ruta_manifest = os.path.join(RAIZ, f'assets/multisamples/{banco}-manifest.json')
    if not os.path.exists(ruta_manifest):
        return []
    with open(ruta_manifest, 'r', encoding='utf-8') as fh:
        manifest = json.load(fh)
    rutas = []
    for entrada in manifest.get('files') or []:
        if isinstance(entrada, dict) and entrada.get('file'):
            rutas.append(entrada['file'])
        elif isinstance(entrada, str):
            rutas.append(entrada)
    return rutas


def recortar(ruta_abs, desde_ms):
    """Reescribe el archivo empezando en desde_ms, con fundido anticlic. True si salió bien."""
    extension = os.path.splitext(ruta_abs)[1].lower()
    codec = ['-c:a', 'flac'] if extension == '.flac' else ['-c:a', 'pcm_s16le']
    with tempfile.NamedTemporaryFile(suffix=extension, delete=False) as tmp:
        ruta_tmp = tmp.name
    try:
        resultado = subprocess.run(
            ['ffmpeg', '-v', 'error', '-y', '-ss', f'{desde_ms/1000.0:.4f}', '-i', ruta_abs,
             '-af', f'afade=t=in:st=0:d={MS_FUNDIDO/1000.0:.4f}'] + codec + [ruta_tmp],
            capture_output=True, timeout=120)
        if resultado.returncode != 0 or os.path.getsize(ruta_tmp) < 1024:
            return False
        shutil.move(ruta_tmp, ruta_abs)
        return True
    except (subprocess.SubprocessError, OSError):
        return False
    finally:
        if os.path.exists(ruta_tmp):
            try:
                os.unlink(ruta_tmp)
            except OSError:
                pass


def main():
    bancos = [a for a in sys.argv[1:] if not a.startswith('--')]
    aplicar = '--aplicar' in sys.argv
    umbral_ms = 500.0
    if '--umbral' in sys.argv:
        try:
            umbral_ms = float(sys.argv[sys.argv.index('--umbral') + 1])
        except (IndexError, ValueError):
            pass
    if not bancos:
        print('Indica al menos un banco. Ej: violin cello')
        return 1

    print(f'RECORTE AL ATAQUE — umbral t60 > {umbral_ms:.0f} ms · '
          f'{"APLICANDO" if aplicar else "SIMULACRO (usa --aplicar para escribir)"}\n')

    recortadas = no_rescatables = fallidas = 0
    for banco in bancos:
        rutas = archivos_del_banco(banco)
        if not rutas:
            print(f'{banco}: sin manifest o sin tomas.')
            continue
        print(f'── {banco} ({len(rutas)} tomas declaradas)')
        for ruta_rel in rutas:
            ruta_abs = os.path.join(RAIZ, ruta_rel)
            if not os.path.exists(ruta_abs):
                continue
            medida = envolvente(ruta_abs)
            if not medida or medida['t60_ms'] is None or medida['t60_ms'] <= umbral_ms:
                continue
            arranque = medida['arranque_ms'] if medida['arranque_ms'] is not None else medida['t60_ms']
            corte = max(0.0, arranque - MS_MARGEN)
            resto = medida['duracion_ms'] - corte
            nombre = os.path.basename(ruta_rel)
            # ¿ES SIQUIERA UN PROBLEMA DE ARRANQUE? (2026-08-22, medido en violin/cello).
            # Hay dos patologías distintas que el t60 no separa y que piden arreglos opuestos:
            #   - CRESCENDO DESDE SILENCIO: la toma empieza muda y el sonido entra tarde.
            #     Recortar la cabecera lo cura — es lo que le pasaba a transverse-flute.
            #   - SWELL: la toma suena desde el primer momento (violin_78 arranca al 12 % del
            #     pico) y CRECE en rampa a lo largo de segundos. Aquí el recorte no quita
            #     nada: el corte propuesto son 5-240 ms sobre una rampa de 0,5-2,8 s, así que
            #     tras cortar el t60 seguiría igual de alto. Recortarlas sería un cambio
            #     destructivo y además inútil.
            # La distinción es si el sonido YA está presente cuando arranca la toma.
            t60_tras_corte = medida['t60_ms'] - corte
            if t60_tras_corte > umbral_ms:
                no_rescatables += 1
                print(f'   ~ {nombre}: t60 {medida["t60_ms"]:.0f} ms pero arranca al sonido en '
                      f'{arranque:.0f} ms → SWELL, no crescendo desde silencio: recortar dejaría '
                      f't60 en {t60_tras_corte:.0f} ms. Sin tocar.')
                continue
            if resto < MS_RESTO_MINIMO:
                no_rescatables += 1
                print(f'   ⊘ {nombre}: t60 {medida["t60_ms"]:.0f} ms, corte en {corte:.0f} ms '
                      f'dejaría {resto:.0f} ms → NO RESCATABLE, sin tocar')
                continue
            if aplicar:
                if recortar(ruta_abs, corte):
                    recortadas += 1
                    print(f'   ✓ {nombre}: t60 {medida["t60_ms"]:.0f} ms → cortado en {corte:.0f} ms '
                          f'(quedan {resto:.0f} ms)')
                else:
                    fallidas += 1
                    print(f'   ✗ {nombre}: ffmpeg falló, archivo intacto')
            else:
                recortadas += 1
                print(f'   · {nombre}: t60 {medida["t60_ms"]:.0f} ms → cortaría en {corte:.0f} ms '
                      f'(quedarían {resto:.0f} ms)')

    print(f'\n{"Recortadas" if aplicar else "Se recortarían"}: {recortadas} · '
          f'no rescatables: {no_rescatables} · fallos: {fallidas}')
    if recortadas and aplicar:
        print('Ahora: `npm run audit:ataque` para confirmar que el reparto baja, y ESCUCHAR')
        print('un par de las tocadas — el recorte cambia el timbre y eso no lo dice una cifra.')
    return 0


if __name__ == '__main__':
    sys.exit(main())
