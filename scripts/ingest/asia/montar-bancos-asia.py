#!/usr/bin/env python3
"""Corta, nivela y escribe los bancos asiáticos (dizi, gayageum, saron-pelog, gangsa, percusion-asia) en el repo.
Uso: montar-bancos-asia.py <raiz-del-repo>
Todo sale de asia-raw/ (previas HQ de Freesound, CC0 comprobado por sonido) e indice.json (procedencia)."""
import json, math, re, subprocess, sys
from pathlib import Path
import numpy as np

AQUI = Path.cwd()  # carpeta de trabajo FUERA del repo: ahí quedan candidatas, packs y asia-raw/
CRUDO = AQUI / "asia-raw"
REPO = Path(sys.argv[1])
SALIDA = REPO / "assets/multisamples/ready-lite"
FS = 44100
indice = json.load(open(CRUDO / "indice.json"))

def leer(ruta, canales=1):
    crudo = subprocess.run(["ffmpeg", "-v", "quiet", "-i", str(ruta), "-ac", str(canales), "-ar", str(FS), "-f", "f32le", "-"],
                           capture_output=True).stdout
    audio = np.frombuffer(crudo, dtype=np.float32).copy()
    return audio.reshape(-1, canales) if canales > 1 else audio

def escribir(ruta, audio):
    ruta.parent.mkdir(parents=True, exist_ok=True)
    canales = 1 if audio.ndim == 1 else audio.shape[1]
    datos = (np.clip(audio, -1, 1) * 32767).astype("<i2").tobytes()
    subprocess.run(["ffmpeg", "-v", "quiet", "-y", "-f", "s16le", "-ar", str(FS), "-ac", str(canales), "-i", "-", str(ruta)],
                   input=datos, check=True)

def buscar(grupo, patron):
    coincidencias = sorted(p for p in (CRUDO / grupo).glob("*.mp3") if re.search(patron, p.name))
    assert len(coincidencias) == 1, (grupo, patron, [c.name for c in coincidencias])
    return coincidencias[0]

