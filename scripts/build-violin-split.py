#!/usr/bin/env python3
"""
Parte las grabaciones agrupadas de VIOLIN (arco, mf, una cuerda por archivo, varias
notas sostenidas separadas por silencio) en notas individuales afinadas.

Mismo problema y misma maquinaria que build-upright-bass-split.py: el manifest
apuntaba a los WAV CRUDOS multi-nota (27-71s, un recorrido por la cuerda por wav)
mapeando un rango MIDI entero a UN archivo -> al pedir una nota se reproducía una
posición cualquiera del archivo pitch-shifteada = "el violinista no sabe tocar"
(desafinado/notas equivocadas). Aquí se trocea por silencio, se mide el desvío de
afinación de cada nota contra la escala cromática nominal y se corrige.

Diferencias con el contrabajo (pizz): el violín es ARCO (sostenido, ataque suave),
así que el umbral de silencio se calibra por archivo (el cuerpo de la nota es
estable y largo). El archivo de 2 octavas (sulG.C4B5) se funde y se descarta solo
(detect_segments_tolerant no encuentra calibración con el recuento esperado);
otras cuerdas cubren ese rango.

Fuente: assets/multisamples/ready-lite/violin/*.wav (ya normalizados a -3 dB pico,
lo que da una detección de silencio limpia). Salida: ready-lite/violin-split/ +
violin-manifest.json con UNA zona por nota.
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
import subprocess, re, os, sys, wave, math, json
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
SRC_DIR = os.path.join(HERE, "..", "assets/multisamples/ready-lite/violin")
OUT = os.path.join(HERE, "..", "assets/multisamples/ready-lite/violin-split")
MANIFEST = os.path.join(HERE, "..", "assets/multisamples/violin-manifest.json")
os.makedirs(OUT, exist_ok=True)

# archivo -> (midi_inicial_nominal, num_notas_esperado) -- cromatico desde el inicio
SOURCE_FILES = {
    "Violin.arco.mf.sulG.G3B3.mono.wav": (55, 5),
    "Violin.arco.mf.sulG.C4B5.mono.wav": (60, 24),   # 2 octavas: suele fundirse -> se autodescarta
    "Violin.arco.mf.sulD.D4B4.mono.wav": (62, 10),
    "Violin.arco.mf.sulA.A4B4.mono.wav": (69, 3),
    "Violin.arco.mf.sulA.C5B5.mono.wav": (72, 12),
    "Violin.arco.mf.sulD.C5B5.mono.wav": (72, 12),
    "Violin.arco.mf.sulG.C5F5.mono.wav": (72, 6),
    "Violin.arco.mf.sulE.E5B5.mono.wav": (76, 8),
    "Violin.arco.mf.sulA.C6Bb6.mono.wav": (84, 11),
    "Violin.arco.mf.sulD.C6D6.mono.wav": (84, 3),
    "Violin.arco.mf.sulE.C6B6.mono.wav": (84, 12),
    "Violin.arco.mf.sulE.C7E7.mono.wav": (96, 5),
}

LO, HI = 55, 100  # rango de exportacion (sol3..mi7); el nucleo del fiddle celta es 55-88

# midi -> archivo preferido para desempatar (cuerda en posicion baja = mas cuerpo)
def preferred_for(midi):
    if midi <= 59:
        return "Violin.arco.mf.sulG.G3B3.mono.wav"
    if midi <= 61:
        return "Violin.arco.mf.sulG.C4B5.mono.wav"
    if midi <= 71:
        return "Violin.arco.mf.sulD.D4B4.mono.wav"
    if midi <= 77:
        return "Violin.arco.mf.sulD.C5B5.mono.wav"
    if midi <= 83:
        return "Violin.arco.mf.sulE.E5B5.mono.wav"
    return "Violin.arco.mf.sulE.C6B6.mono.wav"

CALIBRATIONS = [(-45, 0.2), (-42, 0.2), (-48, 0.2), (-45, 0.25), (-42, 0.25),
                (-48, 0.25), (-45, 0.3), (-50, 0.2), (-40, 0.2), (-50, 0.3),
                (-38, 0.2), (-52, 0.25), (-45, 0.15), (-42, 0.3)]


def detect_segments(path, noise_db, min_sil):
    cmd = ["ffmpeg", "-hide_banner", "-i", path,
           "-af", f"silencedetect=noise={noise_db}dB:d={min_sil}", "-f", "null", "-"]
    out = subprocess.run(cmd, capture_output=True, text=True).stderr
    dur = None
    m = re.search(r"Duration: (\d+):(\d+):([\d.]+)", out)
    if m:
        dur = int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3))
    sil_starts = [float(x) for x in re.findall(r"silence_start: (-?[\d.]+)", out)]
    onsets = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", out)]
    if sil_starts and (not onsets or sil_starts[0] < onsets[0]) and sil_starts[0] >= 0.4:
        onsets.insert(0, 0.0)
    segments = []
    for i, onset in enumerate(onsets):
        offset = onsets[i + 1] - 0.05 if i + 1 < len(onsets) else dur
        if offset and offset > onset + 0.5:   # nota de arco util >= 0.5s
            segments.append((onset, offset))
    return segments


def detect_segments_tolerant(path, expected):
    near = None
    for noise_db, min_sil in CALIBRATIONS:
        segs = detect_segments(path, noise_db, min_sil)
        if len(segs) == expected:
            return segs, (noise_db, min_sil)
        if near is None and abs(len(segs) - expected) == 1:
            near = (segs, (noise_db, min_sil))
    return near if near else (None, None)


def load_mono_wav(path):
    with wave.open(path, "rb") as wf:
        rate = wf.getframerate()
        data = np.frombuffer(wf.readframes(wf.getnframes()), dtype=np.int16).astype(np.float64)
    return rate, data


def spectrum_of(signal, rate):
    if len(signal) < rate // 8:
        return None, None
    signal = signal * np.hanning(len(signal))
    fft_size = 1 << 17
    spectrum = np.abs(np.fft.rfft(signal, fft_size))
    peak = spectrum.max()
    if not peak:
        return None, None
    spectrum /= peak
    freqs = np.fft.rfftfreq(fft_size, 1.0 / rate)
    return freqs, spectrum


def deviation_of(signal, rate, midi, band_st=1.3):
    freqs, spectrum = spectrum_of(signal, rate)
    if freqs is None or spectrum is None:
        return None
    f0_nominal = 440.0 * (2.0 ** ((midi - 69) / 12.0))
    estimates = []
    for harmonic in range(1, 5):
        center = f0_nominal * harmonic
        band_mask = (freqs >= center * 2.0 ** (-band_st / 12.0)) & (freqs <= center * 2.0 ** (band_st / 12.0))
        band = spectrum[band_mask]
        if not band.size:
            continue
        idx = int(np.argmax(band))
        estimates.append((float(band[idx]), freqs[band_mask][idx] / harmonic))
    if not estimates:
        return None
    estimates.sort(key=lambda pair: pair[0], reverse=True)
    top_freqs = sorted(f for _, f in estimates[:3])
    f0_real = top_freqs[len(top_freqs) // 2]
    return 12.0 * math.log2(f0_real / f0_nominal)


def segment_body(data, rate, seg):
    # cuerpo del arco: 0.4s tras el onset (fuera del ataque suave), hasta 1.4s
    start = int((seg[0] + 0.4) * rate)
    end = min(int((seg[0] + 1.4) * rate), int(seg[1] * rate))
    return data[start:end]


def measure_deviation(path, midi):
    rate, data = load_mono_wav(path)
    body = data[int(0.4 * rate):min(int(1.4 * rate), len(data))]
    return deviation_of(body, rate, midi)


def export_note(src, start, end, midi, pitch_factor=1.0):
    name = f"violin_{midi}.wav"
    dst = os.path.join(OUT, name)
    dur = min(end - start, 3.0) + 0.10   # cap 3s: one-shot con cola, el playback loopea
    correction = ""
    if abs(pitch_factor - 1.0) > 1e-4:
        correction = f"asetrate={int(round(44100 * pitch_factor))},aresample=44100,"
    af = (correction +
          "silenceremove=start_periods=1:start_silence=0.02:start_threshold=-50dB,"
          "areverse,silenceremove=start_periods=1:start_silence=0.05:start_threshold=-65dB,areverse,"
          "loudnorm=I=-18:TP=-2:dual_mono=true")
    cmd = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
           "-ss", str(max(0, start - 0.03)), "-t", str(dur), "-i", src,
           "-ac", "1", "-ar", "44100", "-af", af, dst]
    subprocess.run(cmd, check=True)
    return dst


# Fase 1: analizar -> candidatos
candidates = {}
analysis_errors = []
for fname, (start_midi, expected) in SOURCE_FILES.items():
    src = os.path.join(SRC_DIR, fname)
    if not os.path.exists(src):
        analysis_errors.append(f"falta {src}")
        continue
    segs, calib = detect_segments_tolerant(src, expected)
    if not segs:
        analysis_errors.append(f"{fname}: ninguna calibracion da {expected}+-1 -> SALTADO")
        continue
    rate, data = load_mono_wav(src)
    best_shift, best_devs, best_score = 0, [], None
    for shift in (-1, 0, 1):
        devs = []
        for i, seg in enumerate(segs):
            midi = start_midi + i + shift
            dev = deviation_of(segment_body(data, rate, seg), rate, midi) if LO - 2 <= midi <= HI + 2 else None
            devs.append(dev)
        anchor_devs = [abs(d) for d in devs[:4] if d is not None]
        if not anchor_devs:
            continue
        score = sum(anchor_devs) / len(anchor_devs) + 0.25 * abs(shift)
        if best_score is None or score < best_score:
            best_shift, best_devs, best_score = shift, devs, score
    best_good = sum(1 for d in best_devs if d is not None and abs(d) < 0.9)
    label = f"{fname} calib {calib} shift {best_shift:+d}"
    if best_good < max(2, len(segs) // 2):
        analysis_errors.append(f"{label}: solo {best_good}/{len(segs)} afinan -> SALTADO")
        continue
    used = 0
    for i, (seg, dev) in enumerate(zip(segs, best_devs)):
        midi = start_midi + i + best_shift
        if dev is None or abs(dev) > 1.4 or (seg[1] - seg[0]) < 0.8 or not (LO <= midi <= HI):
            continue
        candidates.setdefault(midi, []).append((abs(dev), dev, fname, seg))
        used += 1
    print(f"OK {label}: {len(segs)} segmentos, {used} candidatos")

# Fase 2: elegir, exportar con correccion, verificar residuo
total = 0
errors = list(analysis_errors)
chosen = {}
corrected = []
for midi in range(LO, HI + 1):
    options = candidates.get(midi)
    if not options:
        continue
    pref = preferred_for(midi)
    options.sort(key=lambda o: (o[2] != pref, o[0]))
    for _, dev, fname, seg in options:
        src = os.path.join(SRC_DIR, fname)
        applied = dev
        dst = export_note(src, seg[0], seg[1], midi,
                          pitch_factor=2.0 ** (-applied / 12.0) if abs(applied) > 0.15 else 1.0)
        if abs(applied) <= 0.15:
            applied = 0.0
        residual = measure_deviation(dst, midi)
        attempts = 0
        while residual is not None and abs(residual) > 0.30 and attempts < 3 and abs(applied + residual) < 2.0:
            applied += residual
            dst = export_note(src, seg[0], seg[1], midi, pitch_factor=2.0 ** (-applied / 12.0))
            residual = measure_deviation(dst, midi)
            attempts += 1
        if residual is None or abs(residual) > 0.30:
            errors.append(f"{fname} nota {midi}: residual {residual and round(residual,2)} -> alternativa")
            continue
        with wave.open(dst, "rb") as ex:
            secs = ex.getnframes() / ex.getframerate()
        if secs < 0.7:
            errors.append(f"{fname} nota {midi}: export {round(secs,2)}s -> alternativa")
            continue
        if abs(applied) > 0.0:
            corrected.append((midi, round(applied, 2)))
        chosen[midi] = f"violin_{midi}.wav"
        total += 1
        break
    else:
        errors.append(f"nota {midi}: ningun candidato valido")

# limpiar huerfanos
for stray in os.listdir(OUT):
    if stray.endswith(".wav") and stray not in chosen.values():
        os.remove(os.path.join(OUT, stray))

# manifest: una zona por nota
files = []
for midi in sorted(chosen):
    files.append({
        "file": f"assets/multisamples/ready-lite/violin-split/{chosen[midi]}",
        "midi": midi, "midiHigh": midi, "velLow": 1, "velHigh": 127,
    })
manifest = {
    "name": "Violin",
    "source": "ready-lite arco mf, split por silencio + afinacion verificada (scripts/build-violin-split.py)",
    "rootMidi": 67,
    "files": files,
}
with open(MANIFEST, "w") as fh:
    json.dump(manifest, fh, indent=2)

missing = [m for m in range(LO, HI + 1) if m not in chosen]
print(f"\n=== {total} notas exportadas a {OUT} ===")
if corrected:
    print(f"afinacion corregida en {len(corrected)} notas: " +
          ", ".join(f"{m}({d:+.2f})" for m, d in corrected))
if missing:
    print(f"FALTAN midis (cubre fallback de zona cercana): {missing}")
if errors:
    print("AVISOS:")
    for e in errors:
        print("  -", e)
# nucleo del fiddle celta 55-84: si faltan muchas, fallo
core_missing = [m for m in range(55, 85) if m not in chosen]
if len(core_missing) > 6:
    print(f"FALLO: faltan demasiadas del nucleo 55-84: {core_missing}")
    sys.exit(1)
print(f"manifest escrito: {MANIFEST}")
