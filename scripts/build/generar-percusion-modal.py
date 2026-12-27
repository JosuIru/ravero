#!/usr/bin/env python3
"""
PERCUSIÓN MODAL — los kits de mundo que el motor pedía y no tenía (frente 5 del plan de síntesis,
docs/PLAN-SINTESIS-2026-09-09.md).
============================================================================
EL HUECO, medido el 2026-09-09 cruzando lo que declara cada género con lo que existe en disco:
flamenco pide cajón y palmas, indio tabla, celta bodhrán, balcánico tapan, árabe riq y bendir —
y ninguno tiene banco. Todos suenan hoy con el bombo y la caja del kit acústico occidental
afinados de otra manera. Es la razón de que la BASE de esos géneros comparta "aire de máquina"
aunque sus solistas ya tengan idioma propio.

POR QUÉ SINTETIZARLOS Y NO BUSCARLOS: no hay packs CC0 verificados de tabla ni de cajón con
capas; y un parche es de las cosas que mejor se sintetizan, porque su sonido ES un puñado de
modos de vibración con sus decaimientos. Mismo molde que el kit de club (generar-kit-club.py):
se fabrica OFFLINE con procesado que en directo no nos podemos permitir, con licencia propia.

EL MODELO. Cada golpe es una suma de modos (frecuencia, decaimiento, amplitud, paneo) excitados
por un golpe de mano o baqueta, más tres cosas que son las que lo hacen sonar a piel y no a
campana:
  · MODOS DE MEMBRANA reales: una piel circular ideal vibra en los ceros de Bessel
    (1 · 1,594 · 2,136 · 2,296 · 2,653 · 2,918 · 3,156 …), inarmónicos — por eso un tom no
    tiene "nota". La tabla, en cambio, lleva el syahi (la pasta negra del centro) que carga la
    membrana y ACERCA sus modos a la serie armónica (1 · 2 · 3 · 4): por eso la tabla SÍ afina,
    y por eso aquí cada instrumento trae su propia lista.
  · GLISSANDO DE TENSIÓN: al golpear fuerte, la piel se tensa y el tono SUBE y vuelve a caer en
    decenas de milisegundos (la no linealidad de membrana). En el bayan de la tabla y en el
    bodhrán, además, la mano/muñeca cambia la tensión durante la nota: eso es el `glide`.
  · GOLPE: ruido corto filtrado (el contacto de la mano o la baqueta) más el "aire" de la caja.
    Sin él, los modos solos suenan a sintetizador de campanas.
La dinámica no es solo volumen: al subir la banda de velocidad sube el brillo (más peso en los
modos altos), el glissando y la dureza del golpe — que es justo lo que un banco de una capa no
puede dar.

SALIDA: assets/multisamples/ready-lite/<kit>/<pieza>-v<banda>-<rr>.wav — 3 bandas de velocidad ×
2 round robin, 44,1 kHz, 16 bit, estéreo. Nombres de pieza IGUALES a los del resto de kits
(kick/snare/hihat/hihat-open/clap) para que loadVelocityLayers los cargue sin código nuevo.
Determinista (semilla por kit).

Uso:  python3 scripts/build/generar-percusion-modal.py [flamenco tabla bodhran tapan riq]
      (sin argumentos: todos)
"""
import os
import sys

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

SR = 44100
RAIZ = os.path.join(os.path.dirname(__file__), '..', '..')
READY = os.path.join(RAIZ, 'assets', 'multisamples', 'ready-lite')

# Ceros de Bessel normalizados: los modos de una membrana circular ideal (piel sin cargar).
BESSEL = [1.0, 1.594, 2.136, 2.296, 2.653, 2.918, 3.156, 3.501, 3.600, 4.060]
# Serie casi armónica de la tabla: el syahi carga el centro y alinea los modos (por eso afina).
ARMONICA = [1.0, 2.0, 3.0, 4.0, 5.0, 6.0]


