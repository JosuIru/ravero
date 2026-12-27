#!/usr/bin/env python3
"""
BANCOS PHILHARMONIA CON CAPAS DE VELOCIDAD — cello, trompa y saxofón (alto)
desde los packs oficiales de Philharmonia Orchestra
(https://philharmonia.co.uk/resources/sound-samples/ — libres para cualquier
proyecto comercial o no; prohibida solo la REVENTA como samples).

Los zips viven en assets/multisamples/raw/philharmonia/ (gitignored):
  Strings.zip / Woodwind.zip / Brass.zip desde
  https://philharmonia-assets.s3-eu-west-1.amazonaws.com/uploads/2020/02/12112005/<Pack>.zip

Por cada (nota, capa de velocidad) elegimos el archivo de la articulación
SOSTENIDA con la duración más larga disponible y lo copiamos TAL CUAL (mp3;
el manifest viejo de trompa ya usaba mp3 — el motor los decodifica igual) a
ready-lite/<banco>-phil/. Capas: pp 1-42 / mf 43-85 / ff 86-127 con fallback
de dinámica vecina; si a una nota le falta una capa se omite esa entrada (el
picker del motor cae a solo-MIDI cuando no hay match de velocity → sin roturas).

Uso:
  python3 scripts/build-philharmonia-bank.py cello french-horn sax
"""

# --- SEGURO: --help NO debe ejecutar el builder (auditoría 2026-08-03) -----------
# Estos builders empiezan a trabajar (y a SOBRESCRIBIR manifests) en cuanto se
# ejecutan, sin mirar los argumentos. Durante la auditoría, un `--help` exploratorio
# reescribió assets/multisamples/cello-manifest.json y tumbó el banco Philharmonia
# de 3 capas por otro de una. Interceptar la ayuda es barato y evita repetirlo.
import sys as _sys
if "--help" in _sys.argv or "-h" in _sys.argv:
    print(__doc__ or "")
    print("\n⚠️  ESTE SCRIPT ESCRIBE EN assets/ (manifests y/o audio troceado).")
    print("    Ejecutalo sin argumentos solo cuando quieras REGENERAR el banco.")
    raise SystemExit(0)
# --------------------------------------------------------------------------------
import json
import os
import re
import subprocess
import sys

ROOT = os.path.join(os.path.dirname(__file__), "..")
RAW = os.path.join(ROOT, "assets", "multisamples", "raw", "philharmonia")
READY = os.path.join(ROOT, "assets", "multisamples", "ready-lite")
MANIFEST_DIR = os.path.join(ROOT, "assets", "multisamples")

SEMITONE = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}

# Philharmonia usa 's' para sostenido (As2 = La#2); 'b' por si acaso.
def note_to_midi(token):
    match = re.fullmatch(r"([A-G])(s|b)?(\d)", token)
    if not match:
        return None
    semi = SEMITONE[match.group(1)] + (1 if match.group(2) == "s" else -1 if match.group(2) == "b" else 0)
    return 12 * (int(match.group(3)) + 1) + semi

# Preferencia de duración: cuanto más larga la fuente, mejor sostiene el motor
# (la envolvente propia recorta; una fuente corta NO se puede alargar).
DURATION_RANK = {"very-long": 6, "long": 5, "15": 4, "1": 3, "05": 2, "025": 1, "phrase": 2}

# capa → (velLow, velHigh, dinámicas aceptadas por orden de preferencia)
VELOCITY_LAYERS = [
    ("pp", 1, 42, ["piano", "pianissimo", "mezzo-piano"]),
    ("mf", 43, 85, ["mezzo-forte", "mezzo-piano", "forte"]),
    ("ff", 86, 127, ["fortissimo", "forte"]),
]

