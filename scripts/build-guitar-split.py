#!/usr/bin/env python3
"""
Parte las grabaciones agrupadas de GUITARRA ESPANOLA/CLASICA (Philharmonia) en notas
individuales afinadas, con las tres dinamicas (pp/mf/ff) intactas.

EL BUG QUE ARREGLA
------------------
guitar-spanish-manifest.json apuntaba a los WAV CRUDOS multi-nota: `Guitar.ff.sulE.E2B2.wav`
dura 105 SEGUNDOS y contiene todas las notas de E2 a B2 tocadas una tras otra, pero el
manifest lo declaraba como UNA zona (midi 40, midiHigh 47). Al pedir cualquier nota de esa
cuerda sonaba el archivo entero desde el principio, pitch-shifteado: el ataque de otra nota,
la cola de la anterior, el silencio entre tomas. De ahi el "es guitarra pero no suena bien
del todo, tiene dejes extranos" del oido del usuario, y el "suena sintetica" del flamenco.

Es el MISMO bug que ya se arreglo en violin (build-violin-split.py) y contrabajo; estos dos
bancos se quedaron sin trocear. `guitar-classical` comparte el material y el manifest.

POR QUE NO SIRVE EL METODO DEL VIOLIN
-------------------------------------
Alli se asumia una nota por segmento en orden cromatico. Aqui Philharmonia graba VARIAS
tomas por nota (29 segmentos para las 8 notas de E2-B2, 116 para las 12 de C3-B3) y el
recuento no es uniforme, asi que el orden no dice que nota es cada segmento.

Solucion: cada segmento se identifica por su FRECUENCIA REAL (FFT sobre el cuerpo, tras el
ataque) y se asigna a la nota cromatica mas cercana. El orden deja de importar; segmentos
mal detectados o fuera del rango declarado en el nombre del archivo se descartan solos.

Fuente:  assets/multisamples/ready-lite/guitar-spanish/*.wav
Salida:  ready-lite/guitar-spanish-split/ + guitar-spanish-manifest.json (y el gemelo
         guitar-classical-manifest.json), UNA zona por (nota, dinamica).
"""
import subprocess
import re
import os
import sys
import tempfile
import wave
import math
import json
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.join(HERE, "..")
DIR_FUENTE = os.path.join(RAIZ, "assets/multisamples/ready-lite/guitar-spanish")
DIR_SALIDA = os.path.join(RAIZ, "assets/multisamples/ready-lite/guitar-spanish-split")
RUTA_RELATIVA_SALIDA = "assets/multisamples/ready-lite/guitar-spanish-split"
MANIFESTS = [
    (os.path.join(RAIZ, "assets/multisamples/guitar-spanish-manifest.json"), "Guitar (spanish)"),
    (os.path.join(RAIZ, "assets/multisamples/guitar-classical-manifest.json"), "Guitar (classical)"),
]

SOLO_ANALIZAR = "--analizar" in sys.argv

SEMITONOS = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}

# Las tres dinamicas de Philharmonia y su franja de velocity. Se conservan porque son el
# material de la expresividad: la misma nota fuerte y suave NO es la misma muestra con mas
# ganancia (cambia el timbre, el ataque y el brillo de la cuerda).
FRANJAS_VELOCITY = {"pp": (1, 42), "mf": (43, 84), "ff": (85, 127)}

# Calibraciones de silencedetect a probar. La guitarra es PULSADA (ataque neto, decaimiento
# largo), asi que el umbral util es mas bajo que en el arco: la cola de la cuerda se apaga
# suave y un umbral alto parte una nota en dos.
CALIBRACIONES = [(-45, 0.25), (-50, 0.2), (-42, 0.3), (-48, 0.15), (-40, 0.35)]

DURACION_MAXIMA_NOTA = 3.0     # one-shot con cola; el playback ya loopea/suelta
CUERPO_INICIO = 0.06           # tras el ataque de la pulsacion (el pluck ensucia la FFT)
CUERPO_FIN = 0.70
DESVIO_MAXIMO = 0.45           # semitonos; por encima el segmento no es una nota limpia