def sos(kind, fc, order=2, fc2=None):
    if kind == 'bp':
        return butter(order, [fc, fc2], btype='bandpass', fs=SR, output='sos')
    return butter(order, fc, btype=kind, fs=SR, output='sos')


def golpe_modal(f0, modos, taus, amps, dur, glide=0.0, glide_tau=0.02, rng=None, inarmonicidad=0.0):
    """Suma de modos con decaimiento exponencial y glissando de tensión común."""
    n = int(SR * dur)
    t = np.arange(n) / SR
    # El glissando multiplica la FASE de todos los modos: sube `glide` (en semitonos) y decae.
    if glide:
        desviacion = glide * np.exp(-t / glide_tau)
        fase_extra = np.cumsum(np.power(2.0, desviacion / 12.0) - 1.0) / SR
    else:
        fase_extra = 0.0
    x = np.zeros(n)
    for m, tau, a in zip(modos, taus, amps):
        f = f0 * m
        if inarmonicidad:
            f *= 1.0 + inarmonicidad * (m - 1) ** 2 * 0.001
        if f > SR * 0.45:
            continue
        fase = 2 * np.pi * f * (t + (fase_extra if np.ndim(fase_extra) else 0.0))
        # cada modo entra con su fase: dos golpes nunca suman igual (el "no suena clonado")
        if rng is not None:
            fase = fase + rng.uniform(0, 2 * np.pi)
        x += a * np.exp(-t / tau) * np.sin(fase)
    return x


def contacto(dur, brillo, dureza, rng, hp=1200):
    """El golpe: ruido corto filtrado (mano, dedo o baqueta) — sin esto suena a campana."""
    n = int(SR * dur)
    r = rng.standard_normal(n)
    r = sosfilt(sos('highpass', hp), r)
    r = sosfilt(sos('lowpass', 2000 + 12000 * brillo), r)
    return r * np.exp(-np.arange(n) / (SR * (0.0035 + 0.011 * (1 - dureza))))


def aire_de_caja(dur, f, q_tau, rng):
    """La resonancia de la caja de aire (cajón, bodhrán, darbuka): ruido en un paso banda."""
    n = int(SR * dur)
    r = rng.standard_normal(n)
    r = sosfilt(sos('bp', max(40, f * 0.7), fc2=min(SR * 0.45, f * 1.5)), r)
    return r * np.exp(-np.arange(n) / (SR * q_tau))


def estereo(x, pan=0.0, ancho=0.12, rng=None):
    """Mono → estéreo con un poco de anchura (dos micros: uno cerca, otro con retardo corto)."""
    izq = x * np.sqrt(0.5 * (1 - pan))
    der = x * np.sqrt(0.5 * (1 + pan))
    if ancho > 0:
        retardo = int(SR * 0.0008 * (1 + (rng.random() if rng is not None else 0.5)))
        der = np.concatenate([np.zeros(retardo), der[:-retardo] if retardo else der])
        der = der * (1 - ancho * 0.35) + izq * (ancho * 0.2)
    return np.stack([izq, der], axis=1)


def normalizar(x, pico=0.72):
    m = float(np.max(np.abs(x)))
    return x * (pico / m) if m > 1e-9 else x


def escribir(kit, pieza, banda, rr, x):
    d = os.path.join(READY, kit)
    os.makedirs(d, exist_ok=True)
    y = np.clip(x, -1, 1)
    wavfile.write(os.path.join(d, f'{pieza}-v{banda}-{rr}.wav'), SR, (y * 32767).astype(np.int16))


# ── LOS KITS ──────────────────────────────────────────────────────────────────
# Cada pieza es una función (banda 0..2, rr, rng) → señal estéreo. La banda sube brillo,
# glissando y dureza del golpe, no solo el nivel.