# ARTICULACIONES (V3, 2026-07-10): los staccato/spiccato de Philharmonia vienen
# como "phrase" (la MISMA nota repetida varias veces en un archivo) → se TROCEAN
# por silencio (ffmpeg silencedetect) y nos quedamos con el golpe más sano
# (mayor RMS; el primero a veces trae ruido de arco). pizz (025) y tremolo
# (very-long) son archivos de un solo gesto y van directos.
INSTRUMENTS = {
    "violin-spic": {
        "src": "Strings/violin", "prefix": "violin", "articulation": "arco-spiccato",
        "out": "violin-spic-phil", "manifest": "violin-spic-manifest.json",
        "name": "Violín spiccato (Philharmonia — golpes troceados)", "split_phrase": True,
    },
    "cello-spic": {
        "src": "Strings/cello", "prefix": "cello", "articulation": "arco-spiccato",
        "out": "cello-spic-phil", "manifest": "cello-spic-manifest.json",
        "name": "Cello spiccato (Philharmonia — golpes troceados)", "split_phrase": True,
    },
    "violin-trem": {
        "src": "Strings/violin", "prefix": "violin", "articulation": "arco-tremolo",
        "out": "violin-trem-phil", "manifest": "violin-trem-manifest.json",
        "name": "Violín trémolo (Philharmonia — sostenidos very-long)",
    },
    "violin-pizz": {
        "src": "Strings/violin", "prefix": "violin", "articulation": "pizz-normal",
        "out": "violin-pizz-phil", "manifest": "violin-pizz-manifest.json",
        "name": "Violín pizzicato (Philharmonia)",
    },
    "viola": {
        "src": "Strings/viola", "prefix": "viola", "articulation": "arco-normal",
        "out": "viola-phil", "manifest": "viola-manifest.json",
        "name": "Viola (Philharmonia — 3 capas pp/mf/ff, arco)",
    },
    "double-bass": {
        "src": "Strings/double bass", "prefix": "double-bass", "articulation": "arco-normal",
        "out": "double-bass-phil", "manifest": "double-bass-manifest.json",
        "name": "Contrabajo de arco (Philharmonia — 3 capas pp/mf/ff)",
    },
    "violin-sord": {
        "src": "Strings/violin", "prefix": "violin", "articulation": "con-sord",
        "out": "violin-sord-phil", "manifest": "violin-sord-manifest.json",
        "name": "Violín con sordina (Philharmonia — el color velado)",
    },
    "violin-trill": {
        # fase 3 (2026-07-11): el TRINO CADENCIAL. Solo existe major-trill en el
        # violín (21 notas, mezzo-piano, archivos "phrase" de ~1.2s CONTINUOS —
        # un solo gesto, sin trocear). La elección de CUÁNDO trinar es del motor
        # (trigger-one-shot): nota larga de cadencia Y paso de escala ENTERO por
        # encima (el trino mayor solo es diatónico ahí).
        "src": "Strings/violin", "prefix": "violin", "articulation": "arco-major-trill",
        "out": "violin-trill-phil", "manifest": "violin-trill-manifest.json",
        "name": "Violín trino mayor (Philharmonia — trino cadencial)",
    },
    "french-horn-swell": {
        # cresc-decresc es la DINÁMICA (…_very-long_cresc-decresc_normal.mp3):
        # una sola capa 1-127 con solo esa dinámica — el gesto ES el archivo.
        "src": "Brass/french horn", "prefix": "french-horn", "articulation": "normal",
        "solo_dinamica": "cresc-decresc",
        "out": "french-horn-swell-phil", "manifest": "french-horn-swell-manifest.json",
        "name": "Trompa swell cresc-decresc (Philharmonia — gesto de tensión)",
    },
    "violin-lead": {
        # VIOLÍN SOLISTA CON ATAQUE DE ARCO (2026-08-23). El banco `violin` (U Iowa) se
        # troceó de pasajes sostenidos y cada nota ENTRA EN SWELL: no hay recorte que lo
        # cure (30 de 36 casos medidos eran swell, no crescendo). Philharmonia trae 190
        # tomas de UN segundo (1_arco-normal) en todas las dinámicas: ataque de arco real
        # y cuerpo suficiente. Para lead/fiddle/instrument; el Iowa sigue en colchón.
        "src": "Strings/violin", "prefix": "violin", "articulation": "arco-normal",
        "prefer_duration": ["1", "15", "05"],
        "out": "violin-lead-phil", "manifest": "violin-lead-manifest.json",
        "name": "Violín solista (Philharmonia — tomas de 1 s, ataque de arco, 3 capas)",
    },
    "trumpet-stab": {
        # STABS ff DE TROMPETA (2026-08-23, oído: "las trompetas parecen cansadas, sin
        # vidilla" en todos los géneros). Las articulaciones de gesto de Philharmonia
        # para trompeta son escasas (7 staccato, 6 gliss) y no dan banco; pero las tomas
        # CORTAS (025 = un cuarto de segundo) a forte/fortissimo son stabs reales con el
        # filo del metal que sopla con ganas: 32 notas G3-E6 en forte, 21 G3-F5 en ff.
        # Sustituye a trumpet-stac (VSCO, 11 notas) en los stabs de ska/salsa/funk/balkan.
        # prefer_short: coge la toma MÁS CORTA por (nota, dinámica), al revés que el resto.
        "src": "Brass/trumpet", "prefix": "trumpet", "articulation": "normal",
        "prefer_short": True,
        "layers": [("mf", 1, 74, ["forte", "mezzo-forte"]), ("ff", 75, 127, ["fortissimo", "forte"])],
        "out": "trumpet-stab-phil", "manifest": "trumpet-stab-manifest.json",
        "name": "Trompeta stab (Philharmonia — tomas cortas f/ff)",
    },
    "tuba": {
        # el banco viejo (9 muestras, etiquetado sospechoso: wav tuba-38 servido
        # como zona 50) era el último estirón de los orquestales (−7 st).
        "src": "Brass/tuba", "prefix": "tuba", "articulation": "normal",
        "out": "tuba-phil", "manifest": "tuba-manifest.json",
        "name": "Tuba (Philharmonia — 3 capas pp/mf/ff)",
    },
    "cello": {
        "src": "Strings/cello", "prefix": "cello", "articulation": "arco-normal",
        "out": "cello-phil", "manifest": "cello-manifest.json",
        "name": "Cello (Philharmonia — 3 capas pp/mf/ff, arco)",
    },
    "french-horn": {
        "src": "Brass/french horn", "prefix": "french-horn", "articulation": "normal",
        "out": "french-horn-phil", "manifest": "french-horn-manifest.json",
        "name": "Trompa (Philharmonia — 3 capas pp/mf/ff)",
    },
    "sax": {
        "src": "Woodwind/saxophone", "prefix": "saxophone", "articulation": "normal",
        "out": "sax-phil", "manifest": "sax-manifest.json",
        "name": "Saxofón alto (Philharmonia — 3 capas pp/mf/ff)",
    },
}

