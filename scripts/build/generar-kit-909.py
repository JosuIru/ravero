#!/usr/bin/env python3
"""KIT 909 para house y deephouse (2026-10-13) desde «TR-909 Drum Hits» de GRD-music (Freesound pack 23395, CC0).

Por qué: el usuario oía house y deephouse «mucho más rústicos que lo que se escucha por ahí». El kit de club es
ruido filtrado fabricado offline (generar-kit-club.py): el charles metálico de una 909 no sale de ahí. Estas son
golpes de la 909 que trae un Roland JD-Xi, grabados y publicados como CC0 por su autor (verificado sonido a sonido
en la API). Matiz de licencia, dicho en SOURCE.txt: los charles y platos de cualquier 909 son muestras de Roland en
ROM; el CC0 lo declara quien graba, el mismo criterio que el saz y la darbuka.

Mismo formato que el resto de kits (pieza-v{1,2,3}-{1,2}.wav) para que el cargador no cambie. El nivel de cada
archivo se iguala al de la pieza equivalente del kit de club medido en los primeros 50 ms (el golpe), así cambiar
de kit no mueve la mezcla. La capa suave de caja y palmada lleva además un paso bajo leve: un golpe flojo suena más
oscuro. Charles y platos no (ver PIEZAS_SIN_PASO_BAJO).

Entrada: carpeta con los .ogg de Freesound (previews hq) nombrados <id>.ogg y su creditos.json
(lo deja el script de descarga). Sin token aquí: la descarga es aparte.

Uso: ~/.local/share/mesa-oido/.venv/bin/python scripts/build/generar-kit-909.py <carpeta-descargas>
"""
import json
import sys
from pathlib import Path

import numpy as np
import soundfile
import librosa
from scipy.signal import butter, sosfilt

REPO = Path(__file__).resolve().parents[2]
SALIDA = REPO / "assets" / "multisamples" / "ready-lite" / "drumkit-909"
KIT_DE_CLUB = REPO / "assets" / "multisamples" / "ready-lite" / "drumkit-club"
FRECUENCIA = 44100

# Pieza → ids de Freesound por capa de velocidad [suave, media, fuerte], cada una con sus dos alternancias.
# Fuera: las variantes «Rev» (el golpe va AL REVÉS: ataque a 480-850 ms), el bombo (sigue sintético: lleva el
# bombeo y el carácter de club), la palmada 4 (centroide 1,8 kHz, apagada frente a las otras, ~4 kHz) y el
# plato 5 (cortado: cola a −31 dB).
MAPA = {
    "hihat":      [[414967, 414966], [414967, 414966], [414966, 414965]],
    "hihat-open": [[414964, 414971], [414964, 414971], [414971, 414964]],
    "clap":       [[414946, 414945], [414946, 414945], [414951, 414946]],
    "snare":      [[414954, 414955], [414954, 414955], [414955, 414954]],
    "crash":      [[414949, 414953], [414949, 414953], [414953, 414949]],
}
CORTE_CAPA_SUAVE_HZ = 9000
# Charles y platos SIN paso bajo en la capa suave (2026-10-13, medido): en house el charles llega a fuerza ~0,15 y
# cae SIEMPRE en la capa suave; con el paso bajo, la 909 perdía justo el aire que se buscaba. Su brillo es el idioma.
PIEZAS_SIN_PASO_BAJO = {"hihat", "hihat-open", "crash"}
# Presencia de la palmada y la caja (2026-10-13, medido): con la 909 la presencia 2-6 kHz de house cayó de −11,7 a
# −14,4 dB sobre los medios, por debajo de la referencia real más oscura (−12). Mismo nivel que el club (±1 dB en
# 200 ms): es COLOR, la palmada y la caja de esta 909 tienen 9-13 dB menos chasquido de 2-6 kHz que las del kit de
# club. Pico suave a 3 kHz, solo en ellas; el charles ya trae +5 dB de presencia sobre el de club.
PRESENCIA_DB = {"clap": 4.0, "snare": 4.0}
PRESENCIA_HZ = 3000
PRESENCIA_Q = 0.8


