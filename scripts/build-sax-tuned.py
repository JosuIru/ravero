#!/usr/bin/env python3
"""
AFINA EL BANCO DE SAXOFON — corrección en CENTS, no en semitonos.

EL PROBLEMA
-----------
`sample-pitch.py` marcaba 75 de 118 muestras del sax, y una segunda medida por
autocorrelación lo confirmó. Pero su error NO es de semitonos enteros, así que
`sample-pitch-fix.py` —que solo corrige el campo `midi` del manifest— no puede tocarlo:

    midi 40-71 (grave-medio):  mediana  +45 cents
    midi 72-90 (agudo):        mediana  -26 cents

Casi medio semitono contra un piano o un bajo afinados. Es el "el saxofón suena
artificial" del oído del usuario: no es el timbre, es que está desafinado respecto al
resto de la banda, y el oído lo lee como sintético.

EL METODO, Y POR QUE ES DESCONFIADO
-----------------------------------
Corregir afinación a partir de una medida equivocada DESAFINA un banco sano. Ya pasó dos
veces en este repo: la viola salía con 83 muestras "mal" por el método espectral y una
segunda medida dio 14 de 14 bien.

Por eso aquí cada muestra se mide con DOS métodos independientes:
  · autocorrelación acotada a ±3 semitonos del midi declarado (dominio del TIEMPO)
  · pico espectral dominante en la misma banda (dominio de la FRECUENCIA)

y solo se corrige cuando AMBOS coinciden dentro de 20 cents. Si discrepan, la muestra se
copia tal cual: mejor un sample desafinado conocido que uno "corregido" a ciegas.

Además `asetrate` parte de la frecuencia de muestreo REAL del archivo. Cablear 44100 sobre
fuentes de 22050 fue lo que arruinó el primer troceo de la guitarra (+24 semitonos).

Uso:  python3 scripts/build-sax-tuned.py [--analizar]
"""
import json
import math
import os
import subprocess
import sys
import tempfile
import wave

import numpy as np

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MANIFEST = os.path.join(RAIZ, "assets/multisamples/sax-manifest.json")
DIR_SALIDA = os.path.join(RAIZ, "assets/multisamples/ready-lite/sax-tuned")
RUTA_RELATIVA = "assets/multisamples/ready-lite/sax-tuned"

SOLO_ANALIZAR = "--analizar" in sys.argv

CENTS_MINIMOS_PARA_CORREGIR = 25    # por debajo no es audible y no compensa reprocesar
CENTS_ACUERDO_ENTRE_METODOS = 20    # si los dos métodos no coinciden, no se toca
CENTS_MAXIMOS = 120                 # más de un semitono huele a error de medida, no a desafine


def frecuencia_de_midi(midi):
    return 440.0 * (2.0 ** ((midi - 69) / 12.0))


def decodificar(ruta):
    """Cualquier formato -> mono 44100 en memoria. El banco es .flac."""
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as temporal:
        destino = temporal.name
    try:
        subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", ruta,
                        "-ac", "1", "-ar", "44100", destino], check=True)
        with wave.open(destino, "rb") as archivo:
            frecuencia = archivo.getframerate()
            datos = np.frombuffer(archivo.readframes(archivo.getnframes()), dtype=np.int16).astype(float)
        return frecuencia, datos
    finally:
        if os.path.exists(destino):
            os.unlink(destino)


def f0_por_autocorrelacion(senal, frecuencia, midi, margen_semitonos=3):
    """Dominio del tiempo. Acotada al entorno del midi declarado: no puede irse de octava."""
    if len(senal) < frecuencia // 8:
        return None
    centrada = senal - senal.mean()
    if np.dot(centrada, centrada) <= 0:
        return None
    tamano = 1 << (int(np.ceil(np.log2(len(centrada)))) + 1)
    autocorrelacion = np.fft.irfft(np.abs(np.fft.rfft(centrada, tamano)) ** 2)[:len(centrada)]
    if autocorrelacion[0] <= 0:
        return None
    autocorrelacion /= autocorrelacion[0]
    lag_min = max(2, int(frecuencia / frecuencia_de_midi(midi + margen_semitonos)))
    lag_max = min(len(autocorrelacion) - 2, int(frecuencia / frecuencia_de_midi(midi - margen_semitonos)))
    if lag_max <= lag_min + 1:
        return None
    mejor = lag_min + int(np.argmax(autocorrelacion[lag_min:lag_max + 1]))
    if autocorrelacion[mejor] < 0.25:
        return None
    izquierda, centro, derecha = autocorrelacion[mejor - 1], autocorrelacion[mejor], autocorrelacion[mejor + 1]
    denominador = izquierda - 2 * centro + derecha
    ajuste = 0.5 * (izquierda - derecha) / denominador if denominador else 0.0
    return float(frecuencia / (mejor + max(-0.5, min(0.5, ajuste))))


