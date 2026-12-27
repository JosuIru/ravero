"""BANCO DE TIMBRE · las medidas, una sola definición para Ravero y para las referencias (2026-11-11).

Si la referencia y lo nuestro se midieran con dos funciones, cualquier diferencia de ventana o de umbral parecería
timbre. Por eso referencias.py y analizar.py importan esto y nada más.

  perfil_de_bandas      dB de cada banda sobre el total 30 Hz-10 kHz, solo en los cuadros que SUENAN (los silencios
                        entre notas y las colas no pesan). Hasta 10 kHz porque Medley está remuestreado desde 22 kHz.
  movimiento_del_brillo cuánto y a qué ritmo se mueve el brillo (energía sobre 1,8 kHz / total) cuadro a cuadro:
                        desviación y reparto del movimiento en 0,5-3 Hz (arco, frase), 4-8 Hz (vibrato) y 8-16 Hz
                        (aleteo: lo que se oye como «el arco que tiembla»).
  salto_del_brillo      (11-12) cuánto cambia el brillo de un tramo de 50 ms al siguiente. El violín de Iowa daba 0,27
                        frente a 0,09 del real: cada nota grabada por separado era otro instrumento («gaita chillona»).
  vida_de_la_fundamental (11-12) la altura y el nivel de la fundamental alrededor de su nota (pyin): temblor en cents,
                        cambio de un cuadro de 6 ms al siguiente y parpadeo del nivel en 150-1000 Hz. Lo nuestro estaba
                        CLAVADO (0 cents de cuadro a cuadro; lo real, 2) — un puntero de gaita o un teclado.
"""
import numpy as np

# Desde 30 Hz (11-12): el bajo de club vive en 30-100 Hz y con bandas desde 100 el jurado del bajo no veía el sub. En los
# instrumentos agudos esas dos bandas quedan muy abajo en la referencia y analizar.py no las juzga (umbral −30 dB).
BANDAS = [(30, 60), (60, 100), (100, 200), (200, 500), (500, 1000), (1000, 1600), (1600, 2500), (2500, 4000), (4000, 6000), (6000, 10000)]
VENTANA = 4096
SALTO = 2048
UMBRAL_DE_SONIDO_DB = -40.0   # un cuadro «suena» si está a menos de 40 dB del más fuerte


def _cuadros(mono, sr, ventana=VENTANA, salto=SALTO):
    if len(mono) < ventana:
        return None, None
    indices = np.arange(0, len(mono) - ventana, salto)
    marco = np.stack([mono[i:i + ventana] for i in indices]) * np.hanning(ventana)
    potencia = np.abs(np.fft.rfft(marco, axis=1)) ** 2
    return np.fft.rfftfreq(ventana, 1 / sr), potencia


def perfil_de_bandas(mono, sr, devolver_espectro=False, espectro_acumulado=None):
    """Sin `espectro_acumulado`: mide `mono`. Con él (suma de espectros normalizados de varios clips): lo convierte en bandas."""
    if espectro_acumulado is None:
        frecuencias, potencia = _cuadros(np.asarray(mono, dtype=np.float64), sr)
        if potencia is None:
            return None
        energia = potencia.sum(axis=1)
        suena = 10 * np.log10(energia + 1e-20) > 10 * np.log10(energia.max() + 1e-20) + UMBRAL_DE_SONIDO_DB
        if not suena.any():
            return None
        espectro = potencia[suena].mean(axis=0)
        util = (frecuencias >= 30) & (frecuencias < 10000)
        espectro = espectro / (espectro[util].sum() + 1e-20)
        if devolver_espectro:
            return np.interp(np.linspace(0, 22050, 2049), frecuencias, espectro)   # rejilla común entre frecuencias de muestreo
        return _bandas(frecuencias, espectro)
    return _bandas(np.linspace(0, 22050, 2049), espectro_acumulado)


def _bandas(frecuencias, espectro):
    total = espectro[(frecuencias >= 30) & (frecuencias < 10000)].sum() + 1e-20
    return np.array([10 * np.log10(espectro[(frecuencias >= baja) & (frecuencias < alta)].sum() / total + 1e-12) for baja, alta in BANDAS])


