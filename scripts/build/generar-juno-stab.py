#!/usr/bin/env python3
"""
JUNO STAB — el stab de acorde de house, fabricado offline como banco de muestras (2026-10-14).
============================================================================
Por qué: el usuario oía el house «mucho más rústico que lo que se escucha por ahí». El stab de house (pista
`synth_stab`) suena con presets de síntesis en directo —pluck, wt-pluck— de 1-3 osciladores y un filtro
biquad que la puerta de dirección seria acota. El stab del deep house de disco (Larry Heard, Kerri Chandler,
Moodymann) es un Juno-106 o un Polysix: sierra + pulso + suboscilador, un filtro de cuatro polos con su
envolvente corta y, sobre todo, el CHORUS del Juno, que es la mitad del sonido. Ninguna de esas tres cosas
cabe en el presupuesto de una voz en directo; offline sí, como el kit de club (generar-kit-club.py).

UNA NOTA POR MUESTRA, no un acorde: el motor ya escribe el voicing nota a nota (HouseStab en
electronica-que-pulsa.js). Una muestra de acorde por nota apilaría un acorde sobre cada voz.

EL MODELO (por nota, a 2× de frecuencia de muestreo y diezmado al final):
  · osciladores con polyBLEP (sin aliasing audible): sierra 1,0 + pulso al 38 % 0,55 + suboscilador
    cuadrado una octava abajo 0,35, con una deriva lenta de ±3 cents (el analógico no está quieto);
  · filtro de escalera de 4 polos (modelo TPT de una etapa por polo, con tanh en la realimentación):
    corte de reposo + envolvente que se abre en el ataque y cae en ~150 ms. La velocidad abre más
    el filtro y alarga su caída: un golpe fuerte es más brillante, no solo más alto;
  · envolvente de amplitud de stab: ataque de 2 ms, caída a un sostenido bajo y cola de 0,3 s (1 s por muestra: el stab dura 1-2 semicorcheas);
  · chorus del Juno (modo I): dos líneas BBD de 1,7-5,3 ms moduladas por un triángulo a 0,5 Hz en
    contrafase izquierda/derecha. Es lo que abre el stab en estéreo sin desafinarlo.

SALIDA: assets/multisamples/ready-lite/juno-stab/<midi>-<nota>-<capa>.flac (capas P/M/F), una muestra cada
2 semitonos de MIDI 48 a 84, 44,1 kHz, 16 bit, estéreo, + assets/multisamples/juno-stab-manifest.json y
SOURCE.txt. Nivel: RMS del primer cuarto de segundo igual en todas las notas de una capa (−6/−3/0 dB entre
capas), pico ≤ −1 dBFS. Determinista. Sin material de terceros.

Uso: ~/.local/share/mesa-oido/.venv/bin/python scripts/build/generar-juno-stab.py
"""
import json
from pathlib import Path

import numpy as np
import soundfile
from scipy.signal import resample_poly

REPO = Path(__file__).resolve().parents[2]
SALIDA = REPO / "assets" / "multisamples" / "ready-lite" / "juno-stab"
MANIFEST = REPO / "assets" / "multisamples" / "juno-stab-manifest.json"
FRECUENCIA = 44100
SOBREMUESTREO = 2
FRECUENCIA_INTERNA = FRECUENCIA * SOBREMUESTREO
DURACION_S = 1.0
NOTAS = list(range(48, 85, 2))
NOMBRES = ["C", "Cs", "D", "Ds", "E", "F", "Fs", "G", "Gs", "A", "As", "B"]
# Capa → (rango de velocidad, fuerza 0-1, nivel relativo en dB). Los stabs del motor llegan a 74-92.
CAPAS = {
    "P": ((1, 70), 0.45, -6.0),
    "M": ((71, 92), 0.75, -3.0),
    "F": ((93, 127), 1.0, 0.0),
}
NIVEL_RMS_OBJETIVO = 0.12   # del primer cuarto de segundo, capa F