def midi_de_nombre_nota(nombre, octava):
    """`Bb5` / `Gb5` / `C3` -> midi. Philharmonia usa bemoles, nunca sostenidos."""
    midi = SEMITONOS[nombre[0].upper()] + (int(octava) + 1) * 12
    if len(nombre) > 1:
        if nombre[1] == "b":
            midi -= 1
        elif nombre[1] == "#":
            midi += 1
    return midi


def rango_declarado(nombre_archivo):
    """`Guitar.ff.sulE.E2B2.wav` -> (40, 47, 'ff'). El nombre YA dice que cubre el archivo."""
    partes = nombre_archivo.replace(".wav", "").split(".")
    if len(partes) < 4:
        return None
    dinamica = partes[1]
    if dinamica not in FRANJAS_VELOCITY:
        return None
    m = re.match(r"^([A-G][b#]?)(\d)(?:([A-G][b#]?)(\d))?$", partes[3])
    if not m:
        return None
    grave = midi_de_nombre_nota(m.group(1), m.group(2))
    agudo = midi_de_nombre_nota(m.group(3), m.group(4)) if m.group(3) else grave
    return grave, agudo, dinamica


def detectar_segmentos(ruta, umbral_db, silencio_minimo):
    proceso = subprocess.run(
        ["ffmpeg", "-hide_banner", "-i", ruta,
         "-af", f"silencedetect=noise={umbral_db}dB:d={silencio_minimo}", "-f", "null", "-"],
        capture_output=True, text=True)
    salida = proceso.stderr
    duracion = None
    m = re.search(r"Duration: (\d+):(\d+):([\d.]+)", salida)
    if m:
        duracion = int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3))
    inicios_silencio = [float(x) for x in re.findall(r"silence_start: (-?[\d.]+)", salida)]
    ataques = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", salida)]
    if inicios_silencio and (not ataques or inicios_silencio[0] < ataques[0]) and inicios_silencio[0] >= 0.3:
        ataques.insert(0, 0.0)
    segmentos = []
    for i, ataque in enumerate(ataques):
        final = ataques[i + 1] - 0.05 if i + 1 < len(ataques) else duracion
        if final and final > ataque + 0.45:   # una pulsacion util dura al menos ~0.5 s
            segmentos.append((ataque, final))
    return segmentos


def cargar_mono(ruta):
    with wave.open(ruta, "rb") as archivo:
        frecuencia = archivo.getframerate()
        canales = archivo.getnchannels()
        crudo = np.frombuffer(archivo.readframes(archivo.getnframes()), dtype=np.int16)
    datos = crudo.astype(np.float64)
    if canales == 2:
        datos = datos.reshape(-1, 2).mean(axis=1)
    return frecuencia, datos


def frecuencia_de_midi(midi):
    return 440.0 * (2.0 ** ((midi - 69) / 12.0))


def frecuencia_fundamental(senal, frecuencia, midi_grave, midi_agudo):
    """f0 por AUTOCORRELACION, acotada al rango que declara el nombre del archivo.

    El primer intento sumaba la energia de los armonicos de cada frecuencia candidata y
    se quedaba con el maximo. Es el error clasico del analisis de pitch: los armonicos de
    un SUBARMONICO caen encima de los del fundamental real, asi que la suma premia las
    octavas de abajo. Resultado medido: 84 de 129 muestras exportadas con la etiqueta
    equivocada, algunas 2-3 octavas fuera.

    La autocorrelacion mide periodicidad, no energia espectral, y ademas aqui se limita el
    lag a los periodos posibles dentro del rango declarado (`sulE.E2B2` -> E2..B2): un
    error de octava deja de ser representable.
    """
    if len(senal) < frecuencia // 10:
        return None
    senal = senal - senal.mean()
    energia = float(np.dot(senal, senal))
    if energia <= 0:
        return None

    # Autocorrelacion por FFT (Wiener-Khinchin), con relleno para evitar el solape circular.
    tamano = 1 << (int(np.ceil(np.log2(len(senal)))) + 1)
    espectro_potencia = np.abs(np.fft.rfft(senal, tamano)) ** 2
    autocorrelacion = np.fft.irfft(espectro_potencia)[:len(senal)]
    autocorrelacion /= autocorrelacion[0]

    lag_minimo = max(2, int(frecuencia / frecuencia_de_midi(midi_agudo + 1)))
    lag_maximo = min(len(autocorrelacion) - 2, int(frecuencia / frecuencia_de_midi(midi_grave - 1)))
    if lag_maximo <= lag_minimo + 1:
        return None
    ventana = autocorrelacion[lag_minimo:lag_maximo + 1]
    mejor_lag = lag_minimo + int(np.argmax(ventana))
    # Periodicidad debil = el segmento no es una nota sostenida (ruido de traste, silencio).
    if autocorrelacion[mejor_lag] < 0.30:
        return None

    # Interpolacion parabolica sobre el pico: da la fraccion de muestra y con ella los cents.
    y_izquierda = autocorrelacion[mejor_lag - 1]
    y_centro = autocorrelacion[mejor_lag]
    y_derecha = autocorrelacion[mejor_lag + 1]
    denominador = y_izquierda - 2 * y_centro + y_derecha
    ajuste = 0.5 * (y_izquierda - y_derecha) / denominador if denominador else 0.0
    return float(frecuencia / (mejor_lag + max(-0.5, min(0.5, ajuste))))


