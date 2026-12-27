#!/usr/bin/env python3
"""Monta el banco `coro`: un grupo de gente de verdad cantando vocales tenidas, llevado a seis notas por vocal.

De dónde sale: Freesound, pack «GameSoundCon2024 Walla XY-AKG214-96k» (ShangusBurger; grabación de Shane Vincent),
CC0 comprobado en la página de cada sonido. Unas treinta personas cantan una vocal «más o menos en fa», hombres y
mujeres a la octava (fa3 + fa4), entre 5,5 y 7 s. Se bajan las previas HQ (como el taller y los bancos de Asia).

Qué hace con cada toma:
  1. recorta lo que suena (envolvente por encima del 25 % del pico) con 50 ms de margen;
  2. mide cuánto se fue el grupo del fa (suma armónica: entre +0 y +32 cents) y lo corrige en el mismo transporte;
  3. la transporta a do, re, mi, fa#, sol# y la# CONSERVANDO LOS FORMANTES (rubberband de ffmpeg): sin eso, cinco
     semitonos arriba el grupo suena a ardillas. El motor afina el semitono que falta (±100 cents, inaudible);
  4. alterna las dos tomas de cada vocal nota a nota: en un acorde, cada voz viene de una interpretación distinta;
  5. iguala el nivel (RMS del tramo tenido) y escribe WAV mono 44,1 kHz + el manifest.

GOLPES (12-11): además de las vocales tenidas, gritos cortos del mismo grupo, sin nota: cinco «¡hup!» recortados de
una toma de marcha (el más fuerte de cada cuenta) y una ovación corta. Van tal cual (recorte, fundidos y nivel).

Lo que ya está montado no se rehace (el transporte no sale idéntico bit a bit y ensuciaría git): para rehacer una
nota, se borra su WAV.

Ranuras MIDI (las lee src/audio/coro-de-voces.js): vocal × 12 + clase de nota → aah 36-47, ooh 48-59, oh 60-71,
mmm 72-83, eh 84-95, uh 96-107; golpes: hup 108-112, ovación 113.

Uso: montar-banco-coro.py <repo> [carpeta-de-trabajo]   (la carpeta de trabajo, FUERA del repo: ahí quedan las previas)
"""
import json, math, subprocess, sys, time, urllib.request, wave
from pathlib import Path
import numpy as np

REPO = Path(sys.argv[1]).resolve()
TRABAJO = Path(sys.argv[2] if len(sys.argv) > 2 else '.').resolve()
USUARIO_DE_FREESOUND = 11744683
TOMAS = {   # vocal → ids de Freesound de sus tomas
    'aah': [763909, 763910],
    'ooh': [763893, 763894],
    'oh': [763891, 763892],
    'mmm': [763890],
    'eh': [763911, 763912],
    'uh': [763913, 763914],
}
RANURA_DE_LA_VOCAL = {'aah': 36, 'ooh': 48, 'oh': 60, 'mmm': 72, 'eh': 84, 'uh': 96}
# Golpes sin nota: nombre → toma, primera ranura, cuántos recortes (los tramos más fuertes, separados) y cuánto dura cada uno.
GOLPES = {
    'hup': {'id': 763824, 'ranura': 108, 'cuantos': 5, 'segundos': 0.42},
    'ovacion': {'id': 763830, 'ranura': 113, 'cuantos': 1, 'segundos': 2.4},
}
PICO_DE_UN_GOLPE = 0.5
FA3_HZ = 174.614
SEMITONOS_DESDE_FA = [-5, -3, -1, 1, 3, 5]   # do, re, mi, fa#, sol#, la#
RMS_OBJETIVO = 0.09   # −21 dBFS: tres voces a la vez no pasan de −6 dBFS de pico
FRECUENCIA = 44100

def leer_wav(ruta):
    with wave.open(str(ruta)) as archivo:
        datos = np.frombuffer(archivo.readframes(archivo.getnframes()), dtype=np.int16).astype(float) / 32768
        return datos.reshape(-1, archivo.getnchannels()).mean(axis=1), archivo.getframerate()

def bajar_previa(identificador, destino):
    if destino.exists():
        return
    url = f"https://cdn.freesound.org/previews/{identificador // 1000}/{identificador}_{USUARIO_DE_FREESOUND}-hq.mp3"
    peticion = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(peticion, timeout=30) as respuesta:
        destino.write_bytes(respuesta.read())
    time.sleep(1.0)

