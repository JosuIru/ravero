#!/usr/bin/env python3
"""
HORNEAR LOOPS DE SOSTENIDO — puntos de bucle con la costura fundida en el archivo (2026-09-09).
============================================================================
EL PROBLEMA MEDIDO. Ningún manifest lleva loop points, así que las dos rutas de voz del motor
(trigger-one-shot y start-sample-voice) INVENTAN el bucle: del final del ataque al final del
sostenido, y Web Audio lo repite con un corte seco (no hay crossfade en AudioBufferSourceNode).
Con tomas de 1-2 s (saxo mediana 0,7 s, tuba 1,1, ney 1,3, violín solista 1,3, viola 1,5,
cello 2,0) eso es un clic o un bache por vuelta y un bombeo de nivel porque el sostenido
decae dentro del bucle. Es el "estirado" y el "suena a lata" que el usuario lleva oyendo.

QUÉ HACE, por cada archivo del manifest:
  1. Localiza el SOSTENIDO: tras el ataque (RMS ≥ 85 % del pico, +40 ms) hasta donde el RMS
     baja del 30 % del pico. Si queda menos de 0,30 s no hay bucle posible: se deja igual.
  2. Estima el PERIODO por autocorrelación en el centro del sostenido (50-2000 Hz).
  3. Elige la longitud del bucle: N periodos enteros, entre 0,15 y 1,0 s (bucles de ciclo
     único suenan a órgano; bucles largos meten más vida).
  4. Busca el ARRANQUE del bucle que minimiza la discontinuidad de la costura (lo que sigue a
     loopEnd debe parecerse a lo que sigue a loopStart) y el desnivel de RMS entre sus extremos.
  5. FUNDE la costura en el audio: los últimos `xf` ms del bucle se mezclan hacia el audio que
     precede a loopStart, así el salto loopEnd→loopStart es continuo. Corrige además la deriva
     de nivel dentro del bucle (rampa de ganancia, tope ±3 dB) para que no bombee.
  6. Escribe `ready-lite/<banco>-loop/<archivo>.flac` (misma longitud, misma profundidad) y
     reescribe el manifest: `file` nuevo + `loopStart`/`loopEnd` en segundos del archivo.
El motor (sampler-bank-loading → zona/capa → las dos rutas) usa esos puntos si existen; sin
ellos sigue con la heurística. Knob de vuelta en vivo: window.LOOPS_HORNEADOS = false.

QUÉ NO HACE: no alarga archivos (el peso del deploy no cambia), no toca bancos pulsados
(los `plucked` no buclan nunca), no inventa sostenido donde no lo hay.

Uso:  python3 scripts/build/hornear-loops.py sax tuba violin-lead [--escribir] [--xf-ms 30]
      Sin --escribir es simulación: imprime, por archivo, sostenido, periodo, bucle y costura.
"""
import argparse
import json
import math
import os
import shutil
import subprocess
import sys
import tempfile

import numpy as np

RAIZ = os.path.realpath(os.path.join(os.path.dirname(__file__), '..', '..'))
MANIFESTS = os.path.join(RAIZ, 'assets', 'multisamples')
READY = os.path.join(MANIFESTS, 'ready-lite')


def decodificar(ruta):
    """Devuelve (float32 mono, sample_rate, bits) vía ffmpeg — sirve para wav/flac/mp3/opus."""
    info = subprocess.run(['ffprobe', '-v', 'quiet', '-print_format', 'json', '-show_streams', ruta],
                          capture_output=True, text=True).stdout
    st = json.loads(info)['streams'][0]
    sr = int(st.get('sample_rate') or 44100)
    bits = int(st.get('bits_per_raw_sample') or st.get('bits_per_sample') or 16) or 16
    crudo = subprocess.run(['ffmpeg', '-v', 'quiet', '-i', ruta, '-ac', '1', '-f', 'f32le', '-'],
                           capture_output=True).stdout
    return np.frombuffer(crudo, dtype=np.float32).copy(), sr, bits