def cuerpo_del_segmento(datos, frecuencia, segmento):
    inicio = int((segmento[0] + CUERPO_INICIO) * frecuencia)
    fin = min(int((segmento[0] + CUERPO_FIN) * frecuencia), int(segmento[1] * frecuencia), len(datos))
    return datos[inicio:fin]


def nota_y_desvio(f0):
    if not f0 or f0 <= 0:
        return None, None
    midi_exacto = 69 + 12 * math.log2(f0 / 440.0)
    midi = int(round(midi_exacto))
    return midi, midi_exacto - midi


def exportar_nota(origen, segmento, midi, dinamica, correccion_semitonos, frecuencia_origen):
    nombre = f"gtr_{midi}_{dinamica}.wav"
    destino = os.path.join(DIR_SALIDA, nombre)
    duracion = min(segmento[1] - segmento[0], DURACION_MAXIMA_NOTA) + 0.10
    filtro = ""
    if abs(correccion_semitonos) > 1e-4:
        # `asetrate` reinterpreta la senal a otra frecuencia: hay que partir de la del
        # ARCHIVO, no de 44100. Estos Philharmonia estan a 22050, y cablear 44100 aceleraba
        # cada muestra corregida — salian +24 semitonos, con la nota equivocada dentro.
        # Las unicas que sonaban bien eran las que no necesitaban correccion.
        factor = 2.0 ** (-correccion_semitonos / 12.0)
        filtro += f"asetrate={int(round(frecuencia_origen * factor))},aresample=44100,"
    # SI se normaliza cada muestra, y es lo correcto — pero conviene dejar escrito por que,
    # porque parece lo contrario. Medido, el banco sale con pp -11.3 dB, mf -12.6 y ff -13.0:
    # la dinamica INVERTIDA, un pianissimo mas fuerte que un fortissimo. Parece el bug que
    # explicaria "se ha perdido el duende"… y no lo es.
    #
    # En este motor TIMBRE y VOLUMEN van por caminos distintos (trigger-one-shot.js:547): la
    # capa pp/mf/ff se elige con `layerVelocity` y aporta el COLOR (un ff tiene mas brillo y
    # otro ataque), mientras el NIVEL lo pone el reproductor a partir de `velocity`, con una
    # ganancia de ~0.6 en pp a ~1.38 en ff. Si las muestras trajeran ademas su propia
    # dinamica, se aplicaria DOS VECES. Por eso deben venir igualadas — y el material de
    # Philharmonia ya viene normalizado por pico, con la misma intencion.
    #
    # Quitar el loudnorm "para recuperar la dinamica" dejo el banco 9 dB por debajo del resto
    # (RMS -20 frente a -11): la guitarra desaparecia bajo la banda. -18 LUFS es el nivel al
    # que estan normalizados violin y cello, sus hermanos ya troceados.
    filtro += (
        "silenceremove=start_periods=1:start_silence=0.01:start_threshold=-55dB,"
        "areverse,silenceremove=start_periods=1:start_silence=0.05:start_threshold=-70dB,areverse,"
        "loudnorm=I=-18:TP=-2:dual_mono=true")
    subprocess.run(
        ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
         "-ss", str(max(0, segmento[0] - 0.02)), "-t", str(duracion), "-i", origen,
         "-ac", "1", "-ar", "44100", "-af", filtro, destino],
        check=True)
    return destino, nombre