def tramo_que_suena(mono, frecuencia):
    ventana = int(0.05 * frecuencia)
    envolvente = np.array([np.sqrt((mono[i:i + ventana] ** 2).mean()) for i in range(0, len(mono) - ventana, ventana)])
    activos = np.where(envolvente > envolvente.max() * 0.25)[0]
    return max(0.0, activos[0] * 0.05 - 0.05), min(len(mono) / frecuencia, (activos[-1] + 1) * 0.05 + 0.1)

def cents_sobre_el_fa(mono, frecuencia, inicio, fin):
    tramo = mono[int((inicio + 0.8) * frecuencia):int((fin - 0.8) * frecuencia)]
    puntos = 1 << 19
    espectro = np.abs(np.fft.rfft(tramo * np.hanning(len(tramo)), puntos))
    resolucion = frecuencia / puntos
    candidatos = np.arange(165, 185, 0.05)
    mejor = max(candidatos, key=lambda hercios: sum(espectro[int(round(hercios * armonico / resolucion))] / math.sqrt(armonico) for armonico in range(1, 9)))
    return 1200 * math.log2(mejor / FA3_HZ)

carpeta_de_previas = TRABAJO / 'coro-previas'
carpeta_de_previas.mkdir(parents=True, exist_ok=True)
carpeta_del_banco = REPO / 'assets/multisamples/ready-lite/coro'
carpeta_del_banco.mkdir(parents=True, exist_ok=True)
archivos, procedencia = [], []
for vocal, identificadores in TOMAS.items():
    tomas = []
    for identificador in identificadores:
        previa = carpeta_de_previas / f"{identificador}.mp3"
        bajar_previa(identificador, previa)
        entera = carpeta_de_previas / f"{identificador}.wav"
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(previa), '-ar', str(FRECUENCIA), str(entera)], check=True)
        mono, frecuencia = leer_wav(entera)
        inicio, fin = tramo_que_suena(mono, frecuencia)
        tomas.append({'id': identificador, 'wav': entera, 'inicio': inicio, 'fin': fin, 'cents': cents_sobre_el_fa(mono, frecuencia, inicio, fin)})
        procedencia.append(f"{vocal} ← Freesound {identificador} (ShangusBurger)")
    for indice, semitonos in enumerate(SEMITONOS_DESDE_FA):
        toma = tomas[indice % len(tomas)]
        razon = 2 ** ((semitonos * 100 - toma['cents']) / 1200)
        clase_de_nota = (5 + semitonos) % 12
        ranura = RANURA_DE_LA_VOCAL[vocal] + clase_de_nota
        transportada = carpeta_de_previas / f"{vocal}-{clase_de_nota}.wav"
        destino = carpeta_del_banco / f"coro-{vocal}-{clase_de_nota:02d}.wav"
        archivos.append({"file": str(destino.relative_to(REPO)), "midi": ranura, "midiHigh": ranura, "velLow": 1, "velHigh": 127})
        if destino.exists():
            print(f"{destino.name}: ya montada, no se rehace")
            continue
        duracion = toma['fin'] - toma['inicio']
        filtros = (f"atrim={toma['inicio']:.3f}:{toma['fin']:.3f},asetpts=PTS-STARTPTS,pan=mono|c0=0.5*c0+0.5*c1,"
                   f"rubberband=pitch={razon:.6f}:formant=preserved:pitchq=quality,"
                   f"afade=t=in:d=0.03,afade=t=out:st={duracion - 0.18:.3f}:d=0.18")
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(toma['wav']), '-af', filtros, '-ar', str(FRECUENCIA), '-ac', '1', str(transportada)], check=True)
        mono, frecuencia = leer_wav(transportada)
        tenido = mono[int(0.8 * frecuencia):len(mono) - int(0.8 * frecuencia)]
        ganancia = RMS_OBJETIVO / max(1e-6, float(np.sqrt((tenido ** 2).mean())))
        ganancia = min(ganancia, 0.97 / max(1e-6, float(np.abs(mono).max())))
        with wave.open(str(destino), 'wb') as salida:
            salida.setnchannels(1); salida.setsampwidth(2); salida.setframerate(frecuencia)
            salida.writeframes((np.clip(mono * ganancia, -1, 1) * 32767).astype(np.int16).tobytes())
        print(f"{destino.name}: toma {toma['id']} ({toma['cents']:+.0f} cents) × {razon:.4f}, {len(mono) / frecuencia:.1f} s, ganancia {ganancia:.2f}")