LICENSE = "Philharmonia Orchestra (uso libre en cualquier proyecto; prohibida la reventa como samples)"

# NORMALIZACIÓN (2026-07-10): los mp3 de Philharmonia vienen ~13-19 dB más bajos
# que los bancos U Iowa de la casa (cello_48 −30.9 vs −12.1) → el cello lead medía
# −48 en cinematic. Patrón de la casa (clarinet-uiowa): TODAS las capas al mismo
# RMS (~−17.5); la capa aporta TIMBRE, el nivel lo pone la velocity al reproducir.
# Exportamos FLAC con ganancia medida por archivo y techo de pico −1 dBFS.
TARGET_RMS_DB = -17.5

def medir_niveles(ruta):
    salida = subprocess.run(
        ["ffmpeg", "-i", ruta, "-af", "astats=metadata=1", "-f", "null", "-"],
        capture_output=True, text=True).stderr
    rms = peak = None
    for linea in salida.splitlines():
        if rms is None and "RMS level dB" in linea:
            try: rms = float(linea.split()[-1])
            except ValueError: pass
        if peak is None and "Peak level dB" in linea:
            try: peak = float(linea.split()[-1])
            except ValueError: pass
    return rms, peak

def exportar_normalizado(origen, destino_flac):
    """True si exportó; False si el mp3 de origen está corrupto (pasa en los
    packs Philharmonia: p.ej. saxophone_Fs3_15_fortissimo no decodifica)."""
    rms, peak = medir_niveles(origen)
    if rms is None:
        return False
    ganancia = TARGET_RMS_DB - rms
    if peak is not None:
        ganancia = min(ganancia, -1.0 - peak)   # techo: nunca clipear
    resultado = subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-i", origen,
         "-af", f"volume={ganancia:.2f}dB", "-ar", "44100", destino_flac],
        capture_output=True)
    return resultado.returncode == 0


def extraer_mejor_golpe(origen, destino_flac):
    """Trocea una frase por silencio y exporta el golpe de mayor RMS, normalizado."""
    det = subprocess.run(
        ["ffmpeg", "-i", origen, "-af", "silencedetect=noise=-38dB:d=0.12", "-f", "null", "-"],
        capture_output=True, text=True).stderr
    inicios, finales = [0.0], []
    for linea in det.splitlines():
        if "silence_start" in linea:
            try: finales.append(float(linea.split("silence_start:")[1].split()[0]))
            except (ValueError, IndexError): pass
        if "silence_end" in linea:
            try: inicios.append(float(linea.split("silence_end:")[1].split()[0]))
            except (ValueError, IndexError): pass
    segmentos = []
    for ini in inicios:
        fin = next((f for f in sorted(finales) if f > ini + 0.03), None)
        if fin is not None and fin - ini <= 2.5:
            segmentos.append((ini, fin))
    if not segmentos:
        return False
    mejor, mejor_rms = None, -999.0
    for (ini, fin) in segmentos[:8]:
        med = subprocess.run(
            ["ffmpeg", "-ss", f"{max(0, ini - 0.015):.3f}", "-t", f"{fin - ini + 0.05:.3f}", "-i", origen,
             "-af", "astats=metadata=1", "-f", "null", "-"], capture_output=True, text=True).stderr
        rms = None
        for l in med.splitlines():
            if "RMS level dB" in l:
                try: rms = float(l.split()[-1])
                except ValueError: pass
                break
        if rms is not None and rms > mejor_rms:
            mejor, mejor_rms = (ini, fin), rms
    if not mejor:
        return False
    ganancia = TARGET_RMS_DB - mejor_rms
    resultado = subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-ss", f"{max(0, mejor[0] - 0.015):.3f}",
         "-t", f"{mejor[1] - mejor[0] + 0.08:.3f}", "-i", origen,
         "-af", f"volume={min(ganancia, 18):.2f}dB,afade=t=out:st={mejor[1] - mejor[0]:.3f}:d=0.06",
         "-ar", "44100", destino_flac], capture_output=True)
    return resultado.returncode == 0


