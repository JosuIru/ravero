#!/usr/bin/env python3
"""
COMPOSICIÓN DE UNA PISTA (2026-10-23) — no cómo SUENA (eso es ficha.py) sino cómo está HECHA: dónde cae el bajo
frente al bombo, cada cuánto cambia el acorde, cuánto pesa cada parte, si el grave rueda entre bombos y cada cuánto
se corta el bombo. Nació de la queja del usuario sobre goa/trance/house («chatarreros; lo de fuera tiene graves y
progresiones mucho mejor hechas») y del hard techno («le falta romper»): medidas así sobre 28 referencias enseñaron
que en goa el bajo se queda 17-56 compases en el mismo centro, que en trance el bajo SIGUE al acorde cada compás, y
que el hard techno de ahora llena el hueco entre bombos (rumble +4 dB en la referencia) y corta el bombo cada 10-15.
Cómo:
  - separa con demucs (htdemucs, CPU) los 90 s más fuertes, saltando el primer 10 % (la intro engaña);
  - la rejilla se engancha al BOMBO (autocorrelación de la envolvente grave y fase por plegado), no al beat tracker,
    que se va a los charles y deja los perfiles planos;
  - perfil de 16 de bombo, charles y bajo: envolvente media en cada semicorchea, normalizada al máximo;
  - raíz del bajo por compás (croma del stem de bajo), compases por acorde y raíces distintas;
  - densidad del resto: notas a la vez (croma) y ataques por segundo;
  - rumble y cortes, sobre la pista ENTERA (sin separar): energía de 35-120 Hz en el hueco frente al golpe.
TRAMPAS medidas: demucs se lleva parte del SUB al stem de batería (un trance nuestro salía con el bajo a −16,6 dB
cuando la banda 30-110 Hz daba −2-3,5 frente a las referencias): el dB del stem de bajo es orientativo, el grave de
verdad lo da ficha.py. La croma de un sub muy grave es poco fiable: la raíz del bajo es buena en referencias reales
y dudosa en un sub senoidal; para un render nuestro, la nota que suena se espía con --sonda (oido:render).
Uso: python composicion.py <audio> [más audios]   → una línea JSON por audio.
     from composicion import composicion           → el diccionario (lo usa ficha.py --composicion).
"""
import json
import sys
import warnings

import numpy as np
import librosa
import scipy.signal as ss

warnings.filterwarnings("ignore")
SR_SEPARAR = 44100
SR = 22050
HOP = 128
VENTANA_S = 90


def _banda(senal, desde, hasta, sr=SR):
    b, a = ss.butter(4, [desde / (sr / 2), min(hasta, sr / 2 - 1) / (sr / 2)], "band")
    return ss.filtfilt(b, a, senal)


def _envolvente(senal, fmax=None, fmin=None):
    s = senal
    if fmax:
        b, a = ss.butter(4, fmax / (SR / 2), "low"); s = ss.filtfilt(b, a, s)
    if fmin:
        b, a = ss.butter(4, fmin / (SR / 2), "high"); s = ss.filtfilt(b, a, s)
    return librosa.onset.onset_strength(y=s, sr=SR, hop_length=HOP)


def _rejilla(env_bombo, bpm_min=118, bpm_max=180):
    """Periodo de la negra (en tramas) y fase del primer bombo, enganchados al grave."""
    fps = SR / HOP
    ac = librosa.autocorrelate(env_bombo - env_bombo.mean())
    lags = np.arange(len(ac))
    validos = (lags >= fps * 60 / bpm_max) & (lags <= fps * 60 / bpm_min)
    lag = lags[validos][np.argmax(ac[validos])]
    mejor = None
    for periodo in np.linspace(lag - 1, lag + 1, 41):
        hist, _ = np.histogram(np.arange(len(env_bombo)) % periodo, bins=24, range=(0, periodo), weights=env_bombo)
        nitidez = hist.max() / (hist.mean() + 1e-9)
        if mejor is None or nitidez > mejor[0]:
            mejor = (nitidez, periodo, (np.argmax(hist) + 0.5) * periodo / 24)
    return mejor[1], mejor[2]


def _perfil(env, periodo, fase):
    """Envolvente media en cada semicorchea del compás, normalizada: dónde ataca la parte."""
    suma = np.zeros(16); cuenta = np.zeros(16)
    paso = periodo / 4; k = 0
    while True:
        t = fase + k * paso
        if t >= len(env) - 1:
            break
        suma[k % 16] += env[int(round(t))]; cuenta[k % 16] += 1; k += 1
    perfil = suma / np.maximum(cuenta, 1)
    return [round(float(v), 2) for v in perfil / (perfil.max() + 1e-9)]


def _cargar(ruta, sr):
    try:
        audio, _ = librosa.load(str(ruta), sr=sr, mono=False)
    except Exception:
        import subprocess
        crudo = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(ruta), "-ac", "2", "-ar", str(sr), "-f", "f32le", "-"],
                               capture_output=True, check=True).stdout
        audio = np.frombuffer(crudo, dtype=np.float32).copy().reshape(-1, 2).T
    if audio.ndim == 1:
        audio = np.stack([audio, audio])
    return audio


