#!/usr/bin/env python3
"""
APLANAR EL SWELL de las tomas que crecen en rampa
=================================================
Tercera pieza del trío: `ataque-de-los-bancos.py` MIDE, `recortar-crescendos.py` corta las
que entran desde silencio, y esto trata las que NO se pueden cortar — las que suenan desde
el primer instante y CRECEN durante segundos (medido: 30 de 36 sospechosos en violin/cello;
violin_78 arranca al 12 % del pico y sube durante 2,8 s).

En esas, recortar la cabecera no quita nada: el crescendo es el archivo entero. Y el motor
las dispara como una nota, así que lo que se oye no es un violín atacando sino un fantasma
que crece. La única forma de que tengan ataque es NIVELARLAS.

QUÉ HACE. Calcula la envolvente RMS, la suaviza (ventana larga, para no confundir el
vibrato ni los transitorios con la rampa) y aplica la ganancia inversa: donde la toma está
floja la sube, donde ya llegó la deja igual. El resultado tiene el mismo timbre —no se
toca el espectro— pero entra a nivel desde el principio.

CINCO CAUTELAS, porque esto reescribe los archivos fuente y es más invasivo que un recorte:
  1. SIMULACRO por defecto; sin --aplicar no escribe.
  2. TECHO DE GANANCIA (+12 dB por defecto, --max-db): sin él, el arranque casi mudo de un
     crescendo se multiplica por 20 y lo que sube es el ruido de sala, no el violín.
  3. NO AMPLIFICAR SILENCIO: por debajo del 2 % del pico la ganancia se congela — ahí no
     hay señal que levantar.
  4. SUAVIZADO LARGO (300 ms): con ventana corta la ganancia perseguiría cada oscilación
     del vibrato y lo aplanaría, que es justo el gesto que hace vivo a un arco.
  5. SIN CLIPPING: al final se comprueba el pico y, si hace falta, se escala todo.

El resultado se MIDE (t60 antes y después) y hay que ESCUCHARLO: nivelar una toma cambia
cómo respira, y eso no lo dice ninguna cifra.

Uso:
  python3 scripts/audit/aplanar-swells.py violin cello
  python3 scripts/audit/aplanar-swells.py violin cello --aplicar
  python3 scripts/audit/aplanar-swells.py violin --max-db 9 --aplicar
"""
import sys, os, json, subprocess, shutil, tempfile
import numpy as np

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

FRECUENCIA_ANALISIS = 8000
MS_VENTANA = 5
UMBRAL_PICO_T60 = 0.60
UMBRAL_ARRANQUE = 0.25
MS_SUAVIZADO = 300
MS_INTACTOS = 30          # el propio ataque no se toca
SUELO_SENAL = 0.02        # por debajo de esto no hay señal que levantar
UMBRAL_SWELL_MS = 500.0


def leer_pcm(ruta_audio, frecuencia):
    try:
        crudo = subprocess.run(
            ['ffmpeg', '-v', 'quiet', '-i', ruta_audio, '-ac', '1',
             '-ar', str(frecuencia), '-f', 'f32le', '-'],
            capture_output=True, timeout=120).stdout
    except (subprocess.SubprocessError, OSError):
        return None
    if len(crudo) < 16:
        return None
    return np.frombuffer(crudo, dtype='<f4').astype(np.float64)