def kit_flamenco(pieza, banda, rr, rng):
    """Cajón (grave y golpe), palmas (sordas y claras) y nudillos."""
    v = [0.5, 0.75, 1.0][banda]
    if pieza == 'kick':                      # cajón: el bajo, mano abierta en el centro
        x = golpe_modal(78, [1, 1.9, 2.8, 4.1], [0.22, 0.11, 0.07, 0.045],
                        [1.0, 0.35, 0.2, 0.12], 0.5, glide=1.6 * v, glide_tau=0.016, rng=rng)
        x += aire_de_caja(0.5, 95, 0.11, rng) * 0.5          # la caja de madera respira
        x += contacto(0.5, 0.25 + 0.3 * v, 0.5, rng, hp=500) * 0.35 * v
    elif pieza == 'snare':                   # cajón: el GOLPE en la esquina (con bordones)
        x = golpe_modal(215, BESSEL[:6], [0.055, 0.035, 0.025, 0.02, 0.016, 0.013],
                        [1.0, 0.6, 0.45, 0.3, 0.22, 0.16], 0.32, glide=2.2 * v, rng=rng)
        n = int(SR * 0.32)
        bordones = sosfilt(sos('bp', 1800, fc2=7000), rng.standard_normal(n))
        x += bordones * np.exp(-np.arange(n) / (SR * (0.035 + 0.02 * v))) * (0.55 + 0.25 * v)
        x += contacto(0.32, 0.5 + 0.4 * v, 0.75, rng, hp=1500) * 0.6 * v
    elif pieza == 'clap':                    # palmas CLARAS: manos planas, tres impactos
        n = int(SR * 0.42)
        x = np.zeros(n)
        for k, retardo in enumerate([0.0, 0.008 + rr * 0.002, 0.018 + rr * 0.003]):
            i = int(SR * retardo)
            g = 1.0 if k == 0 else 0.55 - 0.12 * k
            p = sosfilt(sos('bp', 900, fc2=4200 + 1200 * v), rng.standard_normal(n - i))
            x[i:] += p * np.exp(-np.arange(n - i) / (SR * 0.012)) * g
        cola = sosfilt(sos('bp', 700, fc2=3000), rng.standard_normal(n))
        x += cola * np.exp(-np.arange(n) / (SR * 0.075)) * 0.28   # la palma de la peña, no una sola
    elif pieza == 'hihat':                   # nudillos sobre la madera (el contratiempo del cajón)
        x = golpe_modal(1650, [1, 1.7, 2.4], [0.012, 0.009, 0.007], [1.0, 0.5, 0.3], 0.09, rng=rng)
        x += contacto(0.09, 0.8, 0.9, rng, hp=2500) * 0.8
    elif pieza == 'hihat-open':              # palmas SORDAS (manos huecas): el contrapunto grave
        n = int(SR * 0.3)
        p = sosfilt(sos('bp', 300, fc2=1400), rng.standard_normal(n))
        x = p * np.exp(-np.arange(n) / (SR * 0.03)) * 1.0
        x += golpe_modal(240, [1, 1.6], [0.04, 0.03], [0.5, 0.3], 0.3, rng=rng)
    else:
        return None
    pan = {'kick': 0.0, 'snare': -0.08, 'clap': 0.18, 'hihat': 0.22, 'hihat-open': -0.2}[pieza]
    return estereo(normalizar(x) * (0.55 + 0.45 * v), pan=pan, rng=rng)