def polyblep(fase, incremento):
    """Corrección polyBLEP de un diente de sierra en los saltos (vectorizada)."""
    correccion = np.zeros_like(fase)
    justo_despues = fase < incremento
    t = fase[justo_despues] / incremento[justo_despues]
    correccion[justo_despues] = t + t - t * t - 1.0
    justo_antes = fase > 1.0 - incremento
    t = (fase[justo_antes] - 1.0) / incremento[justo_antes]
    correccion[justo_antes] = t * t + t + t + 1.0
    return correccion


def sierra(frecuencias):
    incremento = frecuencias / FRECUENCIA_INTERNA
    fase = np.cumsum(incremento) % 1.0
    return 2.0 * fase - 1.0 - polyblep(fase, incremento), fase, incremento


def pulso(fase, incremento, ancho):
    """Pulso como diferencia de dos sierras desfasadas (hereda su polyBLEP)."""
    fase_desplazada = (fase + ancho) % 1.0
    sierra_a = 2.0 * fase - 1.0 - polyblep(fase, incremento)
    sierra_b = 2.0 * fase_desplazada - 1.0 - polyblep(fase_desplazada, incremento)
    return 0.5 * (sierra_a - sierra_b)


def escalera(entrada, cortes_hz, resonancia):
    """Filtro de escalera de 4 polos, TPT por etapa, tanh en la realimentación. Bucle muestra a muestra."""
    g = np.tan(np.pi * np.minimum(cortes_hz, FRECUENCIA_INTERNA * 0.45) / FRECUENCIA_INTERNA)
    coeficiente = g / (1.0 + g)
    estados = [0.0, 0.0, 0.0, 0.0]
    salida = np.empty_like(entrada)
    ultima = 0.0
    for indice in range(len(entrada)):
        a = coeficiente[indice]
        x = entrada[indice] - resonancia * np.tanh(ultima)
        for etapa in range(4):
            v = a * (x - estados[etapa])
            y = v + estados[etapa]
            estados[etapa] = y + v
            x = y
        ultima = x
        salida[indice] = x
    return salida


def envolvente_de_stab(muestras, ataque_s, caida_s, sostenido, final_s):
    tiempo = np.arange(muestras) / FRECUENCIA_INTERNA
    envolvente = np.where(tiempo < ataque_s, tiempo / ataque_s,
                          sostenido + (1.0 - sostenido) * np.exp(-(tiempo - ataque_s) / caida_s))
    inicio_cola = DURACION_S - final_s
    cola = np.clip((DURACION_S - tiempo) / final_s, 0.0, 1.0)
    return envolvente * np.where(tiempo > inicio_cola, cola, 1.0)


def chorus_juno(mono):
    """Modo I del Juno-106: dos BBD en contrafase, 0,5 Hz, 1,7-5,3 ms. Devuelve (muestras, 2)."""
    tiempo = np.arange(len(mono)) / FRECUENCIA_INTERNA
    triangulo = 2.0 * np.abs(2.0 * ((tiempo * 0.5) % 1.0) - 1.0) - 1.0
    centro_s, profundidad_s = 0.0035, 0.0018
    canales = []
    for signo in (1.0, -1.0):
        retardo = (centro_s + signo * profundidad_s * triangulo) * FRECUENCIA_INTERNA
        posiciones = np.arange(len(mono)) - retardo
        retardada = np.interp(posiciones, np.arange(len(mono)), mono, left=0.0)
        canales.append(0.62 * mono + 0.62 * retardada)
    return np.stack(canales, axis=1)