for nombre, golpe in GOLPES.items():
    previa = carpeta_de_previas / f"{golpe['id']}.mp3"
    bajar_previa(golpe['id'], previa)
    entera = carpeta_de_previas / f"{golpe['id']}.wav"
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(previa), '-ar', str(FRECUENCIA), '-ac', '1', str(entera)], check=True)
    mono, frecuencia = leer_wav(entera)
    procedencia.append(f"{nombre} ← Freesound {golpe['id']} (ShangusBurger)")
    # Los tramos más fuertes, separados entre sí: en la toma de marcha, el «¡hup!» de cada cuenta. Envolvente fina
    # (10 ms): con ventanas de 50 ms el arranque se iba hasta la palabra anterior («left… ¡hup!») y cuatro de los
    # cinco recortes eran esa palabra y no el grito (12-11, visto en la envolvente).
    ventana = int(0.01 * frecuencia)
    envolvente = np.array([np.sqrt((mono[i:i + ventana] ** 2).mean()) for i in range(0, len(mono) - ventana, ventana)])
    suavizada = np.convolve(envolvente, np.ones(5) / 5, mode='same')
    cumbres = []
    for indice in np.argsort(suavizada)[::-1]:
        if all(abs(indice - otra) * 0.01 > max(1.0, golpe['segundos']) for otra in cumbres):
            cumbres.append(int(indice))
        if len(cumbres) == golpe['cuantos']:
            break
    for numero, cumbre in enumerate(sorted(cumbres)):
        # El golpe empieza donde la envolvente sube del 35 % de su cumbre (como mucho 0,25 s antes), con 15 ms de margen.
        arranque = cumbre
        while arranque > 0 and cumbre - arranque < 25 and suavizada[arranque - 1] > suavizada[cumbre] * 0.35:
            arranque -= 1
        primera = max(0, arranque * ventana - int(0.015 * frecuencia))
        recorte = mono[primera:primera + int(golpe['segundos'] * frecuencia)].copy()
        fundido_de_entrada, fundido_de_salida = int(0.004 * frecuencia), int(min(0.12, golpe['segundos'] / 4) * frecuencia)
        recorte[:fundido_de_entrada] *= np.linspace(0, 1, fundido_de_entrada)
        recorte[-fundido_de_salida:] *= np.linspace(1, 0, fundido_de_salida)
        recorte *= PICO_DE_UN_GOLPE / max(1e-6, float(np.abs(recorte).max()))
        ranura = golpe['ranura'] + numero
        destino = carpeta_del_banco / f"coro-{nombre}-{numero + 1}.wav"
        archivos.append({"file": str(destino.relative_to(REPO)), "midi": ranura, "midiHigh": ranura, "velLow": 1, "velHigh": 127})
        if destino.exists():
            print(f"{destino.name}: ya montado, no se rehace")
            continue
        with wave.open(str(destino), 'wb') as salida:
            salida.setnchannels(1); salida.setsampwidth(2); salida.setframerate(frecuencia)
            salida.writeframes((np.clip(recorte, -1, 1) * 32767).astype(np.int16).tobytes())
        print(f"{destino.name}: toma {golpe['id']} desde {primera / frecuencia:.2f} s, {len(recorte) / frecuencia:.2f} s")

manifest = {
    "name": "Coro (un grupo de gente cantando vocales tenidas —aah, ooh, oh, eh, uh y mmm— y gritando golpes cortos; CC0)",
    "rootMidi": 41,
    "license": "CC0 1.0 — grabaciones de Freesound con licencia Creative Commons 0 verificada en la página de cada sonido (pack "
               "«GameSoundCon2024 Walla XY-AKG214-96k», grabación de Shane Vincent); previas HQ recortadas, afinadas, "
               "transportadas con formantes conservados y niveladas (scripts/ingest/coro/): " + '; '.join(procedencia),
    "files": sorted(archivos, key=lambda archivo: archivo["midi"]),
}
(REPO / 'assets/multisamples/coro-manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=1) + '\n')
print(len(archivos), 'archivos')
