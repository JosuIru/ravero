#!/usr/bin/env python3
"""
KIT DE CLUB — sintetizado OFFLINE con capas y procesado que en directo no nos podemos permitir.

Por qué existe (2026-09-09, frente 6 "sonido actual"): toda la batería de club del motor es
síntesis en tiempo real de un solo disparo. Un disco de house/EDM actual lleva palmada con
COLA de reverb, charles metálico en CAPAS, bombo con click y saturación. No hay pack CC0 con
909 moderna verificado (FreePats Synthesizer Percussion es vintage y trae un solo clap), así
que el kit se fabrica aquí, con nuestra licencia (ISC), como hacen los propios packs comerciales:
capas sintetizadas + procesado (reverb por convolución, saturación, envolventes) + variantes.

Salida: assets/multisamples/ready-lite/drumkit-club/<pieza>-v<banda>-<rr>.wav (3 bandas de
velocidad × 2 round-robin), 44,1 kHz, 16 bit, estéreo. Nombres iguales a los del kit de rock
para que loadVelocityLayers los cargue sin código nuevo. Determinista (semilla fija).

Uso: python3 scripts/build/generar-kit-club.py
"""
import os
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, fftconvolve

SR = 44100
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'assets', 'multisamples', 'ready-lite', 'drumkit-club')
rng = np.random.default_rng(909)


def t(seg):
    return np.arange(int(SR * seg)) / SR


def env_exp(n, tau):
    return np.exp(-np.arange(n) / (SR * tau))


def sos(kind, fc, order=2, fc2=None):
    if kind == 'bp':
        return butter(order, [fc, fc2], btype='bandpass', fs=SR, output='sos')
    return butter(order, fc, btype=kind, fs=SR, output='sos')


def saturar(x, drive):
    return np.tanh(x * (1 + drive)) / np.tanh(1 + drive)


def reverb(x, rt60, pre_ms=8.0, hp=250.0, lp=6000.0, mezcla=0.35):
    """Cola difusa por convolución con ruido exponencial (la sala de un disco, no la iglesia)."""
    n = int(SR * rt60 * 1.2)
    ir = rng.standard_normal((n, 2)) * env_exp(n, rt60 / 6.9)[:, None]
    ir = sosfilt(sos('high', hp), ir, axis=0)
    ir = sosfilt(sos('low', lp), ir, axis=0)
    ir[: int(SR * pre_ms / 1000)] = 0
    ir /= (np.abs(ir).sum(axis=0) / 40 + 1e-9)
    largo = len(x) + n - 1
    y = np.zeros((largo, 2))
    for c in range(2):
        y[:, c] = fftconvolve(x[:, c] if x.ndim == 2 else x, ir[:, c])[:largo]
    seco = np.zeros_like(y)
    seco[: len(x)] = x if x.ndim == 2 else np.stack([x, x], axis=1)
    return seco * (1 - mezcla) + y * mezcla


def estereo(x, ancho=0.0):
    if x.ndim == 2:
        return x
    if ancho <= 0:
        return np.stack([x, x], axis=1)
    ruido = sosfilt(sos('high', 3000), rng.standard_normal(len(x))) * ancho * 0.15 * np.abs(x)
    return np.stack([x + ruido, x - ruido], axis=1)


def normalizar(y, pico=0.89):
    m = np.max(np.abs(y)) + 1e-9
    return y / m * pico


def kick(vel, rr):
    """Bombo de club: seno con barrido de tono (click de 180 Hz al sub de 48), click de ruido
    filtrado de 3 ms, saturación suave y cola de sala muy corta."""
    dur = 0.55 + 0.1 * vel
    tt = t(dur)
    f0, f1 = 180 + 20 * rr, 47
    fase = 2 * np.pi * (f1 * tt + (f0 - f1) * 0.02 * (1 - np.exp(-tt / 0.02)))
    cuerpo = np.sin(fase) * env_exp(len(tt), 0.16 + 0.06 * vel)
    click = sosfilt(sos('bp', 1800, 2, 6000), rng.standard_normal(len(tt))) * env_exp(len(tt), 0.0025) * (0.5 + 0.5 * vel)
    x = saturar(cuerpo * (0.8 + 0.2 * vel) + click * 0.45, 0.6 + 0.8 * vel)
    y = reverb(estereo(x), 0.18, pre_ms=3, hp=120, lp=2500, mezcla=0.08)
    return normalizar(y, 0.85 + 0.1 * vel)