def generar_nota(midi, fuerza, generador):
    muestras = int(DURACION_S * FRECUENCIA_INTERNA)
    tiempo = np.arange(muestras) / FRECUENCIA_INTERNA
    frecuencia = 440.0 * 2 ** ((midi - 69) / 12)
    deriva_cents = 3.0 * np.sin(2 * np.pi * 0.23 * tiempo + generador.uniform(0, 2 * np.pi))
    frecuencias = frecuencia * 2 ** (deriva_cents / 1200)
    onda_sierra, fase, incremento = sierra(frecuencias)
    onda_pulso = pulso(fase, incremento, 0.38)
    sub, _, _ = sierra(frecuencias * 0.5)
    sub = np.sign(sub)   # cuadrada (el sub del Juno); en una octava grave el aliasing no se oye
    mezcla = onda_sierra + 0.55 * onda_pulso + 0.35 * sub
    # El filtro sigue un poco al teclado (las notas agudas no se apagan) y la fuerza lo abre.
    seguimiento = (frecuencia / 261.6) ** 0.5
    corte_de_reposo = 900.0 * seguimiento * (0.8 + 0.4 * fuerza)
    apertura = (4000.0 + 6000.0 * fuerza) * seguimiento
    caida_del_filtro = 0.15 + 0.15 * fuerza
    cortes = corte_de_reposo + apertura * np.exp(-tiempo / caida_del_filtro)
    filtrada = escalera(mezcla * 0.5, cortes, 1.1)
    amplitud = envolvente_de_stab(muestras, 0.002, 0.22 + 0.08 * fuerza, 0.18, 0.3)
    estereo = chorus_juno(filtrada * amplitud)
    return resample_poly(estereo, 1, SOBREMUESTREO, axis=0)


def main():
    SALIDA.mkdir(parents=True, exist_ok=True)
    entradas = []
    for indice_nota, midi in enumerate(NOTAS):
        nombre = f"{midi:03d}-{NOMBRES[midi % 12]}{midi // 12 - 1}"
        siguiente = NOTAS[indice_nota + 1] - 1 if indice_nota + 1 < len(NOTAS) else midi + 1
        for capa, ((vel_baja, vel_alta), fuerza, nivel_db) in CAPAS.items():
            generador = np.random.default_rng(midi * 10 + len(capa) + int(fuerza * 100))
            audio = generar_nota(midi, fuerza, generador)
            golpe = audio[: int(0.25 * FRECUENCIA)]
            rms = float(np.sqrt(np.mean(golpe ** 2)) + 1e-12)
            audio *= NIVEL_RMS_OBJETIVO * 10 ** (nivel_db / 20) / rms
            pico = float(np.max(np.abs(audio)))
            if pico > 0.89:
                audio *= 0.89 / pico
            final = int(0.003 * FRECUENCIA)
            audio[-final:] *= np.linspace(1.0, 0.0, final)[:, None]
            archivo = SALIDA / f"{nombre}-{capa}.flac"
            soundfile.write(archivo, audio.astype(np.float32), FRECUENCIA, subtype="PCM_16")
            entradas.append({
                "file": str(archivo.relative_to(REPO)),
                "midi": midi, "midiHigh": siguiente, "velLow": vel_baja, "velHigh": vel_alta,
            })
        print(f"  {nombre}")
    manifest = {
        "name": "Juno stab (sintetizado, mesa-mezclas)",
        "license": "Material propio de mesa-mezclas, sintetizado offline sin material de terceros (misma licencia que el proyecto)",
        "source": "scripts/build/generar-juno-stab.py — sierra+pulso+sub con polyBLEP, escalera de 4 polos con envolvente, chorus Juno modo I; 2026-10-14",
        "rootMidi": 60,
        "velocityLayers": True,
        "files": entradas,
    }
    MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (SALIDA / "SOURCE.txt").write_text(
        "Juno stab sintetizado offline por scripts/build/generar-juno-stab.py (mesa-mezclas, misma licencia que el proyecto).\n"
        "Sierra + pulso 38 % + sub cuadrado, polyBLEP a 2x; escalera de 4 polos con envolvente; chorus Juno modo I.\n"
        "Sin material de terceros. Regenerar: ~/.local/share/mesa-oido/.venv/bin/python scripts/build/generar-juno-stab.py\n",
        encoding="utf-8")
    print(f"{len(entradas)} muestras en {SALIDA.relative_to(REPO)}")


if __name__ == "__main__":
    main()
