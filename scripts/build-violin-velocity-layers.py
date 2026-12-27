#!/usr/bin/env python3
"""
Capas de velocidad reales (mf + ff) del VIOLIN desde U Iowa MIS (dominio publico).

Extiende build-violin-split.py a DOS dinamicas: reusa la misma maquinaria (split por
silencio + verificacion/correccion de afinacion contra la escala cromatica nominal) y
emite un manifest con velLow/velHigh por zona, de modo que el motor (pick-sample-from-bank)
elige mf en las notas suaves y ff en los acentos -> el violin RESPIRA en vez de sonar a
una sola intensidad ("capa unica de velocidad limita el realismo", aviso del realism-audit).

Fuentes:
  - mf: los wav agrupados que YA tenemos en ready-lite/violin/ (Violin.arco.mf.sulX...).
  - ff: los aiff agrupados descargados de Iowa en raw/violin-uiowa-ff/ (gitignored).
        Se convierten a wav mono 44.1k al vuelo para el analisis de afinacion.

Salida: ready-lite/violin-split/violin_<midi>.wav (mf) y violin_<midi>_ff.wav (ff) +
violin-manifest.json con 1-2 zonas por nota. Reparto de velocidad: mf 1..95, ff 96..127
(las velocities de acento del compositor ~104-116 caen en ff; las normales/ghost en mf).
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
ROOT = os.path.join(HERE, "..")
SRC_MF = os.path.join(ROOT, "assets/multisamples/ready-lite/violin")
SRC_FF = os.path.join(ROOT, "assets/multisamples/raw/violin-uiowa-ff")
FF_WAV = os.path.join(ROOT, "assets/multisamples/raw/violin-uiowa-ff-wav")  # conversion de trabajo
OUT = os.path.join(ROOT, "assets/multisamples/ready-lite/violin-split")
MANIFEST = os.path.join(ROOT, "assets/multisamples/violin-manifest.json")
os.makedirs(OUT, exist_ok=True)
os.makedirs(FF_WAV, exist_ok=True)

VEL_SPLIT = 96  # velocity < 96 -> mf ; >= 96 -> ff (acentos del compositor)
LO, HI = 55, 100  # rango de exportacion (sol3..mi7)

# archivo -> (midi_inicial_nominal, num_notas_esperado) -- cromatico desde el inicio.
SOURCE_MF = {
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
SOURCE_FF = {
    "Violin.arco.ff.sulG.G3B3.mono.wav": (55, 5),
    "Violin.arco.ff.sulG.C4B4.mono.wav": (60, 12),
    "Violin.arco.ff.sulD.D4B4.mono.wav": (62, 10),
    "Violin.arco.ff.sulA.A4B4.mono.wav": (69, 3),
    "Violin.arco.ff.sulA.C5B5.mono.wav": (72, 12),
    "Violin.arco.ff.sulD.C5B5.mono.wav": (72, 12),
    "Violin.arco.ff.sulG.C5D5.mono.wav": (72, 3),
    "Violin.arco.ff.sulE.E5B5.mono.wav": (76, 8),
    "Violin.arco.ff.sulA.C6Ab6.mono.wav": (84, 9),   # C6..G#6 (Ab6)
    "Violin.arco.ff.sulD.C6.mono.wav": (84, 1),
    "Violin.arco.ff.sulE.C6B6.mono.wav": (84, 12),
    "Violin.arco.ff.sulE.C7E7.mono.wav": (96, 5),
}

# midi -> archivo preferido para desempatar (cuerda en posicion baja = mas cuerpo)
def preferred_for(midi, dyn):
    if dyn == "ff":
        if midi <= 59:
            return "Violin.arco.ff.sulG.G3B3.mono.wav"
        if midi <= 61:
            return "Violin.arco.ff.sulG.C4B4.mono.wav"
        if midi <= 71:
            return "Violin.arco.ff.sulD.D4B4.mono.wav"
        if midi <= 77:
            return "Violin.arco.ff.sulD.C5B5.mono.wav"
        if midi <= 83:
            return "Violin.arco.ff.sulE.E5B5.mono.wav"
        return "Violin.arco.ff.sulE.C6B6.mono.wav"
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
    start = int((seg[0] + 0.4) * rate)
    end = min(int((seg[0] + 1.4) * rate), int(seg[1] * rate))
    return data[start:end]


def measure_deviation(path, midi):
    rate, data = load_mono_wav(path)
    body = data[int(0.4 * rate):min(int(1.4 * rate), len(data))]
    return deviation_of(body, rate, midi)


def export_note(src, start, end, midi, suffix, pitch_factor=1.0):
    name = f"violin_{midi}{suffix}.wav"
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
    return name


IOWA_BASE = "https://theremin.music.uiowa.edu/sound%20files/MIS/Strings/violin2012/"


def fetch_ff_aiffs():
    """Descarga los aiff ff de Iowa (dominio publico) si faltan -> script auto-contenido y
    reproducible sin commitear 20MB de wav (raw/ esta gitignored). Idempotente."""
    os.makedirs(SRC_FF, exist_ok=True)
    for fname in SOURCE_FF:
        aiff = fname.replace(".mono.wav", ".mono.aif")
        aiff_path = os.path.join(SRC_FF, aiff)
        if os.path.exists(aiff_path) and os.path.getsize(aiff_path) > 10000:
            continue
        url = IOWA_BASE + aiff.replace(" ", "%20")
        print(f"  descargando {aiff} ...")
        subprocess.run(["curl", "-s", "--max-time", "300", "-o", aiff_path, url], check=False)


def convert_ff_aiffs():
    """ff llega como .aiff de Iowa; lo paso a wav mono 44.1k para el analisis de afinacion."""
    fetch_ff_aiffs()
    if not os.path.isdir(SRC_FF):
        return
    for fname in SOURCE_FF:
        wav_path = os.path.join(FF_WAV, fname)
        aiff_path = os.path.join(SRC_FF, fname.replace(".mono.wav", ".mono.aif"))
        if os.path.exists(wav_path):
            continue
        if not os.path.exists(aiff_path):
            continue
        subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
                        "-i", aiff_path, "-ac", "1", "-ar", "44100", wav_path], check=True)


def process_dynamic(dyn, src_dir, source_files, suffix):
    """Analiza + exporta una dinamica. Devuelve {midi: filename} y lista de avisos."""
    candidates = {}
    errors = []
    for fname, (start_midi, expected) in source_files.items():
        src = os.path.join(src_dir, fname)
        if not os.path.exists(src):
            errors.append(f"[{dyn}] falta {src}")
            continue
        segs, calib = detect_segments_tolerant(src, expected)
        if not segs:
            errors.append(f"[{dyn}] {fname}: ninguna calibracion da {expected}+-1 -> SALTADO")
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
        label = f"[{dyn}] {fname} calib {calib} shift {best_shift:+d}"
        if best_good < max(2, len(segs) // 2):
            errors.append(f"{label}: solo {best_good}/{len(segs)} afinan -> SALTADO")
            continue
        used = 0
        for i, (seg, dev) in enumerate(zip(segs, best_devs)):
            midi = start_midi + i + best_shift
            if dev is None or abs(dev) > 1.4 or (seg[1] - seg[0]) < 0.8 or not (LO <= midi <= HI):
                continue
            candidates.setdefault(midi, []).append((abs(dev), dev, fname, seg))
            used += 1
        print(f"OK {label}: {len(segs)} segmentos, {used} candidatos")

    chosen = {}
    corrected = []
    for midi in range(LO, HI + 1):
        options = candidates.get(midi)
        if not options:
            continue
        pref = preferred_for(midi, dyn)
        options.sort(key=lambda o: (o[2] != pref, o[0]))
        for _, dev, fname, seg in options:
            src = os.path.join(src_dir, fname)
            applied = dev
            dst_name = export_note(src, seg[0], seg[1], midi, suffix,
                                   pitch_factor=2.0 ** (-applied / 12.0) if abs(applied) > 0.15 else 1.0)
            if abs(applied) <= 0.15:
                applied = 0.0
            dst = os.path.join(OUT, dst_name)
            residual = measure_deviation(dst, midi)
            attempts = 0
            while residual is not None and abs(residual) > 0.30 and attempts < 3 and abs(applied + residual) < 2.0:
                applied += residual
                export_note(src, seg[0], seg[1], midi, suffix, pitch_factor=2.0 ** (-applied / 12.0))
                residual = measure_deviation(dst, midi)
                attempts += 1
            if residual is None or abs(residual) > 0.30:
                errors.append(f"[{dyn}] {fname} nota {midi}: residual {residual and round(residual,2)} -> alternativa")
                continue
            with wave.open(dst, "rb") as ex:
                secs = ex.getnframes() / ex.getframerate()
            if secs < 0.7:
                errors.append(f"[{dyn}] {fname} nota {midi}: export {round(secs,2)}s -> alternativa")
                continue
            if abs(applied) > 0.0:
                corrected.append((midi, round(applied, 2)))
            chosen[midi] = dst_name
            break
        else:
            errors.append(f"[{dyn}] nota {midi}: ningun candidato valido")
    if corrected:
        print(f"[{dyn}] afinacion corregida en {len(corrected)} notas: " +
              ", ".join(f"{m}({d:+.2f})" for m, d in corrected))
    return chosen, errors


# ── Fase 0: convertir ff aiff -> wav de trabajo ───────────────────────────────
convert_ff_aiffs()

# ── Fase 1+2 por dinamica ─────────────────────────────────────────────────────
chosen_mf, errors_mf = process_dynamic("mf", SRC_MF, SOURCE_MF, "")
chosen_ff, errors_ff = process_dynamic("ff", FF_WAV, SOURCE_FF, "_ff")
errors = errors_mf + errors_ff

# ── Limpiar huerfanos (mantiene mf y ff elegidos) ─────────────────────────────
keep = set(chosen_mf.values()) | set(chosen_ff.values())
for stray in os.listdir(OUT):
    if stray.endswith(".wav") and stray not in keep:
        os.remove(os.path.join(OUT, stray))

# ── Manifest con velLow/velHigh ───────────────────────────────────────────────
files = []
all_midis = sorted(set(chosen_mf) | set(chosen_ff))
dual = 0
for midi in all_midis:
    rel = "assets/multisamples/ready-lite/violin-split/"
    has_mf = midi in chosen_mf
    has_ff = midi in chosen_ff
    if has_mf and has_ff:
        files.append({"file": rel + chosen_mf[midi], "midi": midi, "midiHigh": midi, "velLow": 1, "velHigh": VEL_SPLIT - 1})
        files.append({"file": rel + chosen_ff[midi], "midi": midi, "midiHigh": midi, "velLow": VEL_SPLIT, "velHigh": 127})
        dual += 1
    elif has_mf:
        files.append({"file": rel + chosen_mf[midi], "midi": midi, "midiHigh": midi, "velLow": 1, "velHigh": 127})
    else:
        files.append({"file": rel + chosen_ff[midi], "midi": midi, "midiHigh": midi, "velLow": 1, "velHigh": 127})

manifest = {
    "name": "Violin",
    "source": "ready-lite/Iowa MIS arco mf+ff, split por silencio + afinacion verificada + capas de velocidad (scripts/build-violin-velocity-layers.py)",
    "rootMidi": 67,
    "files": files,
}
with open(MANIFEST, "w") as fh:
    json.dump(manifest, fh, indent=2)

# ── Reporte ───────────────────────────────────────────────────────────────────
print(f"\n=== violin manifest: {len(all_midis)} notas, {dual} con 2 capas (mf+ff), {len(files)} zonas ===")
print(f"    mf={len(chosen_mf)} notas, ff={len(chosen_ff)} notas")
missing = [m for m in range(LO, HI + 1) if m not in set(chosen_mf) | set(chosen_ff)]
if missing:
    print(f"FALTAN midis (cubre fallback de zona cercana): {missing}")
if errors:
    print("AVISOS:")
    for e in errors:
        print("  -", e)
core_missing = [m for m in range(55, 85) if m not in chosen_mf]
if len(core_missing) > 6:
    print(f"FALLO: faltan demasiadas mf del nucleo 55-84: {core_missing}")
    sys.exit(1)
print(f"manifest escrito: {MANIFEST}")