def rumble_y_cortes(mono):
    """Sobre la pista entera: grave en el hueco frente al golpe, y compases sin bombo."""
    grave = _banda(mono, 35, 120)
    env = librosa.onset.onset_strength(y=_banda(mono, 35, 150), sr=SR, hop_length=HOP)
    periodo, fase = _rejilla(env, 118, 180)
    negra = periodo * HOP; inicio = int(fase * HOP)
    golpe, hueco = [], []
    k = 0
    while inicio + (k + 1) * negra < len(mono):
        a = int(inicio + k * negra); n = int(negra); seg = grave[a:a + n]
        golpe.append(np.sqrt(np.mean(seg[:n // 8] ** 2))); hueco.append(np.sqrt(np.mean(seg[n // 2:] ** 2)))
        k += 1
    golpe = np.array(golpe); hueco = np.array(hueco)
    if len(golpe) < 8:
        return {}
    compases = len(golpe) // 4
    bombo = np.array([golpe[i * 4:(i + 1) * 4].mean() for i in range(compases)])
    sin_bombo = bombo < 0.3 * np.median(bombo)
    return {
        "rumble_dB": round(float(20 * np.log10(np.median(hueco) / (np.median(golpe) + 1e-12) + 1e-12)), 1),
        "compases_sin_bombo_pct": round(100 * float(sin_bombo.mean()), 1),
        "cortes_de_bombo_cada": round(compases / max(1, int(np.sum(np.diff(sin_bombo.astype(int)) == 1))), 1),
    }


_MODELO = None


def composicion(ruta):
    global _MODELO
    import torch
    from demucs.apply import apply_model
    from demucs.pretrained import get_model
    audio = _cargar(ruta, SR_SEPARAR)
    mono_entero = librosa.resample(audio.mean(0), orig_sr=SR_SEPARAR, target_sr=SR)
    resultado = {"duracion_s": round(audio.shape[1] / SR_SEPARAR, 1)}
    resultado.update(rumble_y_cortes(mono_entero))
    # La ventana de 90 s más fuerte, saltando el primer 10 %.
    mono = audio.mean(0); ventana = VENTANA_S * SR_SEPARAR
    if len(mono) > ventana:
        paso = SR_SEPARAR * 5; desde = int(len(mono) * 0.1)
        energias = [np.sqrt(np.mean(mono[i:i + ventana] ** 2)) for i in range(desde, len(mono) - ventana, paso)]
        if energias:
            inicio = desde + paso * int(np.argmax(energias))
            audio = audio[:, inicio:inicio + ventana]
    torch.set_num_threads(6)
    if _MODELO is None:
        _MODELO = get_model("htdemucs"); _MODELO.eval()
    with torch.no_grad():
        fuentes = apply_model(_MODELO, torch.tensor(audio[None], dtype=torch.float32), split=True, overlap=0.1, progress=False)[0].numpy()
    stems = {nombre: librosa.resample(fuentes[i].mean(0), orig_sr=SR_SEPARAR, target_sr=SR) for i, nombre in enumerate(_MODELO.sources)}
    mezcla = sum(stems.values())
    db = lambda x: float(10 * np.log10(np.mean(x ** 2) + 1e-12))
    env_bombo = _envolvente(stems["drums"], fmax=130)
    periodo, fase = _rejilla(env_bombo)
    tramas_compas = periodo * 4 * HOP / 512
    croma_bajo = librosa.feature.chroma_cqt(y=stems["bass"], sr=SR, hop_length=512, fmin=librosa.note_to_hz("C1"), n_octaves=4)
    croma_resto = librosa.feature.chroma_cqt(y=stems["other"], sr=SR, hop_length=512)
    origen = fase * HOP / 512
    n = int((croma_bajo.shape[1] - origen) / tramas_compas)
    raices, polifonia = [], []
    for c in range(n):
        a = int(origen + c * tramas_compas); b = int(origen + (c + 1) * tramas_compas)
        raices.append(int(np.argmax(croma_bajo[:, a:b].mean(1))))
        bloque = croma_resto[:, a:b].mean(1)
        polifonia.append(int((bloque > 0.5 * bloque.max()).sum()))
    cambios = sum(1 for x, y in zip(raices, raices[1:]) if x != y)
    total = db(mezcla)
    resultado.update({
        "bpm": round(60 * SR / (periodo * HOP), 1),
        "dB_por_parte": {k: round(db(v) - total, 1) for k, v in stems.items()},
        "bombo16": _perfil(env_bombo, periodo, fase),
        "charles16": _perfil(_envolvente(stems["drums"], fmin=6000), periodo, fase),
        "bajo16": _perfil(_envolvente(stems["bass"]), periodo, fase),
        "raices_del_bajo": raices,
        "compases_por_acorde": round(n / (cambios + 1), 1) if n else None,
        "raices_distintas": len(set(raices)),
        "notas_a_la_vez_resto": float(np.median(polifonia)) if polifonia else None,
        "ataques_resto_s": round(len(librosa.onset.onset_detect(y=stems["other"], sr=SR, hop_length=HOP, delta=0.15)) / (len(stems["other"]) / SR), 1),
    })
    return resultado


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(__doc__); sys.exit(2)
    for camino in sys.argv[1:]:
        print(json.dumps({"pista": camino.split("/")[-1], **composicion(camino)}, ensure_ascii=False))