def kit_tabla(pieza, banda, rr, rng):
    """Tabla: bayan (ge, con glissando de muñeca) y dayan (na, tin, tun) — modos casi armónicos."""
    v = [0.5, 0.75, 1.0][banda]
    if pieza == 'kick':                      # GE / GHE: el bayan grave, la mano modula la tensión
        x = golpe_modal(85, [1, 2.1, 3.2], [0.42, 0.16, 0.09], [1.0, 0.28, 0.12], 0.7,
                        glide=-3.4 * v, glide_tau=0.09, rng=rng)   # el tono CAE: la muñeca suelta
        x += aire_de_caja(0.7, 110, 0.13, rng) * 0.35
        x += contacto(0.7, 0.2, 0.35, rng, hp=300) * 0.3 * v
    elif pieza == 'snare':                   # DHA: bayan y dayan a la vez, el golpe pleno
        x = golpe_modal(85, [1, 2.1], [0.3, 0.12], [0.7, 0.2], 0.5, glide=-2.6 * v, glide_tau=0.07, rng=rng)
        x += golpe_modal(320, ARMONICA, [0.26, 0.2, 0.15, 0.11, 0.08, 0.06],
                         [1.0, 0.55, 0.35, 0.22, 0.14, 0.09], 0.5, glide=1.4 * v, rng=rng)
        x += contacto(0.5, 0.55 + 0.35 * v, 0.7, rng, hp=1200) * 0.45 * v
    elif pieza == 'hihat':                   # NA / TIN: dedo en el borde, agudo y CORTO (afina)
        x = golpe_modal(640, ARMONICA[:4], [0.06, 0.045, 0.03, 0.022],
                        [1.0, 0.5, 0.28, 0.16], 0.16, glide=0.9 * v, rng=rng)
        x += contacto(0.16, 0.75 + 0.2 * v, 0.85, rng, hp=2200) * 0.5 * v
    elif pieza == 'hihat-open':              # TUN: dayan abierto en el centro, resuena y afina
        x = golpe_modal(320, ARMONICA, [0.42, 0.3, 0.2, 0.14, 0.1, 0.07],
                        [1.0, 0.45, 0.25, 0.15, 0.09, 0.06], 0.7, glide=1.1 * v, rng=rng)
        x += contacto(0.7, 0.5, 0.6, rng, hp=1500) * 0.3 * v
    else:
        return None
    pan = {'kick': -0.12, 'snare': 0.0, 'hihat': 0.16, 'hihat-open': 0.12}[pieza]
    return estereo(normalizar(x) * (0.5 + 0.5 * v), pan=pan, rng=rng)


def kit_bodhran(pieza, banda, rr, rng):
    """Bodhrán: piel de cabra golpeada con el cipín; la mano de dentro cambia la tensión."""
    v = [0.5, 0.75, 1.0][banda]
    if pieza == 'kick':                      # golpe grave (mano abierta detrás)
        x = golpe_modal(96, BESSEL[:5], [0.3, 0.14, 0.09, 0.07, 0.05],
                        [1.0, 0.4, 0.24, 0.16, 0.1], 0.55, glide=-2.2 * v, glide_tau=0.05, rng=rng)
        x += aire_de_caja(0.55, 120, 0.1, rng) * 0.45
        x += contacto(0.55, 0.3, 0.45, rng, hp=400) * 0.4 * v
    elif pieza == 'snare':                   # el cipín cerca del aro: seco y con madera
        x = golpe_modal(190, BESSEL[:6], [0.075, 0.05, 0.035, 0.028, 0.022, 0.018],
                        [1.0, 0.55, 0.4, 0.28, 0.2, 0.14], 0.3, glide=2.6 * v, rng=rng)
        x += contacto(0.3, 0.6 + 0.3 * v, 0.85, rng, hp=1800) * 0.7 * v
    elif pieza == 'hihat':                   # punta del cipín: el tap del tresillo del jig
        x = golpe_modal(420, BESSEL[:4], [0.028, 0.02, 0.015, 0.012], [1.0, 0.5, 0.3, 0.2], 0.12, rng=rng)
        x += contacto(0.12, 0.8, 0.9, rng, hp=2600) * 0.75
    elif pieza == 'hihat-open':              # el barrido del cipín hacia el borde (roll)
        n = int(SR * 0.26)
        r = sosfilt(sos('bp', 600, fc2=5200), rng.standard_normal(n))
        x = r * np.exp(-np.arange(n) / (SR * 0.05)) * 0.8
        x += golpe_modal(210, BESSEL[:4], [0.09, 0.06, 0.04, 0.03], [0.6, 0.35, 0.2, 0.14], 0.26, rng=rng)
    else:
        return None
    pan = {'kick': 0.0, 'snare': -0.1, 'hihat': 0.18, 'hihat-open': 0.1}[pieza]
    return estereo(normalizar(x) * (0.55 + 0.45 * v), pan=pan, rng=rng)


