#!/usr/bin/env python3
"""
BOMBO Y CAJA DEL KIT DE ROCK, MEZCLADOS COMO LOS MEZCLA UN TÉCNICO (2026-09-29)
================================================================================
Unruly Drums (karoryfer, CC0-1.0): https://github.com/sfzinstruments/karoryfer.unruly-drums

POR QUÉ. El usuario: "las guitarras no tienen mucho sonido de género" en rock, metal y punk. El oído
artificial oía el conjunto como funk, y los bounces por pista enseñaron que la batería de banda estaba
mal hecha de origen (unruly-rock-brush-kits.sh, 06-13):
  · el BOMBO era `kick_rcshank`: un golpe con la CAÑA DE LA BAQUETA en el parche, no con la maza del
    pedal. Pico en 270 Hz y 2-7 % de la energía por debajo de 120 Hz (el kit Virtuosity: 94 %).
  · la CAJA era solo el micro de ARRIBA (`s14/top`): pico en 145 Hz y 2 % por encima de 800 Hz. La
    bordonera, que es el chasquido de la caja, la recoge el micro de ABAJO, y no se usaba.
La librería trae lo que falta: bombo con micro DENTRO (la maza) y FUERA (el cuerpo), y caja con los
dos micros. Aquí se mezclan por pares, como en cualquier estudio.

CÓMO. Por cada capa de velocity y round-robin del kit (mismo esquema {pieza}-v{1,2,3}-{1,2}.wav que ya
lee real-drum-samples.js, así que el motor no cambia):
  1. se alinean los dos micros por correlación (±3 ms) y se invierte el segundo si llega en contrafase
     —el micro de abajo de una caja mira al revés que el de arriba: sumarlos sin mirar se come el
     cuerpo—;
  2. se suman con la proporción de abajo;
  3. se recorta a 1,4 s con fundido de 60 ms (lo que duraban los de antes) y se ajusta el PICO al del
     archivo al que sustituye, para que las ganancias del motor, calibradas con aquellos, no salten.
Los crudos se cachean en assets/multisamples/raw/unruly (ignorado por git).

Uso: ~/.local/share/mesa-oido/.venv/bin/python scripts/ingest/unruly-rock-bombo-y-caja.py
"""
import sys
import urllib.request
from pathlib import Path

import numpy as np
import soundfile as sf

RAIZ = Path(__file__).resolve().parents[2]
ORIGEN = "https://raw.githubusercontent.com/sfzinstruments/karoryfer.unruly-drums/main/Samples"
CACHE = RAIZ / "assets/multisamples/raw/unruly"
DESTINO = RAIZ / "assets/multisamples/ready-lite/drumkit-rock"
DURACION_S = 1.4
FUNDIDO_S = 0.06
VELOCIDADES = {1: 3, 2: 5, 3: 7}   # capa del kit → vl de Unruly (de 8): medio-alto, como el resto del kit

# pieza → (micro principal, micro de apoyo, proporción del apoyo)
PIEZAS = {
    # La caja: el micro de abajo entra FUERTE (1,6) porque capta la bordonera muy por debajo del de arriba;
    # medido con 0,6, lo de encima de 800 Hz solo pasaba del 2 al 3 %.
    # dirty: la misma maza con algo más de ataque que clean (medido: 0,7 % frente a 0,4 % sobre 800 Hz).
    "kick": (("k20", "in", "kick_dirty"), ("k20", "out", "kick_dirty"), 0.7),
    "snare": (("s14", "top", "s14_center"), ("s14", "btm", "s14_center"), 1.6),
}


def crudo(tambor, micro, nombre, velocidad, turno):
    archivo = CACHE / f"{tambor}_{micro}_rr{turno}_{nombre}_vl{velocidad}_rr{turno}.flac"
    if not archivo.exists():
        CACHE.mkdir(parents=True, exist_ok=True)
        url = f"{ORIGEN}/{tambor}/{micro}/rr{turno}/{nombre}_vl{velocidad}_rr{turno}.flac"
        with urllib.request.urlopen(url) as respuesta:
            archivo.write_bytes(respuesta.read())
    audio, tasa = sf.read(archivo)
    if audio.ndim > 1:
        audio = audio.mean(axis=1)
    if tasa != 44100:
        sys.exit(f"{archivo.name}: {tasa} Hz, se esperaba 44100")
    return audio


def arranque(senal):
    """Primera muestra que pasa del 20 % del pico: el instante del golpe en ese micro."""
    umbral = 0.2 * float(np.max(np.abs(senal)))
    return int(np.argmax(np.abs(senal) > umbral))


def alinear(principal, apoyo, tasa=44100):
    """Pone el golpe del micro de apoyo en el mismo instante que el del principal y lo invierte si
    llega en contrafase. Se alinea por el ARRANQUE del golpe y no por correlación de toda la señal: en
    un bombo, la correlación de graves tiene picos cada medio periodo y daba desfases absurdos (132
    muestras, el borde de la ventana). La polaridad se decide en los 20 ms que siguen al golpe."""
    desfase = arranque(principal) - arranque(apoyo)
    movido = np.roll(apoyo, desfase)
    if desfase > 0:
        movido[:desfase] = 0.0
    elif desfase < 0:
        movido[desfase:] = 0.0
    inicio = arranque(principal)
    tramo = slice(inicio, inicio + int(0.02 * tasa))
    signo = 1.0 if float(np.dot(principal[tramo], movido[tramo])) >= 0 else -1.0
    return movido * signo, desfase, signo


def main():
    muestras = int(DURACION_S * 44100)
    fundido = int(FUNDIDO_S * 44100)
    for pieza, (principal, apoyo, proporcion) in PIEZAS.items():
        for capa, velocidad in VELOCIDADES.items():
            for turno in (1, 2):
                senal_principal = crudo(*principal, velocidad, turno)
                senal_apoyo = crudo(*apoyo, velocidad, turno)
                largo = min(len(senal_principal), len(senal_apoyo))
                senal_apoyo, desfase, signo = alinear(senal_principal[:largo], senal_apoyo[:largo])
                mezcla = senal_principal[:largo] + proporcion * senal_apoyo
                mezcla = np.pad(mezcla, (0, max(0, muestras - len(mezcla))))[:muestras]
                mezcla[-fundido:] *= np.linspace(1.0, 0.0, fundido)
                salida = DESTINO / f"{pieza}-v{capa}-{turno}.wav"
                anterior, _ = sf.read(salida)
                pico_anterior = float(np.max(np.abs(anterior))) or 0.9
                mezcla *= pico_anterior / max(1e-9, float(np.max(np.abs(mezcla))))
                sf.write(salida, mezcla, 44100, subtype="PCM_16")
                print(f"{salida.name}: vl{velocidad} rr{turno} · apoyo desfasado {desfase} muestras, "
                      f"{'invertido' if signo < 0 else 'en fase'} · pico {pico_anterior:.3f}")


if __name__ == "__main__":
    main()