def clap(vel, rr):
    """Palmada de club: 4-5 ráfagas de ruido en banda (1-2,5 kHz) desfasadas 8-12 ms, capa de
    caja corta debajo y COLA de reverb de 0,9-1,2 s — la palmada de cualquier disco de house."""
    dur = 0.35
    tt = t(dur)
    x = np.zeros(len(tt))
    rafagas = 4 + (rr % 2)
    for i in range(rafagas):
        ini = int(SR * (0.009 + 0.0015 * rng.standard_normal()) * i)
        ruido = sosfilt(sos('bp', 900, 2, 2600 + 300 * i), rng.standard_normal(len(tt) - ini))
        x[ini:] += ruido * env_exp(len(tt) - ini, 0.02 if i < rafagas - 1 else 0.11) * (0.6 if i < rafagas - 1 else 1.0)
    # OÍDO 09-09 ("el snare un poco sucio"): la capa grave de caja (160-900 Hz) y la saturación
    # ensuciaban; capa más fina y más alta, casi sin saturación, cola más corta y con el grave fuera.
    caja = sosfilt(sos('bp', 300, 2, 1200), rng.standard_normal(len(tt))) * env_exp(len(tt), 0.03) * 0.2
    x = saturar(x * (0.7 + 0.3 * vel) + caja * vel, 0.12)
    y = reverb(estereo(x, 0.6), 0.65 + 0.2 * vel, pre_ms=14, hp=700, lp=7500, mezcla=0.32)
    return normalizar(y, 0.30 + 0.10 * vel)   # palmada: −6 dB (09-09) y −3 dB más tras el oído ('baja o arregla el clap')


def hat(vel, rr, abierto):
    """Charles metálico en capas: seis parciales cuadrados desafinados (3-9 kHz, la receta
    del 808/909) + ruido, paso alto a 6 kHz; cerrado 55-80 ms, abierto 300-450 ms con
    el 'tss' que respira."""
    dur = (0.42 + 0.08 * vel) if abierto else (0.06 + 0.03 * vel)
    tt = t(dur + 0.05)
    parciales = np.array([3.02, 3.61, 4.43, 5.27, 6.19, 8.83]) * 1000 * (1 + 0.004 * rr)
    x = np.zeros(len(tt))
    for k, f in enumerate(parciales):
        x += np.sign(np.sin(2 * np.pi * f * tt + k)) * (0.5 ** (k * 0.35))
    x = x / 4 + sosfilt(sos('high', 6000), rng.standard_normal(len(tt))) * 0.45
    x = sosfilt(sos('high', 4800, 4), x)
    x = sosfilt(sos('low', 14000, 2), x)   # sin el siseo por encima de 14 k (medido: centroide 13,8 k → chillón)
    tau = (0.14 + 0.05 * vel) if abierto else (0.022 + 0.008 * vel)
    x *= env_exp(len(tt), tau)
    x = saturar(x * (0.6 + 0.4 * vel), 0.2)
    y = estereo(x, 0.9)
    if abierto:
        y = reverb(y, 0.35, pre_ms=5, hp=3000, lp=12000, mezcla=0.15)
    return normalizar(y, 0.3 + 0.12 * vel)   # charles: −7 dB


def ride(vel, rr):
    tt = t(1.6)
    parciales = np.array([2.31, 3.17, 4.02, 5.44, 6.71, 7.93, 9.36]) * 1000 * (1 + 0.003 * rr)
    x = np.zeros(len(tt))
    for k, f in enumerate(parciales):
        x += np.sin(2 * np.pi * f * tt + k * 0.7) * (0.55 ** k)
    x += sosfilt(sos('high', 4000), rng.standard_normal(len(tt))) * 0.25
    x = sosfilt(sos('high', 1800, 2), x) * env_exp(len(tt), 0.45 + 0.1 * vel)
    ping = np.sin(2 * np.pi * 4400 * tt) * env_exp(len(tt), 0.01) * 0.6 * vel
    y = reverb(estereo(x * (0.5 + 0.5 * vel) + ping, 0.8), 0.6, pre_ms=6, hp=1500, lp=11000, mezcla=0.2)
    return normalizar(y, 0.32 + 0.1 * vel)   # ride