def kit_tapan(pieza, banda, rr, rng):
    """Tapan/davul balcánico: maza grave por un lado, vara fina por el otro."""
    v = [0.5, 0.75, 1.0][banda]
    if pieza == 'kick':                      # la MAZA: el golpe que mueve la plaza
        x = golpe_modal(62, BESSEL[:5], [0.38, 0.18, 0.11, 0.08, 0.06],
                        [1.0, 0.38, 0.22, 0.14, 0.1], 0.7, glide=-1.8 * v, glide_tau=0.06, rng=rng)
        x += aire_de_caja(0.7, 75, 0.16, rng) * 0.55
        x += contacto(0.7, 0.22, 0.3, rng, hp=250) * 0.45 * v
    elif pieza == 'snare':                   # la VARA (çubuk): fina, seca, casi un chasquido
        x = golpe_modal(300, BESSEL[:6], [0.04, 0.028, 0.02, 0.016, 0.013, 0.011],
                        [1.0, 0.6, 0.42, 0.3, 0.22, 0.16], 0.22, glide=3.2 * v, rng=rng)
        x += contacto(0.22, 0.75 + 0.2 * v, 0.95, rng, hp=2400) * 0.85 * v
    elif pieza == 'hihat':                   # el repique de la vara entre golpes
        x = golpe_modal(520, BESSEL[:4], [0.02, 0.015, 0.012, 0.01], [1.0, 0.5, 0.3, 0.2], 0.1, rng=rng)
        x += contacto(0.1, 0.85, 0.95, rng, hp=3000) * 0.8
    else:
        return None
    pan = {'kick': 0.0, 'snare': 0.14, 'hihat': 0.2}[pieza]
    return estereo(normalizar(x) * (0.55 + 0.45 * v), pan=pan, rng=rng)


def kit_riq(pieza, banda, rr, rng):
    """Riq y bendir árabes: parche pequeño con sonajas y marco grande con bordón."""
    v = [0.5, 0.75, 1.0][banda]
    if pieza == 'kick':                      # DUM del bendir: grave con el bordón zumbando
        x = golpe_modal(88, BESSEL[:5], [0.28, 0.13, 0.09, 0.07, 0.05],
                        [1.0, 0.4, 0.24, 0.15, 0.1], 0.5, glide=-2.0 * v, glide_tau=0.05, rng=rng)
        n = int(SR * 0.5)
        bordon = sosfilt(sos('bp', 250, fc2=1400), rng.standard_normal(n))
        x += bordon * np.exp(-np.arange(n) / (SR * 0.09)) * 0.4 * (0.6 + 0.4 * v)   # el snare del bendir
        x += contacto(0.5, 0.3, 0.5, rng, hp=400) * 0.35 * v
    elif pieza == 'snare':                   # TAK del riq: borde seco + las sonajas saltando
        x = golpe_modal(430, BESSEL[:5], [0.03, 0.022, 0.017, 0.013, 0.011],
                        [1.0, 0.55, 0.38, 0.25, 0.18], 0.2, glide=2.8 * v, rng=rng)
        x += sonajas(0.2, v, rng) * 0.8
        x += contacto(0.2, 0.8, 0.95, rng, hp=2600) * 0.7 * v
    elif pieza == 'hihat':                   # las sonajas solas (el shake continuo del riq)
        x = sonajas(0.14, v, rng, reparto=0.012)   # el shake corto ya se abre un poco
    elif pieza == 'hihat-open':              # sacudida larga
        x = sonajas(0.34, v, rng, tau=0.12, reparto=0.075)
    else:
        return None
    pan = {'kick': 0.0, 'snare': 0.1, 'hihat': 0.24, 'hihat-open': -0.18}[pieza]
    return estereo(normalizar(x) * (0.55 + 0.45 * v), pan=pan, rng=rng)