def movimiento_del_brillo(mono, sr):
    mono = np.asarray(mono, dtype=np.float64)
    salto = int(sr * 0.005)
    frecuencias, potencia = _cuadros(mono, sr, ventana=2048, salto=salto)
    if potencia is None or len(potencia) < 400:
        return None
    energia = potencia.sum(axis=1) + 1e-20
    brillo = potencia[:, frecuencias > 1800].sum(axis=1) / energia
    suena = 10 * np.log10(energia) > 10 * np.log10(energia.max()) + UMBRAL_DE_SONIDO_DB
    if suena.sum() < 200:
        return None
    centrado = np.where(suena, brillo - brillo[suena].mean(), 0.0)
    espectro = np.abs(np.fft.rfft(centrado)) ** 2
    ritmos = np.fft.rfftfreq(len(centrado), salto / sr)
    total = espectro[(ritmos >= 0.5) & (ritmos < 25)].sum() + 1e-20
    parte = lambda baja, alta: 100 * espectro[(ritmos >= baja) & (ritmos < alta)].sum() / total
    return {"desviacion": 100 * float(brillo[suena].std()), "arco_0_5_3hz": parte(0.5, 3), "vibrato_4_8hz": parte(4, 8), "aleteo_8_16hz": parte(8, 16)}


def nivel_db(mono):
    mono = np.asarray(mono, dtype=np.float64)
    return float(20 * np.log10(np.sqrt(np.mean(mono ** 2)) + 1e-12))


def salto_del_brillo(mono, sr):
    mono = np.asarray(mono, dtype=np.float64)
    frecuencias, potencia = _cuadros(mono, sr, ventana=1024, salto=int(sr * 0.005))
    if potencia is None:
        return None
    energia = potencia.sum(axis=1) + 1e-20
    brillo = potencia[:, frecuencias > 1800].sum(axis=1) / energia
    suena = 10 * np.log10(energia) > 10 * np.log10(energia.max()) - 30
    tramos = len(brillo) // 10
    if tramos < 20:
        return None
    por_tramo = brillo[:tramos * 10].reshape(tramos, 10)
    sonando = suena[:tramos * 10].reshape(tramos, 10).all(axis=1)
    return float(por_tramo[sonando].mean(axis=1).std()) if sonando.sum() >= 20 else None


def vida_de_la_fundamental(mono, sr, grave_hz=180, agudo_hz=1600):
    """Temblor (cents), cambio cuadro a cuadro (cents) y parpadeo del nivel (dB) de la fundamental. Lento (pyin)."""
    import librosa
    from scipy.signal import butter, medfilt, sosfiltfilt
    muestreo, salto = 22050, 128
    mono = np.asarray(mono, dtype=np.float64)
    if sr != muestreo:
        mono = librosa.resample(mono, orig_sr=sr, target_sr=muestreo)
    altura, con_voz, _ = librosa.pyin(mono, fmin=grave_hz, fmax=agudo_hz, sr=muestreo, frame_length=1024, hop_length=salto, resolution=0.02)
    cents = 1200 * np.log2(np.where(con_voz, altura, np.nan) / 440)
    nota = medfilt(np.where(np.isnan(cents), -9999, cents), 17)   # ~100 ms: la nota que se toca
    alrededor = cents - nota
    vale = (~np.isnan(cents)) & (np.abs(alrededor) < 40) & (nota > -5000)
    if vale.sum() < 100:
        return None
    banda = sosfiltfilt(butter(4, [150, 1000], btype="band", fs=muestreo, output="sos"), mono)
    envolvente = 20 * np.log10(np.sqrt(np.convolve(banda ** 2, np.ones(110) / 110, "same")) + 1e-9)[::salto]
    cuantos = min(len(envolvente), len(vale))
    lisa = np.convolve(envolvente[:cuantos], np.ones(9) / 9, "same")
    return {"temblor_cents": float(np.std(alrededor[vale])),
            "cuadro_a_cuadro_cents": float(np.median(np.abs(np.diff(cents))[vale[1:] & vale[:-1]])),
            "parpadeo_db": float(np.median(np.abs(envolvente[:cuantos] - lisa)[vale[:cuantos]]))}