# ---------------------------------------------------------------- Fase 1: identificar
if not os.path.isdir(DIR_FUENTE):
    sys.exit(f"No existe {DIR_FUENTE}")
os.makedirs(DIR_SALIDA, exist_ok=True)

candidatos = {}      # (midi, dinamica) -> lista de (calidad, desvio, archivo, segmento)
frecuencias_origen = {}
avisos = []
archivos = sorted(f for f in os.listdir(DIR_FUENTE) if f.endswith(".wav"))
print(f"  Analizando {len(archivos)} grabaciones agrupadas…\n")

for nombre_archivo in archivos:
    rango = rango_declarado(nombre_archivo)
    if not rango:
        avisos.append(f"{nombre_archivo}: nombre no reconocido -> SALTADO")
        continue
    grave, agudo, dinamica = rango
    origen = os.path.join(DIR_FUENTE, nombre_archivo)

    segmentos = []
    for umbral, silencio in CALIBRACIONES:
        segmentos = detectar_segmentos(origen, umbral, silencio)
        # Con varias tomas por nota basta con detectar al menos una por nota declarada.
        if len(segmentos) >= (agudo - grave + 1):
            break
    if not segmentos:
        avisos.append(f"{nombre_archivo}: sin segmentos -> SALTADO")
        continue

    frecuencia, datos = cargar_mono(origen)
    frecuencias_origen[nombre_archivo] = frecuencia
    identificadas = 0
    for segmento in segmentos:
        f0 = frecuencia_fundamental(
            cuerpo_del_segmento(datos, frecuencia, segmento), frecuencia, grave, agudo)
        midi, desvio = nota_y_desvio(f0)
        if midi is None or desvio is None or abs(desvio) > DESVIO_MAXIMO:
            continue
        # El nombre del archivo es la verdad sobre que cuerda/rango se grabo: un segmento
        # que cae fuera es una lectura de octava equivocada, no una nota real.
        if not (grave - 1 <= midi <= agudo + 1):
            continue
        duracion_segmento = segmento[1] - segmento[0]
        calidad = abs(desvio) - min(duracion_segmento, 2.5) * 0.08   # afinada y con cuerpo
        candidatos.setdefault((midi, dinamica), []).append((calidad, desvio, nombre_archivo, segmento))
        identificadas += 1
    del datos
    print(f"    {nombre_archivo:38s} {len(segmentos):3d} segmentos → {identificadas:3d} notas identificadas")

notas_cubiertas = sorted({midi for midi, _ in candidatos})
print(f"\n  {len(candidatos)} pares (nota, dinamica) con candidato"
      + (f" · notas {notas_cubiertas[0]}–{notas_cubiertas[-1]}" if notas_cubiertas else ""))

if SOLO_ANALIZAR:
    faltan = [m for m in range(min(notas_cubiertas), max(notas_cubiertas) + 1)
              if not any((m, d) in candidatos for d in FRANJAS_VELOCITY)]
    print(f"  huecos sin ninguna dinamica: {faltan or 'ninguno'}")
    for aviso in avisos:
        print("  -", aviso)
    sys.exit(0)

# ---------------------------------------------------------------- Fase 2: exportar
elegidas = {}
for (midi, dinamica), opciones in sorted(candidatos.items()):
    opciones.sort(key=lambda o: o[0])
    calidad, desvio, nombre_archivo, segmento = opciones[0]
    origen = os.path.join(DIR_FUENTE, nombre_archivo)
    correccion = desvio if abs(desvio) > 0.12 else 0.0
    destino, nombre_salida = exportar_nota(origen, segmento, midi, dinamica, correccion,
                                           frecuencias_origen[nombre_archivo])
    with wave.open(destino, "rb") as exportada:
        segundos = exportada.getnframes() / exportada.getframerate()
    if segundos < 0.4:
        avisos.append(f"nota {midi} {dinamica}: export de {segundos:.2f}s -> descartada")
        os.remove(destino)
        continue
    elegidas[(midi, dinamica)] = nombre_salida