def sonajas(dur, v, rng, tau=0.035, reparto=0.006):
    """Pares de chapas: muchos impactos metálicos brevísimos, no un ruido blanco filtrado.
    `reparto` = desviación en segundos de cuándo cae cada chapa. En un TAK caen todas juntas
    (6 ms); en un SHAKE la mano sacude y siguen sonando durante toda la nota — con el reparto
    corto el shake duraba 28 ms medidos, o sea que no era un shake."""
    n = int(SR * dur)
    x = np.zeros(n)
    cuantas = int((9 + 14 * v) * max(1, reparto / 0.006) ** 0.7)
    for _ in range(cuantas):
        i = int(abs(rng.normal(0, SR * reparto)))
        if i >= n - 64:
            continue
        f = rng.uniform(4200, 9500)
        largo = min(n - i, int(SR * 0.02))
        t = np.arange(largo) / SR
        x[i:i + largo] += np.sin(2 * np.pi * f * t) * np.exp(-t / 0.004) * rng.uniform(0.3, 1.0)
    x *= np.exp(-np.arange(n) / (SR * tau))
    return sosfilt(sos('highpass', 3000), x)


KITS = {
    'flamenco': ('drumkit-flamenco', kit_flamenco, 1936,
                 'Cajón (bajo y golpe), palmas claras y sordas, nudillos.'),
    'tabla': ('drumkit-tabla', kit_tabla, 1947,
              'Tabla: ge (bayan con glissando), dha, na/tin y tun — modos casi armónicos por el syahi.'),
    'bodhran': ('drumkit-bodhran', kit_bodhran, 1963,
                'Bodhrán con cipín: grave, aro, punta y barrido.'),
    'tapan': ('drumkit-tapan', kit_tapan, 1971,
              'Tapan/davul: maza grave y vara fina.'),
    'riq': ('drumkit-riq', kit_riq, 1958,
            'Riq y bendir: dum con bordón, tak con sonajas, shake.'),
}
PIEZAS = ['kick', 'snare', 'hihat', 'hihat-open', 'clap']


def main():
    pedidos = [a for a in sys.argv[1:] if not a.startswith('-')] or list(KITS)
    for nombre in pedidos:
        if nombre not in KITS:
            print(f'## {nombre}: no existe (hay: {", ".join(KITS)})')
            continue
        carpeta, fn, semilla, desc = KITS[nombre]
        rng = np.random.default_rng(semilla)
        escritos = 0
        for pieza in PIEZAS:
            for banda in range(3):
                for rr in (1, 2):
                    x = fn(pieza, banda, rr, rng)
                    if x is None:
                        continue
                    escribir(carpeta, pieza, banda + 1, rr, x)
                    escritos += 1
        d = os.path.join(READY, carpeta)
        if escritos:
            with open(os.path.join(d, 'SOURCE.txt'), 'w', encoding='utf-8') as f:
                f.write(f'{desc}\n\nSintetizado por modos (scripts/build/generar-percusion-modal.py, 2026-09-09).\n'
                        f'Licencia: propia del proyecto (ISC), como el kit de club. Semilla {semilla}: reproducible.\n'
                        f'3 bandas de velocidad x 2 round-robin, 44,1 kHz / 16 bit / estereo.\n')
        print(f'## {nombre} → ready-lite/{carpeta}: {escritos} archivos')


if __name__ == '__main__':
    main()