def f0_por_espectro(senal, frecuencia, midi, margen_semitonos=3):
    """Dominio de la frecuencia: pico dominante en la misma banda. Método independiente."""
    if len(senal) < frecuencia // 8:
        return None
    tamano_fft = 1 << 18
    espectro = np.abs(np.fft.rfft(senal * np.hanning(len(senal)), tamano_fft))
    if not espectro.max():
        return None
    frecuencias = np.fft.rfftfreq(tamano_fft, 1.0 / frecuencia)
    nominal = frecuencia_de_midi(midi)
    banda = ((frecuencias >= nominal * 2 ** (-margen_semitonos / 12))
             & (frecuencias <= nominal * 2 ** (margen_semitonos / 12)))
    if not banda.any():
        return None
    return float(frecuencias[banda][int(np.argmax(espectro[banda]))])


def cents(medida, nominal):
    return 1200.0 * math.log2(medida / nominal)


def cuerpo(datos, frecuencia):
    """Fuera del ataque de lengüeta y antes de que decaiga: donde el tono es estable."""
    return datos[int(0.15 * frecuencia):int(0.9 * frecuencia)]


manifest = json.load(open(MANIFEST))
zonas = manifest.get("files", [])
print(f"\n  SAX — midiendo {len(zonas)} muestras con dos métodos independientes…\n")

planificado = []
sin_acuerdo = 0
ya_afinadas = 0
no_medibles = 0

for zona in zonas:
    ruta = os.path.join(RAIZ, zona["file"])
    if not os.path.exists(ruta) or not isinstance(zona.get("midi"), int):
        no_medibles += 1
        continue
    try:
        frecuencia, datos = decodificar(ruta)
    except Exception:
        no_medibles += 1
        continue
    cuerpo_estable = cuerpo(datos, frecuencia)
    nominal = frecuencia_de_midi(zona["midi"])
    por_tiempo = f0_por_autocorrelacion(cuerpo_estable, frecuencia, zona["midi"])
    por_frecuencia = f0_por_espectro(cuerpo_estable, frecuencia, zona["midi"])
    if por_tiempo is None or por_frecuencia is None:
        no_medibles += 1
        continue
    cents_tiempo = cents(por_tiempo, nominal)
    cents_frecuencia = cents(por_frecuencia, nominal)
    if abs(cents_tiempo - cents_frecuencia) > CENTS_ACUERDO_ENTRE_METODOS:
        sin_acuerdo += 1
        continue
    desvio = (cents_tiempo + cents_frecuencia) / 2
    if abs(desvio) < CENTS_MINIMOS_PARA_CORREGIR or abs(desvio) > CENTS_MAXIMOS:
        ya_afinadas += 1
        continue
    planificado.append((zona, desvio))

print(f"  a corregir: {len(planificado)}   ya afinadas: {ya_afinadas}   "
      f"sin acuerdo entre métodos: {sin_acuerdo}   no medibles: {no_medibles}")
if planificado:
    desvios = [d for _, d in planificado]
    print(f"  desvío a corregir: mediana {np.median(desvios):+.0f} cents, "
          f"rango {min(desvios):+.0f}..{max(desvios):+.0f}")

if SOLO_ANALIZAR or not planificado:
    sys.exit(0)

# ---------------------------------------------------------------- aplicar
os.makedirs(DIR_SALIDA, exist_ok=True)
correcciones = {id(z): d for z, d in planificado}
zonas_nuevas = []
copiadas = corregidas = 0

for zona in zonas:
    origen = os.path.join(RAIZ, zona["file"])
    if not os.path.exists(origen):
        zonas_nuevas.append(zona)
        continue
    nombre = os.path.basename(zona["file"])
    destino = os.path.join(DIR_SALIDA, nombre)
    desvio = correcciones.get(id(zona))
    if desvio is None:
        # Sin corrección: se copia tal cual para que el banco quede en un solo sitio.
        subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
                        "-i", origen, "-c:a", "flac", destino], check=True)
        copiadas += 1
    else:
        with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as temporal:
            intermedio = temporal.name
        try:
            subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
                            "-i", origen, "-ac", "1", "-ar", "44100", intermedio], check=True)
            with wave.open(intermedio, "rb") as archivo:
                frecuencia_real = archivo.getframerate()
            factor = 2.0 ** (-desvio / 1200.0)
            subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
                            "-i", intermedio, "-af",
                            f"asetrate={int(round(frecuencia_real * factor))},aresample=44100",
                            "-c:a", "flac", destino], check=True)
            corregidas += 1
        finally:
            if os.path.exists(intermedio):
                os.unlink(intermedio)
    nueva = dict(zona)
    nueva["file"] = f"{RUTA_RELATIVA}/{nombre}"
    zonas_nuevas.append(nueva)

if not os.path.exists(MANIFEST + ".bak-desafinado"):
    os.rename(MANIFEST, MANIFEST + ".bak-desafinado")
manifest["files"] = zonas_nuevas
manifest["source"] = (manifest.get("source", "") + " + afinado en cents por doble método "
                      "(scripts/build-sax-tuned.py)").strip()
with open(MANIFEST, "w") as fh:
    json.dump(manifest, fh, indent=2)

print(f"\n=== {corregidas} muestras afinadas, {copiadas} copiadas sin tocar ===")
print(f"    salida: {os.path.relpath(DIR_SALIDA, RAIZ)}")
print(f"    manifest reescrito (original en sax-manifest.json.bak-desafinado)")