def build(key):
    cfg = INSTRUMENTS[key]
    src_dir = os.path.join(RAW, cfg["src"])
    if not os.path.isdir(src_dir):
        print(f"[{key}] FALTA {src_dir} — extrae el zip primero")
        return False

    # catálogo: (midi, dinámica) → mejor archivo por duración
    catalog = {}
    pattern = re.compile(
        re.escape(cfg["prefix"]) + r"_([A-Gsb0-9]+)_([a-z0-9-]+)_([a-z-]+)_" + re.escape(cfg["articulation"]) + r"\.mp3$"
    )
    for filename in os.listdir(src_dir):
        match = pattern.fullmatch(filename)
        if not match:
            continue
        midi = note_to_midi(match.group(1))
        duration_rank = DURATION_RANK.get(match.group(2), 0)
        dynamic = match.group(3)
        if midi is None or duration_rank == 0:
            continue
        clave = (midi, dynamic)
        if cfg.get("prefer_duration"):
            # orden explícito de duraciones: la primera de la lista que exista gana
            orden = cfg["prefer_duration"]
            if match.group(2) not in orden:
                continue
            rango = len(orden) - orden.index(match.group(2))   # mayor = más preferida
            if clave not in catalog or rango > catalog[clave][0]:
                catalog[clave] = (rango, filename)
        elif cfg.get("prefer_short"):
            # stabs: solo tomas de duración fija (025/05/1), la más corta gana
            if match.group(2) not in ("025", "05", "1"):
                continue
            if clave not in catalog or duration_rank < catalog[clave][0]:
                catalog[clave] = (duration_rank, filename)
        elif clave not in catalog or duration_rank > catalog[clave][0]:
            catalog[clave] = (duration_rank, filename)

    if not catalog:
        print(f"[{key}] sin archivos que casen en {src_dir}")
        return False

    out_dir = os.path.join(READY, cfg["out"])
    os.makedirs(out_dir, exist_ok=True)
    midis = sorted({midi for (midi, _dyn) in catalog})
    capas = ([(cfg["solo_dinamica"], 1, 127, [cfg["solo_dinamica"]])]
             if cfg.get("solo_dinamica") else cfg.get("layers", VELOCITY_LAYERS))
    files_manifest = []
    copiados = 0
    for midi in midis:
        for layer_name, vel_low, vel_high, dynamics in capas:
            destino = f"{key}_{midi}_{layer_name}.flac"
            exportado = False
            for dynamic in dynamics:   # si un mp3 está corrupto, probar la siguiente dinámica
                if (midi, dynamic) not in catalog:
                    continue
                elegido = catalog[(midi, dynamic)][1]
                exporta = extraer_mejor_golpe if cfg.get("split_phrase") else exportar_normalizado
                if exporta(os.path.join(src_dir, elegido), os.path.join(out_dir, destino)):
                    exportado = True
                    break
                print(f"  ⚠ {elegido} corrupto — pruebo siguiente dinámica")
            if not exportado:
                continue
            copiados += 1
            files_manifest.append({
                "file": f"assets/multisamples/ready-lite/{cfg['out']}/{destino}",
                "midi": midi,
                "midiHigh": midi,
                "velLow": vel_low,
                "velHigh": vel_high,
            })

    manifest = {
        "name": cfg["name"],
        "rootMidi": midis[len(midis) // 2],
        "velocityLayers": True,
        "license": LICENSE,
        "source": "scripts/build-philharmonia-bank.py (raw/philharmonia, gitignored)",
        "files": files_manifest,
    }
    ruta_manifest = os.path.join(MANIFEST_DIR, cfg["manifest"])
    with open(ruta_manifest, "w") as f:
        json.dump(manifest, f, indent=1)
    print(f"[{key}] {len(midis)} notas ({midis[0]}-{midis[-1]}), {copiados} archivos → {cfg['out']}, manifest {cfg['manifest']}")
    return True


if __name__ == "__main__":
    objetivos = sys.argv[1:] or list(INSTRUMENTS)
    ok = all(build(k) for k in objetivos)
    sys.exit(0 if ok else 1)
