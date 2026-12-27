#!/usr/bin/env python3
"""
DINÁMICA DE LA BATERÍA (2026-11-05) — ¿la batería revienta, respira y se luce, o va siempre a la misma intensidad?
El usuario: «un batería de verdad sabe cuándo reventar, cuándo respirar y cuándo lucirse… las nuestras siempre suenan
parecido de intensidad». La ficha y composicion.py miran 90 s (el tramo más fuerte): ahí no se ve la FORMA. Esto separa
la batería con demucs (htdemucs) en la canción ENTERA y la mide en ventanas de 4 s, igual para una referencia que para
un directo nuestro (grabar-directo.js): misma regla a los dos lados, sin saber nada del motor.
Columnas (dB relativos a la mediana de la propia batería: comparar reparto, no volumen):
  - rango: p90 − p10 de la sonoridad de la batería por ventana. Una caja de ritmos da poco; una banda, más.
  - respira: % de ventanas ≥ 6 dB por debajo de la mediana (break, verso a escobillas, paro).
  - revienta: % de ventanas ≥ 3 dB por encima (el estribillo a tope, el remate).
  - frente a la mezcla: rango de (batería − mezcla). Si la batería solo sube cuando sube todo, es fader, no baterista.
  - densidad: golpes/s por ventana (onsets del stem), p90/p10: ¿cambia lo que TOCA o solo el volumen?
  - curva: la sonoridad por ventana en ▁▂▃▄▅▆▇█ para mirarla a ojo.
Lo que NO dice: si suena bien. Fuera de rango de las referencias = dónde mirar primero; el veredicto es del oído.
Uso: npm run oido:dinamicabateria -- <wav o mp3> [más]      (caché de stems en ~/.cache/mesa-oido/stems-bateria)
"""
import hashlib
import json
import sys
from pathlib import Path
import numpy as np
import librosa

SR = 22050
VENTANA_S = 4.0
CACHE = Path.home() / ".cache" / "mesa-oido" / "stems-bateria"
BARRAS = "▁▂▃▄▅▆▇█"


def db(valor):
    return 20 * np.log10(np.maximum(valor, 1e-9))


def separar_bateria(ruta):
    """Stem de batería y mezcla a SR, con caché por contenido del archivo."""
    huella = hashlib.sha1(Path(ruta).read_bytes()).hexdigest()[:16]
    CACHE.mkdir(parents=True, exist_ok=True)
    guardado = CACHE / f"{huella}.npz"
    if guardado.exists():
        datos = np.load(guardado)
        return datos["bateria"], datos["mezcla"]
    import torch
    from demucs.apply import apply_model
    from demucs.pretrained import get_model
    modelo = get_model("htdemucs"); modelo.eval()
    audio, _ = librosa.load(ruta, sr=modelo.samplerate, mono=False)
    if audio.ndim == 1:
        audio = np.stack([audio, audio])
    with torch.no_grad():
        fuentes = apply_model(modelo, torch.tensor(audio[None], dtype=torch.float32), split=True, overlap=0.1, progress=False)[0].numpy()
    bateria = librosa.resample(fuentes[modelo.sources.index("drums")].mean(0), orig_sr=modelo.samplerate, target_sr=SR)
    mezcla = librosa.resample(audio.mean(0), orig_sr=modelo.samplerate, target_sr=SR)
    np.savez_compressed(guardado, bateria=bateria, mezcla=mezcla)
    return bateria, mezcla


