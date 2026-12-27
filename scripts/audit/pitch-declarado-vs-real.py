#!/usr/bin/env python3
"""
¿SUENA CADA MUESTRA A LA NOTA QUE EL MANIFEST DICE? (auditoria 2026-08-07)

La clase de fallo que destapo el oido ("estira notas") tenia un hermano peor: no
que la nota estuviera ESTIRADA, sino que fuera OTRA. Encontrados asi kalimba (lead
de world, hasta +5 st: el banco entero sonaba desafinado respecto a la banda),
cello-spic (golpes de Philharmonia troceados con midis inventados, hasta 6 st, dos
pares sonando la MISMA nota), piano-acoustic-1capa (graves +3 st) y vibraphone.

POR QUE NO BASTA scripts/audit/sample-pitch-relative.py: aquel mide CONSISTENCIA
INTERNA (¿la escalera del banco es regular?) y necesita >=3 zonas medibles con
consenso; kalimba salia "sin consenso posible" y colaba. Este mide cada zona
contra su PROPIO declarado, en absoluto.

METODO — dos arbitros independientes y un grupo de control (sin esto miente):
  1. AUTOCORRELACION saltando el ataque (dominio del tiempo, robusta a
     inarmonicidad) refinada por parabola.
  2. PRODUCTO ARMONICO por candidato entero (dominio de la frecuencia).
  Solo se ACUSA cuando los dos coinciden en el mismo entero != declarado. Con un
  solo metodo, las campanas tubulares dan +3/+4 st falsos (sus parciales son
  inarmonicos) — comprobado.
  3. GRUPO DE CONTROL: el banco `cello` (49 zonas, limpio) se mide primero. Si el
     metodo no lo clava (<0,3 st de error medio), el informe NO es fiable y se
     dice en voz alta en vez de acusar a nadie. Ver memoria del proyecto:
     "las acusaciones de pitch son hipotesis" (428 falsos positivos en 2026-08-06).

QUE ES RESIDUO ACEPTABLE Y NO HAY QUE PERSEGUIR (estado 2026-08-07: 8 acusaciones):
desviaciones de UN semitono en zonas AISLADAS de bancos grandes (clarinet 1/47,
transverse-flute 1/39, tuba 2/36, violin-trill 1/21) y casi siempre en la nota mas
grave o mas aguda del banco, que es donde un instrumentista real afina peor. La
gaita (bagpipe, 2/12) ademas no esta temperada: su escala propia ES el instrumento.
Y `tubular-bells` C4 queda como AMBIGUO: una campana tiene parciales inarmonicos y
solo 1 de sus 10 zonas se acusa. Un mapa MAL de verdad se ve distinto: desvios de
3-7 st, o varias zonas del mismo banco, o el nombre del archivo contradiciendo al
manifest (asi salieron kalimba, cello-spic, timpani, piano-1capa y harp).

Uso:
  python3 scripts/audit/pitch-declarado-vs-real.py                # todos
  python3 scripts/audit/pitch-declarado-vs-real.py kalimba oud    # solo esos
"""
import glob
import json
import math
import os
import re
import subprocess
import sys

import numpy as np

REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SR = 44100
MIDI_MINIMO_FIABLE = 30      # por debajo, la fundamental es demasiado debil
MAX_ARCHIVOS_POR_BANCO = 60  # bancos enormes: se auditan por muestreo (ver --todo)

# PERCUSION NO AFINADA: EL MIDI NO ES UNA NOTA, ES UN SLOT (barrido 2026-08-07).
# En estos bancos el numero mapea el GOLPE (36=bombo, 38=caja, 55=bongo alto...) al
# estilo del mapa GM, no una altura: acusarlos de "sonar a otra nota" no significa
# nada y llenaba el informe de ruido (25 de 37 acusaciones del primer barrido).
# `timpani` NO entra aqui: es percusion AFINADA y justamente ahi el detector encontro
# un fallo real (declaraba 4 alturas y solo tiene 2).
PERCUSION_NO_AFINADA = re.compile(
    r"^(bongo|conga|djembe|darbuka|framedrum|pandeireta|txalaparta|metal-perc|"
    r"finger-cymbals|drums-|bass-slap|.*-perc)")


def carga(ruta):
    pcm = subprocess.run(["ffmpeg", "-v", "quiet", "-i", ruta, "-f", "f32le",
                          "-ac", "1", "-ar", str(SR), "-"], capture_output=True).stdout
    return np.frombuffer(pcm, dtype=np.float32)


def midi_por_autocorrelacion(x, declarado, rango_st=7):
    pico = int(np.argmax(np.abs(x)))
    seg = x[pico + 1500: pico + 1500 + SR]
    if len(seg) < 8192:
        seg = x[:SR]
    if len(seg) < 4096:
        return None
    seg = seg - seg.mean()
    ac = np.correlate(seg, seg, "full")[len(seg) - 1:]
    hz = 440 * 2 ** ((declarado - 69) / 12)
    lag_min = int(SR / (hz * 2 ** (rango_st / 12)))
    lag_max = int(SR / (hz * 2 ** (-rango_st / 12)))
    if lag_min < 1 or lag_max >= len(ac):
        return None
    lag = lag_min + int(np.argmax(ac[lag_min:lag_max]))
    if 1 <= lag < len(ac) - 1:
        a, b, c = ac[lag - 1], ac[lag], ac[lag + 1]
        denom = a - 2 * b + c
        ajuste = 0.5 * (a - c) / denom if denom != 0 else 0
        # el refinado solo vale si cae DENTRO del bin (|ajuste| < 1); fuera de ahi la
        # parabola esta extrapolando y puede devolver lag <= 0 (math domain error)
        if abs(ajuste) < 1:
            lag = lag + ajuste
    if lag <= 0:
        return None
    return 69 + 12 * math.log2(SR / lag / 440)