def pico_de_presencia(ganancia_db):
    """Biquad peaking (RBJ) como secciones sos para scipy."""
    amplitud = 10 ** (ganancia_db / 40)
    omega = 2 * np.pi * PRESENCIA_HZ / FRECUENCIA
    alfa = np.sin(omega) / (2 * PRESENCIA_Q)
    b = [1 + alfa * amplitud, -2 * np.cos(omega), 1 - alfa * amplitud]
    a = [1 + alfa / amplitud, -2 * np.cos(omega), 1 - alfa / amplitud]
    return np.array([[b[0] / a[0], b[1] / a[0], b[2] / a[0], 1.0, a[1] / a[0], a[2] / a[0]]])


def cargar(ruta):
    audio, _ = librosa.load(str(ruta), sr=FRECUENCIA, mono=False)
    if audio.ndim == 1:
        audio = np.stack([audio, audio])
    return audio.T  # (muestras, canales)


def rms_del_golpe(audio):
    golpe = audio[: int(0.05 * FRECUENCIA)]
    return float(np.sqrt(np.mean(golpe ** 2)) + 1e-12)


def recortar_silencio_final(audio, umbral_db=-70.0):
    envolvente = np.max(np.abs(audio), axis=1)
    umbral = np.max(envolvente) * 10 ** (umbral_db / 20)
    ultimos = np.nonzero(envolvente > umbral)[0]
    fin = int(ultimos[-1]) + 1 if len(ultimos) else len(audio)
    audio = audio[:fin].copy()
    rampa = min(len(audio), int(0.01 * FRECUENCIA))
    audio[-rampa:] *= np.linspace(1.0, 0.0, rampa)[:, None]
    return audio


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(1)
    descargas = Path(sys.argv[1])
    creditos = {c["id"]: c for c in json.loads((descargas / "creditos.json").read_text())}
    SALIDA.mkdir(parents=True, exist_ok=True)
    paso_bajo = butter(2, CORTE_CAPA_SUAVE_HZ, btype="low", fs=FRECUENCIA, output="sos")
    usados = set()
    for pieza, capas in MAPA.items():
        for indice_capa, alternancias in enumerate(capas, start=1):
            for indice_alternancia, identificador in enumerate(alternancias, start=1):
                nombre = f"{pieza}-v{indice_capa}-{indice_alternancia}.wav"
                referencia, _ = soundfile.read(KIT_DE_CLUB / nombre, always_2d=True)
                audio = recortar_silencio_final(cargar(descargas / f"{identificador}.ogg"))
                if indice_capa == 1 and pieza not in PIEZAS_SIN_PASO_BAJO:
                    audio = sosfilt(paso_bajo, audio, axis=0)
                if pieza in PRESENCIA_DB:
                    audio = sosfilt(pico_de_presencia(PRESENCIA_DB[pieza]), audio, axis=0)
                audio *= rms_del_golpe(referencia) / rms_del_golpe(audio)
                pico = np.max(np.abs(audio))
                if pico > 0.98:
                    audio *= 0.98 / pico
                soundfile.write(SALIDA / nombre, audio.astype(np.float32), FRECUENCIA, subtype="PCM_16")
                usados.add(identificador)
                print(f"  {nombre:24} ← {creditos[identificador]['nombre']}")
    lineas = [
        "Kit 909 para house y deephouse (generado por scripts/build/generar-kit-909.py).",
        "Origen: «TR-909 Drum Hits», GRD-music- en Freesound (pack 23395), golpes de la 909 de un Roland JD-Xi.",
        "Licencia: CC0 1.0 (verificada sonido a sonido en la API de Freesound, 2026-10-13).",
        "Nota: los charles y platos de cualquier 909 son muestras de Roland en ROM; el CC0 lo declara quien graba.",
        "Formato de entrada: previews hq-ogg de Freesound. Nivel igualado al kit de club (primeros 50 ms).",
        "",
    ] + [f"{c['id']}  {c['nombre']}  ({c['autor']}, {c['url']})" for i, c in sorted(creditos.items()) if i in usados]
    (SALIDA / "SOURCE.txt").write_text("\n".join(lineas) + "\n", encoding="utf-8")
    print(f"{SALIDA.relative_to(REPO)}: {sum(len(a) for c in MAPA.values() for a in c)} archivos")


if __name__ == "__main__":
    main()