def medir(ruta):
    bateria, mezcla = separar_bateria(ruta)
    largo = int(VENTANA_S * SR)
    ventanas = len(bateria) // largo
    rms_bateria = np.array([np.sqrt(np.mean(bateria[i * largo:(i + 1) * largo] ** 2)) for i in range(ventanas)])
    rms_mezcla = np.array([np.sqrt(np.mean(mezcla[i * largo:(i + 1) * largo] ** 2)) for i in range(ventanas)])
    # Fuera lo que no es canción: silencio de cabeza y cola (la mezcla 30 dB bajo su mediana).
    viva = db(rms_mezcla) > np.median(db(rms_mezcla)) - 30
    nivel = db(rms_bateria)[viva]
    frente = (db(rms_bateria) - db(rms_mezcla))[viva]
    golpes = librosa.onset.onset_detect(y=bateria, sr=SR, hop_length=256, units="time", delta=0.12)
    densidad = np.histogram(golpes, bins=np.arange(ventanas + 1) * VENTANA_S)[0][viva] / VENTANA_S
    mediana = np.median(nivel)
    relativo = nivel - mediana
    escala = np.clip((nivel - (mediana - 18)) / 24, 0, 0.999)
    return {
        "archivo": Path(ruta).name,
        "minutos": round(ventanas * VENTANA_S / 60, 1),
        "rango_dB": round(float(np.percentile(nivel, 90) - np.percentile(nivel, 10)), 1),
        "respira_pct": round(float(np.mean(relativo <= -6) * 100)),
        "revienta_pct": round(float(np.mean(relativo >= 3) * 100)),
        "frente_mezcla_rango_dB": round(float(np.percentile(frente, 90) - np.percentile(frente, 10)), 1),
        "densidad_p10_p90": [round(float(np.percentile(densidad, 10)), 1), round(float(np.percentile(densidad, 90)), 1)],
        "curva": "".join(BARRAS[int(v * len(BARRAS))] for v in escala),
    }


def frente_a_los_golpes(ruta_wav, ruta_golpes):
    """Curva de lo que el baterista TOCA (Σ (fuerza×fader)² por ventana, en dB) frente a la del stem de batería que SUENA,
    alineadas por audioCtx.currentTime. Si los golpes se mueven y el stem no, lo aplana la mezcla (lazos, limitador)."""
    bateria, mezcla = separar_bateria(ruta_wav)
    datos = json.load(open(ruta_golpes))
    inicio = datos.get("inicioDelAudio") or 0
    largo = int(VENTANA_S * SR)
    ventanas = len(bateria) // largo
    potencia = np.zeros(ventanas)
    for sonido, fuerza, cuando, fader, *_resto in datos["golpes"]:
        indice = int((cuando - inicio) // VENTANA_S)
        if 0 <= indice < ventanas:
            potencia[indice] += (fuerza * fader) ** 2
    nivel_stem = np.array([db(np.sqrt(np.mean(bateria[i * largo:(i + 1) * largo] ** 2))) for i in range(ventanas)])
    nivel_mezcla = np.array([db(np.sqrt(np.mean(mezcla[i * largo:(i + 1) * largo] ** 2))) for i in range(ventanas)])
    nivel_golpes = 10 * np.log10(np.maximum(potencia, 1e-6))
    viva = (potencia > 0) & (nivel_mezcla > np.median(nivel_mezcla) - 30)
    rango = lambda serie: round(float(np.percentile(serie[viva], 90) - np.percentile(serie[viva], 10)), 1)
    curva = lambda serie: "".join(BARRAS[int(v * len(BARRAS))] for v in np.clip((serie[viva] - (np.median(serie[viva]) - 12)) / 16, 0, 0.999))
    return {
        "rango_golpes_dB": rango(nivel_golpes), "rango_stem_dB": rango(nivel_stem), "rango_mezcla_dB": rango(nivel_mezcla),
        "correlacion_golpes_stem": round(float(np.corrcoef(nivel_golpes[viva], nivel_stem[viva])[0, 1]), 2),
        "curva_golpes": curva(nivel_golpes), "curva_stem": curva(nivel_stem), "curva_mezcla": curva(nivel_mezcla),
    }


if __name__ == "__main__":
    if len(sys.argv) == 4 and sys.argv[1] == "--frente":
        for clave, valor in frente_a_los_golpes(sys.argv[2], sys.argv[3]).items():
            print(f"{clave:26s} {valor}")
        sys.exit(0)
    for ruta in sys.argv[1:]:
        ficha = medir(ruta)
        print(json.dumps(ficha, ensure_ascii=False))