def escribir_flac(x, sr, bits, destino):
    x = np.clip(x, -1.0, 1.0).astype(np.float32)
    with tempfile.NamedTemporaryFile(suffix='.raw', delete=False) as t:
        t.write(x.tobytes()); tmp = t.name
    fmt = 's32' if bits > 16 else 's16'
    subprocess.run(['ffmpeg', '-v', 'quiet', '-y', '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', tmp,
                    '-sample_fmt', fmt, '-c:a', 'flac', destino], check=True)
    os.unlink(tmp)


def envolvente_rms(x, sr, salto_ms=10):
    salto = max(1, int(sr * salto_ms / 1000))
    n = len(x) // salto
    if n < 2:
        return np.array([float(np.sqrt(np.mean(x ** 2)) + 1e-12)]), salto
    y = x[:n * salto].reshape(n, salto)
    return np.sqrt(np.mean(y ** 2, axis=1)) + 1e-12, salto


def periodo_por_autocorrelacion(seg, sr):
    seg = seg - np.mean(seg)
    if np.max(np.abs(seg)) < 1e-6:
        return None
    n = len(seg)
    f = np.fft.rfft(seg, 2 * n)
    ac = np.fft.irfft(f * np.conj(f))[:n]
    ac /= (ac[0] + 1e-12)
    lo, hi = int(sr / 2000), int(sr / 50)
    if hi >= n or lo < 1:
        return None
    tramo = ac[lo:hi]
    k = int(np.argmax(tramo)) + lo
    if ac[k] < 0.3:
        return None
    # subarmónicos: si un múltiplo entero más largo correlaciona casi igual, quedarse con el más corto ya vale
    return k