def datos_de_envolvente(muestras, frecuencia):
    tam = max(1, (frecuencia * MS_VENTANA) // 1000)
    recorte = muestras[:muestras.size // tam * tam]
    if recorte.size < tam:
        return None
    rms = np.sqrt((recorte.reshape(-1, tam) ** 2).mean(axis=1))
    pico = float(rms.max())
    if pico <= 1e-6:
        return None
    def cruce(fraccion):
        idx = np.nonzero(rms >= fraccion * pico)[0]
        return float(idx[0]) * MS_VENTANA if idx.size else None
    return {'rms': rms, 'pico': pico, 'tam': tam,
            't60_ms': cruce(UMBRAL_PICO_T60), 'arranque_ms': cruce(UMBRAL_ARRANQUE)}


def es_swell(medida):
    """Suena desde el principio pero tarda en llegar: no se cura recortando."""
    if not medida or medida['t60_ms'] is None or medida['t60_ms'] <= UMBRAL_SWELL_MS:
        return False
    arranque = medida['arranque_ms'] if medida['arranque_ms'] is not None else medida['t60_ms']
    return (medida['t60_ms'] - max(0.0, arranque - 20)) > UMBRAL_SWELL_MS


def aplanar(ruta_abs, max_db):
    """Nivela la rampa conservando el timbre. Devuelve (t60_antes, t60_despues) o None."""
    frecuencia = 48000
    try:
        sondeo = subprocess.run(['ffprobe', '-v', 'quiet', '-select_streams', 'a:0',
                                 '-show_entries', 'stream=sample_rate', '-of', 'csv=p=0', ruta_abs],
                                capture_output=True, timeout=30).stdout.decode().strip()
        if sondeo.isdigit():
            frecuencia = int(sondeo)
    except (subprocess.SubprocessError, OSError, ValueError):
        pass

    muestras = leer_pcm(ruta_abs, frecuencia)
    if muestras is None or muestras.size < frecuencia // 10:
        return None
    medida = datos_de_envolvente(muestras, frecuencia)
    if not medida:
        return None
    t60_antes = medida['t60_ms']

    # Envolvente suavizada por media móvil larga: la rampa, sin el vibrato.
    ventanas_suavizado = max(3, int(MS_SUAVIZADO / MS_VENTANA))
    nucleo = np.ones(ventanas_suavizado) / ventanas_suavizado
    suave = np.convolve(medida['rms'], nucleo, mode='same')
    objetivo = float(np.percentile(suave, 90))          # el nivel "de régimen" de la toma
    if objetivo <= 1e-6:
        return None

    suelo = SUELO_SENAL * medida['pico']
    ganancia_por_ventana = np.where(suave > suelo, objetivo / np.maximum(suave, 1e-9), 1.0)
    ganancia_por_ventana = np.clip(ganancia_por_ventana, 1.0, 10 ** (max_db / 20.0))
    # El ataque se queda como está: subirlo sería inventarle un transitorio que no grabó nadie.
    ventanas_intactas = max(1, int(MS_INTACTOS / MS_VENTANA))
    ganancia_por_ventana[:ventanas_intactas] = 1.0
    # Suavizar la propia curva de ganancia (evita escalones audibles entre ventanas).
    ganancia_por_ventana = np.convolve(ganancia_por_ventana, nucleo, mode='same')
    ganancia_por_ventana = np.maximum(ganancia_por_ventana, 1.0)

    # A resolución de muestra, por interpolación lineal entre centros de ventana.
    centros = (np.arange(ganancia_por_ventana.size) + 0.5) * medida['tam']
    ganancia = np.interp(np.arange(muestras.size), centros, ganancia_por_ventana,
                         left=ganancia_por_ventana[0], right=ganancia_por_ventana[-1])
    salida = muestras * ganancia

    pico_final = float(np.abs(salida).max())
    if pico_final > 0.99:
        salida = salida * (0.99 / pico_final)

    medida_final = datos_de_envolvente(salida, frecuencia)
    t60_despues = medida_final['t60_ms'] if medida_final else None

    # SOLO SE ESCRIBE SI MEJORA (2026-08-22, cazado en la prueba sobre copias). No todo t60
    # alto es una rampa: cello_74_ff tiene la envolvente irregular con un ACENTO aislado al
    # final, y como el t60 se mide contra el pico GLOBAL, ese acento solo ya dispara la
    # métrica. Aplanarlo no bajaba el t60 ni un milisegundo (1585 → 1590) y en cambio subía
    # el nivel general hasta rozar el techo (pico 0,81 → 0,94). Es decir: la lista de
    # "swells" incluye falsos positivos, y el único filtro fiable es hacer la cuenta y
    # mirar si de verdad mejora. Si no baja al menos un 30 %, el archivo se queda como está.
    if t60_antes is None or t60_despues is None or t60_despues > 0.70 * t60_antes:
        return ('sin-mejora', t60_antes, t60_despues)

    extension = os.path.splitext(ruta_abs)[1].lower()
    codec = ['-c:a', 'flac'] if extension == '.flac' else ['-c:a', 'pcm_s16le']
    with tempfile.NamedTemporaryFile(suffix=extension, delete=False) as tmp:
        ruta_tmp = tmp.name
    try:
        proceso = subprocess.run(
            ['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(frecuencia), '-ac', '1',
             '-i', 'pipe:0'] + codec + [ruta_tmp],
            input=salida.astype('<f4').tobytes(), capture_output=True, timeout=180)
        if proceso.returncode != 0 or os.path.getsize(ruta_tmp) < 1024:
            return None
        shutil.move(ruta_tmp, ruta_abs)
        return ('aplanada', t60_antes, t60_despues)
    except (subprocess.SubprocessError, OSError):
        return None
    finally:
        if os.path.exists(ruta_tmp):
            try:
                os.unlink(ruta_tmp)
            except OSError:
                pass


def archivos_del_banco(banco):
    ruta = os.path.join(RAIZ, f'assets/multisamples/{banco}-manifest.json')
    if not os.path.exists(ruta):
        return []
    with open(ruta, 'r', encoding='utf-8') as fh:
        manifest = json.load(fh)
    salida = []
    for entrada in manifest.get('files') or []:
        if isinstance(entrada, dict) and entrada.get('file'):
            salida.append(entrada['file'])
        elif isinstance(entrada, str):
            salida.append(entrada)
    return salida


def main():
    bancos = [a for a in sys.argv[1:] if not a.startswith('--')]
    aplicar = '--aplicar' in sys.argv
    max_db = 12.0
    if '--max-db' in sys.argv:
        try:
            max_db = float(sys.argv[sys.argv.index('--max-db') + 1])
        except (IndexError, ValueError):
            pass
    if not bancos:
        print('Indica al menos un banco. Ej: violin cello')
        return 1

    print(f'APLANAR EL SWELL — techo de ganancia +{max_db:.0f} dB · '
          f'{"APLICANDO" if aplicar else "SIMULACRO (usa --aplicar para escribir)"}\n')

    tocadas = fallos = sin_mejora = 0
    for banco in bancos:
        rutas = archivos_del_banco(banco)
        if not rutas:
            print(f'{banco}: sin manifest o sin tomas.')
            continue
        print(f'── {banco}')
        for ruta_rel in rutas:
            ruta_abs = os.path.join(RAIZ, ruta_rel)
            if not os.path.exists(ruta_abs):
                continue
            muestras = leer_pcm(ruta_abs, FRECUENCIA_ANALISIS)
            if muestras is None:
                continue
            medida = datos_de_envolvente(muestras, FRECUENCIA_ANALISIS)
            if medida is None or not es_swell(medida) or medida['t60_ms'] is None:
                continue
            nombre = os.path.basename(ruta_rel)
            if not aplicar:
                tocadas += 1
                print(f'   · {nombre}: t60 {medida["t60_ms"]:.0f} ms → se aplanaría')
                continue
            resultado = aplanar(ruta_abs, max_db)
            if not resultado:
                fallos += 1
                print(f'   ✗ {nombre}: falló, archivo intacto')
            elif resultado[0] == 'sin-mejora':
                sin_mejora += 1
                _, antes, despues = resultado
                muestra_despues = f'{despues:.0f}' if despues is not None else '?'
                print(f'   ~ {nombre}: t60 {antes:.0f} → {muestra_despues} ms sin aplanar lo suficiente '
                      f'(acento tardío, no rampa) → sin tocar')
            else:
                tocadas += 1
                _, antes, despues = resultado
                print(f'   ✓ {nombre}: t60 {antes:.0f} → {despues:.0f} ms')

    print(f'\n{"Aplanadas" if aplicar else "Se aplanarían"}: {tocadas} · '
          f'sin mejora (intactas): {sin_mejora} · fallos: {fallos}')
    if tocadas and aplicar:
        print('Ahora: `npm run audit:ataque` y ESCUCHAR — nivelar cambia cómo respira la toma.')
    return 0


if __name__ == '__main__':
    sys.exit(main())