# limpiar huerfanos de ejecuciones anteriores
for suelto in os.listdir(DIR_SALIDA):
    if suelto.endswith(".wav") and suelto not in elegidas.values():
        os.remove(os.path.join(DIR_SALIDA, suelto))

# ---------------------------------------------------- Fase 2.5: UNA ganancia para todos
# El nivel del banco se ajusta aqui, con el mismo factor para las 124 muestras: mueve el
# conjunto y deja intactas las diferencias entre pp, mf y ff, que son la expresividad.
# El objetivo es el pico: se busca que la muestra MAS fuerte del banco quede en -1.5 dBFS.
PICO_OBJETIVO_DB = -1.5


def pico_dbfs(ruta):
    with wave.open(ruta, "rb") as archivo:
        datos = np.frombuffer(archivo.readframes(archivo.getnframes()), dtype=np.int16).astype(float)
    if not len(datos):
        return None
    pico = np.abs(datos).max()
    return 20 * math.log10(pico / 32768.0) if pico > 0 else None


picos = [p for p in (pico_dbfs(os.path.join(DIR_SALIDA, n)) for n in elegidas.values()) if p is not None]
if picos:
    ganancia_db = PICO_OBJETIVO_DB - max(picos)
    print(f"\n  Ganancia común del banco: {ganancia_db:+.1f} dB "
          f"(pico más alto {max(picos):.1f} → {PICO_OBJETIVO_DB} dBFS)")
    if abs(ganancia_db) > 0.1:
        for nombre_salida in elegidas.values():
            ruta = os.path.join(DIR_SALIDA, nombre_salida)
            with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as temporal:
                intermedio = temporal.name
            try:
                subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", ruta,
                                "-af", f"volume={ganancia_db:.2f}dB", intermedio], check=True)
                os.replace(intermedio, ruta)
            finally:
                if os.path.exists(intermedio):
                    os.unlink(intermedio)

# ---------------------------------------------------------------- Fase 3: manifests
zonas = []
for (midi, dinamica), nombre_salida in sorted(elegidas.items()):
    vel_baja, vel_alta = FRANJAS_VELOCITY[dinamica]
    zonas.append({
        "file": f"{RUTA_RELATIVA_SALIDA}/{nombre_salida}",
        "midi": midi, "midiHigh": midi,
        "velLow": vel_baja, "velHigh": vel_alta,
        "earOk": True,
    })

for ruta_manifest, nombre_banco in MANIFESTS:
    if os.path.exists(ruta_manifest) and not os.path.exists(ruta_manifest + ".bak-multinote"):
        os.rename(ruta_manifest, ruta_manifest + ".bak-multinote")
    with open(ruta_manifest, "w") as fh:
        json.dump({
            "name": nombre_banco,
            "source": "ready-lite Philharmonia, split por silencio + nota identificada por FFT "
                      "(scripts/build-guitar-split.py)",
            "rootMidi": 52,
            "velocityLayers": True,
            "files": zonas,
        }, fh, indent=2)

notas = sorted({midi for midi, _ in elegidas})
huecos = [m for m in range(notas[0], notas[-1] + 1) if m not in notas] if notas else []
print(f"\n=== {len(elegidas)} muestras exportadas a {DIR_SALIDA} ===")
print(f"    {len(notas)} notas distintas ({notas[0]}–{notas[-1]}), "
      f"{len(elegidas) / max(1, len(notas)):.1f} dinamicas por nota")
if huecos:
    print(f"    huecos (cubre la zona vecina): {huecos}")
if avisos:
    print("    AVISOS:")
    for aviso in avisos:
        print("      -", aviso)
for ruta_manifest, _ in MANIFESTS:
    print(f"    manifest escrito: {os.path.relpath(ruta_manifest, RAIZ)}")