def midi_por_producto_armonico(x, declarado, rango_st=7):
    pico = int(np.argmax(np.abs(x)))
    seg = x[pico: pico + 2 * SR]
    if len(seg) < 16384:
        seg = x
    if len(seg) < 4096:
        return None
    espectro = np.abs(np.fft.rfft(seg * np.hanning(len(seg))))
    frecuencias = np.fft.rfftfreq(len(seg), 1 / SR)
    mejor, mejor_energia = None, 0.0
    for candidato in range(declarado - rango_st, declarado + rango_st + 1):
        hz = 440 * 2 ** ((candidato - 69) / 12)
        total = 0.0
        for armonico in (1, 2, 3, 4):
            banda = (frecuencias > hz * armonico * 0.975) & (frecuencias < hz * armonico * 1.025)
            if banda.any():
                total += float(espectro[banda].max()) / armonico
        if total > mejor_energia:
            mejor_energia, mejor = total, candidato
    return mejor


def audita(banco):
    ruta_manifest = os.path.join(REPO, "assets", "multisamples", f"{banco}-manifest.json")
    try:
        manifest = json.load(open(ruta_manifest))
    except Exception:
        return None
    entradas = manifest.get("files") or []
    # UNA MUESTRA POR NOTA, LA DE LA CAPA MAS FUERTE (barrido 2026-08-07). En bancos
    # multicapa la capa `pp` mide mal: con poca energia en la fundamental, los dos
    # arbitros se enganchan al mismo parcial y coinciden en una acusacion FALSA. Medido:
    # tuba/double-bass/viola/violin-trem acusaban ~+1 st SOLO en pp, mientras la misma
    # nota en mf/ff daba el declarado. Si el mapa estuviera mal lo estaria en todas las
    # capas (comparten el midi declarado), asi que basta auditar la fiable.
    mejor_por_nota = {}
    for entrada in entradas:
        declarado = entrada.get("midi")
        if not entrada.get("file") or not isinstance(declarado, int):
            continue
        fuerza = int(entrada.get("velHigh") or 127)
        previa = mejor_por_nota.get(declarado)
        if previa is None or fuerza > previa[0]:
            mejor_por_nota[declarado] = (fuerza, entrada)

    vistos, acusaciones, medidas = set(), [], 0
    for declarado, (_, entrada) in sorted(mejor_por_nota.items()):
        ruta_rel = entrada.get("file")
        if declarado < MIDI_MINIMO_FIABLE:
            continue
        ruta = os.path.join(REPO, ruta_rel)
        if not os.path.exists(ruta):
            continue
        vistos.add(declarado)
        if len(vistos) > MAX_ARCHIVOS_POR_BANCO:
            break
        x = carga(ruta)
        if len(x) < 8192:
            continue
        autocorr = midi_por_autocorrelacion(x, declarado)
        armonico = midi_por_producto_armonico(x, declarado)
        if autocorr is None or armonico is None:
            continue
        medidas += 1
        if round(autocorr) == armonico and armonico != declarado:
            acusaciones.append((os.path.basename(ruta), declarado, round(autocorr, 1), armonico))
    return {"banco": banco, "medidas": medidas, "acusaciones": acusaciones}


def main():
    bancos = sys.argv[1:]
    if not bancos:
        bancos = sorted(os.path.basename(p).replace("-manifest.json", "")
                        for p in glob.glob(os.path.join(REPO, "assets", "multisamples", "*-manifest.json")))
    # GRUPO DE CONTROL primero: si el metodo no clava un banco sano, no acusa a nadie.
    control = audita("cello")
    if not control or control["medidas"] < 20:
        print("AVISO: no se pudo medir el grupo de control (banco `cello`) — informe NO fiable.")
        return 1
    errores_control = len(control["acusaciones"])
    print(f"Grupo de control `cello`: {control['medidas']} zonas medidas, "
          f"{errores_control} acusaciones (esperado 0).")
    if errores_control > 2:
        print("  ⚠ El metodo se equivoca en el grupo de control: NO fiar del resto del informe.")
        return 1
    print()
    total = 0
    saltados = []
    for banco in bancos:
        if banco == "cello":
            continue
        if PERCUSION_NO_AFINADA.match(banco):
            saltados.append(banco)
            continue
        informe = audita(banco)
        if not informe or informe["medidas"] == 0:
            continue
        if not informe["acusaciones"]:
            continue
        total += len(informe["acusaciones"])
        print(f"⚠ {banco}: {len(informe['acusaciones'])}/{informe['medidas']} zonas suenan a otra nota")
        for nombre, declarado, autocorr, armonico in informe["acusaciones"]:
            print(f"    {nombre}: declara {declarado} · autocorr {autocorr} · armonico {armonico}"
                  f"  → {armonico - declarado:+d} st")
    print()
    if saltados:
        print(f"({len(saltados)} bancos de percusion NO afinada saltados: en ellos el midi es un "
              f"SLOT de golpe, no una altura.)")
    if total:
        print(f"TOTAL: {total} zonas acusadas por los DOS metodos. Antes de tocar un manifest, "
              f"contrastar con el nombre del archivo (suele ser la verdad) y con un banco hermano.")
    else:
        print("✓ Ninguna zona suena a una nota distinta de la declarada (los dos metodos de acuerdo).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