def crash(vel, rr):
    tt = t(2.4)
    x = sosfilt(sos('bp', 2500, 2, 12000), rng.standard_normal(len(tt)))
    parciales = np.array([2.9, 3.8, 5.1, 6.6, 8.7]) * 1000 * (1 + 0.005 * rr)
    for k, f in enumerate(parciales):
        x += np.sin(2 * np.pi * f * tt + k) * (0.5 ** k) * 0.3
    x *= env_exp(len(tt), 0.7 + 0.2 * vel)
    y = reverb(estereo(x * (0.5 + 0.5 * vel), 1.0), 1.4, pre_ms=10, hp=1200, lp=12000, mezcla=0.3)
    return normalizar(y, 0.36 + 0.12 * vel)   # crash


def snare909(vel, rr):
    """Caja 909 de club: cuerpo afinado (dos senos 180/330 Hz que caen) + ruido en banda 1-5 kHz con
    envolvente corta y un poco de saturación. Corta y seca: la palmada, con su cola, va aparte.
    (Oído 09-09: 'el snare y el clap suenan igual' — eran la MISMA muestra.)"""
    tt = t(0.32)
    cuerpo = (np.sin(2 * np.pi * (185 + 6 * rr) * tt * (1 + 0.6 * np.exp(-tt / 0.01))) * env_exp(len(tt), 0.045)
              + 0.5 * np.sin(2 * np.pi * 330 * tt) * env_exp(len(tt), 0.03))
    ruido = sosfilt(sos('bp', 1100, 2, 5200), rng.standard_normal(len(tt))) * env_exp(len(tt), 0.07 + 0.03 * vel)
    x = saturar(cuerpo * 0.6 + ruido * (0.55 + 0.45 * vel), 0.25)
    y = reverb(estereo(x, 0.3), 0.22, pre_ms=6, hp=500, lp=8000, mezcla=0.12)
    return normalizar(y, 0.5 + 0.16 * vel)


PIEZAS = {
    'kick': kick,
    'snare': snare909,        # caja 909 corta y seca
    'clap': clap,             # palmada con cola: pieza APARTE (antes era la 'caja' y clap y snare sonaban igual)
    'hihat': lambda v, r: hat(v, r, False),
    'hihat-open': lambda v, r: hat(v, r, True),
    'ride': ride,
    'crash': crash,
}


def main():
    os.makedirs(OUT, exist_ok=True)
    total = 0
    for pieza, fn in PIEZAS.items():
        for banda in (1, 2, 3):
            vel = {1: 0.45, 2: 0.75, 3: 1.0}[banda]
            for rr in (1, 2):
                y = fn(vel, rr)
                # Fade de 2 ms al final para no cortar a mitad de onda (lección de los chasquidos).
                nf = int(SR * 0.002)
                y[-nf:] *= np.linspace(1, 0, nf)[:, None]
                wavfile.write(os.path.join(OUT, f'{pieza}-v{banda}-{rr}.wav'), SR, (np.clip(y, -1, 1) * 32767).astype(np.int16))
                total += 1
    with open(os.path.join(OUT, 'SOURCE.txt'), 'w') as f:
        f.write('Kit de club sintetizado offline por scripts/build/generar-kit-club.py (mesa-mezclas, licencia ISC del proyecto).\n'
                'Capas: bombo seno+click+saturación, palmada 4-5 ráfagas + cola de reverb, charles metálico 6 parciales + ruido, ride y crash.\n'
                'Sin material de terceros. Regenerar: python3 scripts/build/generar-kit-club.py\n')
    print(f'{total} muestras en {os.path.relpath(OUT)}')


if __name__ == '__main__':
    main()