def recortar(audio, maximo_s, desde=None, cola_db=-60, ataque_db=-36):
    """Arranca 3 ms antes del ataque, corta cuando cae por debajo de cola_db o en maximo_s, y funde el final."""
    mono = audio if audio.ndim == 1 else audio.mean(axis=1)
    envolvente = np.convolve(np.abs(mono), np.ones(220) / 220, mode="same")
    pico = envolvente.max() + 1e-9
    inicio = desde if desde is not None else int(np.argmax(envolvente > pico * 10 ** (ataque_db / 20)))
    inicio = max(0, inicio - int(0.003 * FS))
    vivos = np.where(envolvente[inicio:] > pico * 10 ** (cola_db / 20))[0]
    final = inicio + (int(vivos[-1]) if len(vivos) else len(mono) - inicio)
    final = min(final, inicio + int(maximo_s * FS), len(mono))
    trozo = audio[inicio:final].copy()
    fundido = min(len(trozo) // 4, int(0.08 * FS))
    rampa = np.linspace(1, 0, fundido) ** 2
    if trozo.ndim == 1:
        trozo[-fundido:] *= rampa
    else:
        trozo[-fundido:] *= rampa[:, None]
    return trozo

def sonoridad(audio):
    """Energía de los primeros 250 ms tras el ataque: lo que el oído compara entre teclas."""
    mono = audio if audio.ndim == 1 else audio.mean(axis=1)
    return float(np.sqrt(np.mean(mono[: int(0.25 * FS)] ** 2)) + 1e-9)

def nivelar(muestras, pico_db=-1.0):
    """Iguala la sonoridad de todas las muestras del banco y deja la más alta a pico_db."""
    referencia = np.median([sonoridad(audio) for audio in muestras.values()])
    for nombre in muestras:
        muestras[nombre] = muestras[nombre] * (referencia / sonoridad(muestras[nombre]))
    picos = max(float(np.max(np.abs(audio))) for audio in muestras.values())
    for nombre in muestras:
        muestras[nombre] *= 10 ** (pico_db / 20) / picos
    return muestras

def procedencia(rutas):
    vistos = []
    for ruta in rutas:
        datos = indice[str(ruta.relative_to(CRUDO))]
        assert datos["licencia"] == "Creative Commons 0", datos
        etiqueta = f"Freesound {datos['id']} ({datos['usuario']})"
        if etiqueta not in vistos:
            vistos.append(etiqueta)
    return vistos

def manifiesto(banco, nombre, raiz, entradas, fuentes, extra=""):
    entradas.sort(key=lambda e: e["midi"])
    texto_licencia = "CC0 1.0 — grabaciones de Freesound con licencia Creative Commons 0 verificada por sonido; previas HQ recortadas y niveladas" + extra + ": " + "; ".join(fuentes)
    datos = {"name": nombre, "rootMidi": raiz, "license": texto_licencia, "files": entradas}
    (REPO / f"assets/multisamples/{banco}-manifest.json").write_text(json.dumps(datos, ensure_ascii=False, indent=1) + "\n")
    print(f"{banco}: {len(entradas)} muestras, midi {entradas[0]['midi']}-{entradas[-1]['midiHigh']}")

def entrada(banco, archivo, midi, midi_alto=None):
    return {"file": f"assets/multisamples/ready-lite/{banco}/{archivo}", "midi": midi, "midiHigh": midi_alto if midi_alto is not None else midi,
            "velLow": 1, "velHigh": 127}

def zonas_contiguas(entradas):
    """Cada muestra cubre hasta la nota anterior a la siguiente (instrumentos cromáticos o diatónicos)."""
    entradas.sort(key=lambda e: e["midi"])
    for posicion, actual in enumerate(entradas):
        actual["midiHigh"] = entradas[posicion + 1]["midi"] - 1 if posicion + 1 < len(entradas) else actual["midi"] + 2
    return entradas

# ── DIZI: el número del nombre es la nota MIDI (67 = G4, medido 395,6 Hz) ─────────────────────────────
def dizi():
    rutas = sorted((CRUDO / "dizi").glob("*.mp3"))
    muestras, notas = {}, {}
    for ruta in rutas:
        midi = int(re.search(r"_(\d{3})_", ruta.name).group(1))
        nombre = f"dizi-{midi}.wav"
        muestras[nombre] = recortar(leer(ruta), 4.5)
        notas[nombre] = midi
    muestras = nivelar(muestras)
    entradas = [entrada("dizi", nombre, notas[nombre]) for nombre in muestras]
    for nombre, audio in muestras.items():
        escribir(SALIDA / "dizi" / nombre, audio)
    manifiesto("dizi", "Dizi (flauta china de bambú con membrana, CC0)", 79, zonas_contiguas(entradas), procedencia(rutas))

# ── GAYAGEUM: notas naturales C2-D5 por el nombre (medidas: coinciden las graves; las agudas, por su pico) ─
def gayageum():
    rutas = sorted((CRUDO / "gayageum").glob("*.mp3"))
    clase = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
    muestras, notas = {}, {}
    for ruta in rutas:
        letra, octava = re.search(r"kayageum1_([A-G])(\d)", ruta.name).groups()
        midi = 12 * (int(octava) + 1) + clase[letra]
        nombre = f"gayageum-{midi}.wav"
        muestras[nombre] = recortar(leer(ruta), 4.0)
        notas[nombre] = midi
    muestras = nivelar(muestras)
    entradas = [entrada("gayageum", nombre, notas[nombre]) for nombre in muestras]
    for nombre, audio in muestras.items():
        escribir(SALIDA / "gayageum" / nombre, audio)
    manifiesto("gayageum", "Gayageum (cítara coreana de 12 cuerdas, CC0)", 60, zonas_contiguas(entradas), procedencia(rutas))

# ── SARON-PELOG (Java): demung + saron del mismo gamelan, afinación pelog REAL (sin centsDeAfinacion) ──
#    medido: demung D4+4 D#4+42 F4-14 G#4-17 A4+0 A#4+29 C5+4 · saron una octava arriba con los mismos desvíos
def saron_pelog():
    ranuras = [62, 63, 65, 68, 69, 70, 72]
    muestras, notas, rutas = {}, {}, []
    for grado, ranura in enumerate(ranuras, start=1):
        for grupo, patron, desplazamiento in (("demung", rf"-dmp{grado}\.", 0), ("saron", rf"-sp{grado}\.", 12)):
            ruta = buscar(grupo, patron)
            rutas.append(ruta)
            nombre = f"{grupo}-{grado}.wav"
            muestras[nombre] = recortar(leer(ruta), 6.0, cola_db=-54)
            notas[nombre] = ranura + desplazamiento
    muestras = nivelar(muestras)
    entradas = [entrada("saron-pelog", nombre, notas[nombre]) for nombre in muestras]
    for nombre, audio in muestras.items():
        escribir(SALIDA / "saron-pelog" / nombre, audio)
    manifiesto("saron-pelog", "Saron y demung (gamelan de Java, pelog de 7 notas, CC0)", 74, entradas, procedencia(rutas),
               extra=" (afinación pelog propia: cada tecla en su ranura MIDI, sin corregir a 12-TET)")

# ── GANGSA (Bali, gong kebyar selisir): pemadé y kantilan; las parejas umbang/isep en estéreo = ombak ──
#    ranura = semitono más cercano de la tecla; la escala del género toca solo estas ranuras
def gangsa():
    teclas = {  # ranura: (grupo de archivos, …) — medido por el parcial sostenido y YIN
        63: ["Pemad_02", "Pemad_03"], 68: ["Pemad_00", "Pemad_06"], 69: ["Pemad_07"], 74: ["Pemad_08", "Pemad_09"],
        75: ["Kantilan_00", "Kantilan_01"], 76: ["Kantilan_02", "Kantilan_03"], 80: ["Kantilan_04", "Kantilan_05"],
        81: ["Kantilan_06"], 86: ["Kantilan_07", "Kantilan_08"], 87: ["Kantilan_09", "Kantilan_10"],
        88: ["Kantilan_11", "Kantilan_12"], 92: ["Kantilan_13", "Kantilan_14"], 93: ["Kantilan_15", "Kantilan_16"],
        98: ["Kantilan_18", "Kantilan_19"],
    }
    muestras, notas, rutas = {}, {}, []
    for ranura, claves in teclas.items():
        audios = []
        for clave in claves:
            ruta = buscar("gamelan-bali", clave + r"\.")
            rutas.append(ruta)
            audios.append(recortar(leer(ruta), 7.0, cola_db=-54))
        longitud = max(len(a) for a in audios)
        audios = [np.pad(a, (0, longitud - len(a))) for a in audios]
        if len(audios) == 1:
            estereo = np.stack([audios[0], audios[0]], axis=1)
        else:  # umbang a la izquierda, isep a la derecha (70/30): el batido se oye y se abre
            izquierda = 0.7 * audios[0] + 0.3 * audios[1]
            derecha = 0.3 * audios[0] + 0.7 * audios[1]
            estereo = np.stack([izquierda, derecha], axis=1)
        nombre = f"gangsa-{ranura}.wav"
        muestras[nombre] = estereo
        notas[nombre] = ranura
    muestras = nivelar(muestras)
    entradas = [entrada("gangsa", nombre, notas[nombre]) for nombre in muestras]
    for nombre, audio in muestras.items():
        escribir(SALIDA / "gangsa" / nombre, audio)
    manifiesto("gangsa", "Gangsa (gamelan gong kebyar de Bali: pemadé y kantilan, selisir, CC0)", 81, entradas, procedencia(rutas),
               extra=" (parejas pengumbang/pengisep mezcladas en estéreo: el ombak es de las grabaciones; afinación propia sin corregir)")

# ── PERCUSIÓN DE ASIA: una muestra por tecla desde la 36, como el taller ──────────────────────────────
def golpes_de(ruta, cuantos, separacion_s=0.35, largo_s=1.3):
    """Los `cuantos` golpes más fuertes y aislados de una grabación con muchos golpes."""
    audio = leer(ruta)
    ventana = 441
    energia = np.array([np.sqrt(np.mean(audio[i:i + ventana] ** 2)) for i in range(0, len(audio) - ventana, ventana)])
    energia_db = 20 * np.log10(energia + 1e-9)
    candidatos = [i for i in range(3, len(energia_db) - 3) if energia_db[i] - energia_db[i - 3] > 12 and energia_db[i] > energia_db.max() - 14]
    golpes = []
    for indice_golpe in candidatos:
        if golpes and indice_golpe - golpes[-1] < separacion_s * 100:
            continue
        golpes.append(indice_golpe)
    aislados = [g for posicion, g in enumerate(golpes) if posicion + 1 == len(golpes) or golpes[posicion + 1] - g > separacion_s * 100]
    aislados.sort(key=lambda g: -energia_db[g:g + 5].max())
    return [recortar(audio, largo_s, desde=max(0, g * ventana - 300)) for g in sorted(aislados[:cuantos])]

def percusion():
    piezas = []  # (nombre, audio, ruta, familia de nivel)
    def una(nombre, grupo, patron, maximo_s, familia, cola_db=-54):
        # ataque a −20 dB del pico: algunas tomas traen ruido de sala antes del golpe
        ruta = buscar(grupo, patron)
        piezas.append((nombre, recortar(leer(ruta), maximo_s, cola_db=cola_db, ataque_db=-20), ruta, familia))
    # gongs de Bali (gong ageng ~69 Hz, kempur ~114 Hz, kempli ~413 Hz, kajar apagado ~1,4 kHz) y ceng-ceng
    una("gong-ageng", "gamelan-bali", r"Gong_03\.", 12.0, "gong")
    una("gong-ageng-2", "gamelan-bali", r"Gong_01\.", 12.0, "gong")
    una("kempur", "gamelan-bali", r"Gong_09\.", 6.0, "gong")
    una("kempli", "gamelan-bali", r"Gong_04\.", 3.0, "golpe")
    una("kempli-2", "gamelan-bali", r"Gong_05\.", 3.0, "golpe")
    una("kajar", "gamelan-bali", r"Gong_07\.", 1.0, "golpe")
    for numero, clave in enumerate(["Ceng-Ceng_03", "Ceng-Ceng_07", "Ceng-Ceng_05", "Ceng-Ceng_11"], start=1):
        una(f"ceng-ceng-{numero}", "gamelan-bali", clave + r"\.", 0.6, "golpe")  # la 07 trae otro golpe a 0,75 s
    # gongs chinos (luo) y de templo
    una("gong-calido", "gongs", r"warm_gong", 6.0, "gong")
    una("gong-magiar", "gongs", r"-Magyar_gong\.wav", 6.0, "gong")
    una("gong-sabi", "gongs", r"Gong_sabi_1", 12.0, "gong")
    una("gong-grave", "gongs", r"bass_gong_muffled", 6.0, "gong")
    # dagu (bombo chino): centro, borde y aro, fuerte y suave
    for nombre, clave in (("dagu-centro-f", "Center_Stroke_on_Drumhead_-_Loud"), ("dagu-centro-p", "Center_Stroke_on_Drumhead_-_Soft"),
                          ("dagu-borde-f", "Edge_Stroke_on_Drumhead_-_Loud"), ("dagu-borde-p", "Edge_Stroke_on_Drumhead_-_Soft"),
                          ("dagu-aro-f", "Rim_Shot_from_Both_Sides_-_Loud"), ("dagu-aro-izq", "Rim_Shot_from_the_Left")):
        una(nombre, "dagu", re.escape(clave), 2.0, "tambor")
    # temple blocks: 5 bloques por juego de baquetas, del grave al agudo
    for juego, clave in (("maza", "Hard_Wood_Mallets"), ("palillo", "Chinese_Sticks")):
        ruta = buscar("temple-blocks", clave)
        for numero, golpe in enumerate(golpes_de(ruta, 5, separacion_s=0.6, largo_s=0.8), start=1):
            piezas.append((f"bloque-{juego}-{numero}", golpe, ruta, "golpe"))
    # taiko: seis golpes aislados de una toma de conjunto
    # elegidos a ojo sobre la forma de onda (toma de conjunto densa: un golpe cada ~0,6 s con resonancia de sala);
    # cada corte acaba antes del siguiente golpe
    ruta_taiko = buscar("taiko", r"^261468-")
    toma = leer(ruta_taiko)
    for numero, segundo in enumerate([3.05, 4.0, 9.0, 12.0, 14.9, 18.0], start=1):
        desde = int((segundo - 0.08) * FS)
        envolvente = np.abs(toma[desde: desde + int(0.2 * FS)])
        ataque = desde + int(np.argmax(envolvente > envolvente.max() * 0.3))
        piezas.append((f"taiko-{numero}", recortar(toma, 0.52, desde=ataque, cola_db=-70), ruta_taiko, "tambor"))
    # niveles por familia: el tambor y el golpe a la par, el gong algo por debajo (su cola llena)
    por_familia = {}
    for nombre, audio, _, familia in piezas:
        por_familia.setdefault(familia, {})[nombre] = audio
    picos = {"tambor": -1.0, "golpe": -3.0, "gong": -4.0}
    # one-shots: cada pieza a su pico (la energía de los primeros 250 ms castiga a las que tienen cola de sala)
    niveladas = {}
    for familia, grupo in por_familia.items():
        for nombre, audio in grupo.items():
            niveladas[nombre] = audio * (10 ** (picos[familia] / 20) / (float(np.max(np.abs(audio))) + 1e-9))
    entradas = []
    for posicion, (nombre, _, _, _) in enumerate(piezas):
        escribir(SALIDA / "percusion-asia" / f"{nombre}.wav", niveladas[nombre])
        entradas.append(entrada("percusion-asia", f"{nombre}.wav", 36 + posicion))
    orden = "; ".join(f"{36 + posicion}={nombre}" for posicion, (nombre, _, _, _) in enumerate(piezas))
    manifiesto("percusion-asia", "Percusión de Asia (gongs de Bali y de China, ceng-ceng, kempli, dagu, temple blocks, taiko; CC0)", 36,
               entradas, procedencia([p[2] for p in piezas]), extra=f" (una pieza por tecla: {orden})")

for paso in (dizi, gayageum, saron_pelog, gangsa, percusion):
    paso()