def hornear_archivo(ruta, xf_ms, verboso=False):
    x, sr, bits = decodificar(ruta)
    if len(x) < sr * 0.4:
        return None, 'archivo demasiado corto'
    env, salto = envolvente_rms(x, sr)
    pico = float(np.max(env))
    if pico < 1e-4:
        return None, 'silencio'
    i_ataque = int(np.argmax(env >= 0.85 * pico))
    ini_sost = min(len(x) - 1, (i_ataque + 4) * salto)          # +40 ms tras alcanzar el pico
    por_encima = np.where(env >= 0.30 * pico)[0]
    fin_sost = int(por_encima[-1]) * salto if len(por_encima) else 0
    if fin_sost - ini_sost < 0.30 * sr:
        return None, f'sostenido corto ({(fin_sost - ini_sost) / sr:.2f}s)'
    centro = (ini_sost + fin_sost) // 2
    ventana = x[max(0, centro - 4096): centro + 4096]
    P = periodo_por_autocorrelacion(ventana, sr)
    if not P:
        return None, 'sin periodo claro'
    w = min(1024, max(256, int(0.02 * sr)))
    xf = int(sr * xf_ms / 1000)
    # El bucle tiene que dejar sitio a la ventana de comparación tras loopEnd y al crossfade
    # antes de loopStart; con sostenidos de 1 s eso deja bucles de ~0,8 s.
    L_max = min(int(1.0 * sr), fin_sost - ini_sost - w - xf - int(0.01 * sr))
    n_per_max = max(1, L_max // P)
    if n_per_max * P < 0.15 * sr:
        return None, f'bucle demasiado corto ({n_per_max * P / sr:.2f}s)'
    # VARIAS LONGITUDES, no solo la más larga (2026-09-16). Con el material de VSCO-2 el
    # bucle más largo posible daba costuras de 0,10-0,22 (clic por vuelta) mientras que en
    # la trompa y la tuba daba 0,006: la diferencia es el VIBRATO. Un bucle que no contiene
    # un número entero de ciclos de vibrato empalma una parte del ciclo con otra, y eso no
    # hay crossfade que lo arregle. En vez de medir el vibrato, se prueban ~10 longitudes
    # repartidas y gana la de mejor costura: si alguna cae en fase con el vibrato, se nota.
    candidatos_largo = sorted({max(1, int(n_per_max * f)) * P
                               for f in (1.0, 0.9, 0.8, 0.7, 0.6, 0.55, 0.5, 0.45, 0.4, 0.33)}
                              , reverse=True)
    candidatos_largo = [L for L in candidatos_largo if L >= 0.15 * sr] or [n_per_max * P]
    xf = min(candidatos_largo[-1] // 2, max(xf, 3 * P))   # al menos tres periodos: en graves 40 ms es UN ciclo
    mejor = None
    # Candidatos de arranque cada periodo; para cada uno se AFINA la longitud ±P/2 muestra a
    # muestra: el periodo de la autocorrelación tiene error de fracción de muestra y, tras
    # 150 vueltas, la costura cae en cualquier fase. Se puntúa la discontinuidad (lo que sigue
    # a loopEnd contra lo que sigue a loopStart) y el desnivel de RMS entre extremos.
    medio = max(1, P // 2)
    for L0 in candidatos_largo:
      for s in range(max(ini_sost, xf), fin_sost - L0 - medio - w, max(1, P)):
          a = x[s: s + w]
          ea = float(np.mean(a ** 2)) + 1e-9
          # todas las longitudes candidatas de una vez (vista deslizante, sin bucle Python)
          tramo = x[s + L0 - medio: s + L0 + medio + w]
          ventanas = np.lib.stride_tricks.sliding_window_view(tramo, w)[:2 * medio + 1]
          errores = np.mean((ventanas - a) ** 2, axis=1) / ea
          k = int(np.argmin(errores))
          err = float(errores[k]); L = L0 - medio + k
          r1 = float(np.sqrt(np.mean(x[s: s + L // 4] ** 2)) + 1e-9)
          r2 = float(np.sqrt(np.mean(x[s + 3 * L // 4: s + L] ** 2)) + 1e-9)
          desnivel = abs(math.log(r1 / r2))
          puntuacion = err + 0.6 * desnivel
          if mejor is None or puntuacion < mejor[0]:
              mejor = (puntuacion, s, err, desnivel, r1, r2, L)
    if mejor is None:
        return None, 'sin sitio para el bucle'
    _, s, err, desnivel, r1, r2, L = mejor
    # UN BUCLE EN EL RUIDO DE SALA NO ES UN BUCLE (2026-10-21, «alguna nota suena como afónica»):
    # en la viola de Iowa 36 de 104 bucles cayeron en la cola de silencio del archivo, a −50 dB del
    # pico, y la nota se apagaba en un soplo. Si el bucle queda más de 30 dB bajo el pico, no hay bucle.
    pico = float(np.abs(x).max()) + 1e-9
    nivel_bucle = float(np.sqrt(np.mean(x[s: s + L] ** 2)) + 1e-9)
    if 20 * math.log10(nivel_bucle / pico) < -30:
        return None, f'el bucle cae en la cola ({20 * math.log10(nivel_bucle / pico):.0f} dB bajo el pico)'
    y = x.copy()
    # rampa de ganancia dentro del bucle para que el final llegue al nivel del principio (tope ±3 dB)
    ratio = max(10 ** (-3 / 20), min(10 ** (3 / 20), r1 / r2))
    if abs(math.log(ratio)) > 0.02:
        rampa = np.linspace(1.0, ratio, L, dtype=np.float32)
        y[s: s + L] *= rampa
    # costura: los últimos xf del bucle se funden hacia lo que precede a loopStart
    if xf > 8 and s >= xf:
        t = np.arange(xf, dtype=np.float32) / xf
        peso = 0.5 - 0.5 * np.cos(np.pi * t)
        y[s + L - xf: s + L] = y[s + L - xf: s + L] * (1 - peso) + y[s - xf: s] * peso
    return dict(y=y, sr=sr, bits=bits, loopStart=s / sr, loopEnd=(s + L) / sr, periodo=P / sr,
                nPer=max(1, L // P), err=err, desnivel=desnivel, sost=(ini_sost / sr, fin_sost / sr), dur=len(x) / sr), None


def procesar_banco(banco, escribir, xf_ms):
    ruta_manifest = os.path.join(MANIFESTS, f'{banco}-manifest.json')
    if not os.path.exists(ruta_manifest):
        print(f'## {banco}: sin manifest'); return
    m = json.load(open(ruta_manifest, encoding='utf-8'))
    archivos = [f for f in m.get('files', []) if isinstance(f, dict) and f.get('file')]
    destino_dir = os.path.join(READY, f'{banco}-loop')
    if escribir:
        os.makedirs(destino_dir, exist_ok=True)
    ok = 0; sin = 0; errs = []; largos = []
    print(f'## {banco}: {len(archivos)} archivos')
    for f in archivos:
        origen = os.path.join(RAIZ, f['file'])
        if not os.path.exists(origen):
            print(f'   {f["file"]}: NO EXISTE'); sin += 1; continue
        res, motivo = hornear_archivo(origen, xf_ms)
        base = os.path.splitext(os.path.basename(origen))[0] + '.flac'
        if res is None:
            sin += 1
            if escribir:
                # se copia tal cual (transcodificado a flac) para que el banco viva entero en -loop
                x, sr, bits = decodificar(origen)
                escribir_flac(x, sr, bits, os.path.join(destino_dir, base))
                f['file'] = f'assets/multisamples/ready-lite/{banco}-loop/{base}'
                f.pop('loopStart', None); f.pop('loopEnd', None)
            print(f'   {base:28} sin bucle: {motivo}')
            continue
        ok += 1; errs.append(res['err']); largos.append(res['loopEnd'] - res['loopStart'])
        print(f'   {base:28} dur {res["dur"]:.2f}s sost {res["sost"][0]:.2f}-{res["sost"][1]:.2f} '
              f'f0 {1 / res["periodo"]:.0f}Hz bucle {res["loopStart"]:.3f}-{res["loopEnd"]:.3f} '
              f'({res["nPer"]} per) costura {res["err"]:.3f} desnivel {res["desnivel"] * 8.686:.1f}dB')
        if escribir:
            escribir_flac(res['y'], res['sr'], res['bits'], os.path.join(destino_dir, base))
            f['file'] = f'assets/multisamples/ready-lite/{banco}-loop/{base}'
            # 6 decimales = precisión de muestra: con 4 (1e-4 s ≈ 4 muestras) la costura fundida
            # quedaba 3 muestras al lado de donde salta el motor (medido en sax_51_pp).
            f['loopStart'] = round(res['loopStart'], 6)
            f['loopEnd'] = round(res['loopEnd'], 6)
    if escribir:
        m['__loops'] = (f'2026-09-09: loop points con costura fundida (hornear-loops.py, xf {xf_ms} ms): '
                        f'{ok} con bucle, {sin} sin sostenido suficiente (copiados tal cual)')
        json.dump(m, open(ruta_manifest, 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
        open(ruta_manifest, 'a', encoding='utf-8').write('\n')
    print(f'   → {ok} con bucle · {sin} sin · costura mediana {np.median(errs) if errs else 0:.3f} · '
          f'bucle mediano {np.median(largos) if largos else 0:.2f}s' + ('' if escribir else '   (simulación)'))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('bancos', nargs='+')
    ap.add_argument('--escribir', action='store_true')
    ap.add_argument('--xf-ms', type=float, default=40)
    a = ap.parse_args()
    if shutil.which('ffmpeg') is None:
        sys.exit('hace falta ffmpeg')
    for b in a.bancos:
        procesar_banco(b, a.escribir, a.xf_ms)


if __name__ == '__main__':
    main()
