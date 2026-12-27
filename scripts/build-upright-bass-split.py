#!/usr/bin/env python3
"""
Parte las grabaciones agrupadas de contrabajo pizz de U Iowa (dominio publico) en
notas individuales. Espejo de build-trumpet-velocity-layers.py, con dos defensas
extra que la trompeta no necesitaba:

BUG que arregla: el manifest de upright-bass apuntaba a los archivos CRUDOS
multi-nota (22-75s, una cuerda entera cromatica por wav) como si fueran una sola
nota -> primera nota estirada hasta 12 semitonos + notas fantasma cuando el
sustain dura mas que el primer pizz.

Defensas (los archivos de contrabajo son mas sucios que los de trompeta):
1. ALINEACION POR PITCH: en varios archivos la primera nota arranca en t~0 (sin
   silencio de cabeza) y la deteccion por silencio pierde una posicion, dejando
   un segmento "fantasma" de cola que cuadra el recuento. Para cada archivo se
   prueban corrimientos -1/0/+1 y gana el que minimiza los desvios de afinacion
   medidos contra la escala cromatica nominal.
2. CORRECCION DE AFINACION: la afinacion de la grabacion original empeora al
   subir de posicion (hasta ~-1 semitono); se mide el desvio real de cada nota
   y se corrige con asetrate en el export, verificando el residuo (<=30 cents).

Los fantasmas se descartan por duracion (<1.2s) y por desvio fuera de rango.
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
import subprocess, re, os, sys, wave, math
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
SRC_DIR = os.path.join(HERE, "..", "assets/multisamples/raw/upright-bass-uiowa")
OUT = os.path.join(HERE, "..", "assets/multisamples/raw/upright-bass-split")
os.makedirs(OUT, exist_ok=True)

# archivo -> (midi_inicial_nominal, num_notas_esperado)
SOURCE_FILES = {
    "Bass.pizz.sulC.mf.C1Eb1.mono.wav": (24, 4),
    "Bass.pizz.sulE.mf.E1B1.mono.wav": (28, 8),
    "Bass.pizz.sulE.mf.C2B2.mono.wav": (36, 12),
    "Bass.pizz.sulE.mf.C3E3.mono.wav": (48, 5),
    "Bass.pizz.sulA.mf.A1B1.mono.wav": (33, 3),
    "Bass.pizz.sulA.mf.C2B2.mono.wav": (36, 12),
    "Bass.pizz.sulA.mf.C3A3.mono.wav": (48, 10),
    "Bass.pizz.sulD.mf.D2B2.mono.wav": (38, 10),
    "Bass.pizz.sulD.mf.C3B3.mono.wav": (48, 12),
    "Bass.pizz.sulD.mf.C4D4.mono.wav": (60, 3),
    "Bass.pizz.sulG.mf.G2B2.mono.wav": (43, 5),
    "Bass.pizz.sulG.mf.C3B3.mono.wav": (48, 12),
    "Bass.pizz.sulG.mf.C4G4.mono.wav": (60, 8),
}

# midi -> archivo preferido para desempatar candidatos (cuerda en posicion baja
# = mas resonancia); si su candidato falla, gana el de menor desvio medido.
PREFERRED = {}
for _midi in range(24, 68):
    if _midi <= 27:
        PREFERRED[_midi] = "Bass.pizz.sulC.mf.C1Eb1.mono.wav"
    elif _midi <= 32:
        PREFERRED[_midi] = "Bass.pizz.sulE.mf.E1B1.mono.wav"
    elif _midi <= 35:
        PREFERRED[_midi] = "Bass.pizz.sulA.mf.A1B1.mono.wav"
    elif _midi <= 37:
        PREFERRED[_midi] = "Bass.pizz.sulA.mf.C2B2.mono.wav"
    elif _midi <= 42:
        PREFERRED[_midi] = "Bass.pizz.sulD.mf.D2B2.mono.wav"
    elif _midi <= 47:
        PREFERRED[_midi] = "Bass.pizz.sulG.mf.G2B2.mono.wav"
    elif _midi <= 57:
        PREFERRED[_midi] = "Bass.pizz.sulA.mf.C3A3.mono.wav"
    elif _midi <= 59:
        PREFERRED[_midi] = "Bass.pizz.sulD.mf.C3B3.mono.wav"
    elif _midi <= 62:
        PREFERRED[_midi] = "Bass.pizz.sulD.mf.C4D4.mono.wav"
    else:
        PREFERRED[_midi] = "Bass.pizz.sulG.mf.C4G4.mono.wav"

# La resonancia del pizz varia por cuerda/registro: un umbral unico no separa
# bien todos los archivos. Se prueban combinaciones; gana la primera que da el
# recuento esperado (o, si ninguna, la primera que da esperado±1: la alineacion
# por pitch absorbe la nota perdida/fantasma).
CALIBRATIONS = [(-30, 0.8), (-35, 0.8), (-25, 0.8), (-30, 1.2), (-35, 1.2),
                (-25, 1.2), (-30, 0.5), (-35, 0.5), (-25, 0.5), (-40, 0.8),
                (-40, 1.2), (-20, 0.8), (-20, 0.5), (-45, 1.5)]


def detect_segments(path, noise_db, min_sil):
    """(start,end) de cada nota usando silencedetect. El pizz resuena mucho, asi
    que el umbral solo detecta ONSETS; el final de cada nota es el onset
    siguiente (menos un margen), para no cortar la resonancia."""
    cmd = ["ffmpeg", "-hide_banner", "-i", path,
           "-af", f"silencedetect=noise={noise_db}dB:d={min_sil}", "-f", "null", "-"]
    out = subprocess.run(cmd, capture_output=True, text=True).stderr
    dur = None
    m = re.search(r"Duration: (\d+):(\d+):([\d.]+)", out)
    if m:
        dur = int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3))
    sil_starts = [float(x) for x in re.findall(r"silence_start: (-?[\d.]+)", out)]
    onsets = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", out)]
    # Archivo que arranca directamente con nota (sin silencio de cabeza):
    # silencedetect no emite silence_end para ella.
    if sil_starts and (not onsets or sil_starts[0] < onsets[0]) and sil_starts[0] >= 0.4:
        onsets.insert(0, 0.0)
    segments = []
    for i, onset in enumerate(onsets):
        offset = onsets[i + 1] - 0.05 if i + 1 < len(onsets) else dur
        if offset and offset > onset + 0.3:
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
    """Desvio en semitonos respecto al midi nominal: picos de los armonicos 1..4
    en banda ±band_st alrededor de cada armonico nominal, mediana de los 3 mas
    fuertes. El cuerpo de la nota (tras el ataque) da la medida estable."""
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
    """Cuerpo de la nota: 0.25s tras el onset (fuera del transitorio), hasta 1s."""
    start = int((seg[0] + 0.25) * rate)
    end = min(int((seg[0] + 1.25) * rate), int(seg[1] * rate))
    return data[start:end]


def measure_deviation(path, midi):
    rate, data = load_mono_wav(path)
    body_end = min(int(1.25 * rate), len(data))
    return deviation_of(data[int(0.25 * rate):body_end], rate, midi)


def export_note(src, start, end, midi, pitch_factor=1.0):
    name = f"bass_{midi}_mf.wav"
    dst = os.path.join(OUT, name)
    dur = (end - start) + 0.10
    # Pre-roll 30ms para conservar el ataque; mono 44.1k; recorta silencio de
    # cabeza/cola; sin lowpass (el pizz no tiene soplo agudo); normaliza suave.
    # pitch_factor corrige la desafinacion de la grabacion original (asetrate
    # cambia pitch y duracion a la vez; en un one-shot el ±10% de duracion da igual).
    correction = ""
    if abs(pitch_factor - 1.0) > 1e-4:
        correction = f"asetrate={int(round(44100 * pitch_factor))},aresample=44100,"
    # cola a -70dB: el decay del pizz sigue siendo audible muy por debajo de
    # -55dB; recortar ahi dejaba notas debiles (B1) en 0.6s sin cola natural
    af = (correction +
          "silenceremove=start_periods=1:start_silence=0.02:start_threshold=-50dB,"
          "areverse,silenceremove=start_periods=1:start_silence=0.05:start_threshold=-70dB,areverse,"
          "loudnorm=I=-18:TP=-2:dual_mono=true")
    cmd = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
           "-ss", str(max(0, start - 0.03)), "-t", str(dur), "-i", src,
           "-ac", "1", "-ar", "44100", "-af", af, dst]
    subprocess.run(cmd, check=True)
    return dst


# ---------------------------------------------------------------------------
# Fase 1: analizar cada archivo -> candidatos (midi -> [(|dev|, dev, file, seg)])
# ---------------------------------------------------------------------------
candidates = {}
analysis_errors = []
for fname, (start_midi, expected) in SOURCE_FILES.items():
    src = os.path.join(SRC_DIR, fname)
    if not os.path.exists(src):
        analysis_errors.append(f"falta {src}")
        continue
    segs, calib = detect_segments_tolerant(src, expected)
    if not segs:
        analysis_errors.append(f"{fname}: ninguna calibracion da {expected}±1 segmentos -> SALTADO")
        continue
    rate, data = load_mono_wav(src)
    # Probar corrimientos ANCLANDO en los primeros 4 segmentos: las posiciones
    # bajas de cada cuerda estan bien afinadas y la desafinacion crece al subir,
    # asi que puntuar todos los segmentos por igual elegia el shift que "absorbe"
    # la desafinacion de la cola (verificado en sulA.C3A3: seg0 clavado en C3 con
    # shift 0 y aun asi ganaba -1). Se penaliza ademas el shift != 0 para no
    # contradecir la etiqueta del archivo en casos ambiguos.
    best_shift, best_devs, best_score = 0, [], None
    for shift in (-1, 0, 1):
        devs = []
        for i, seg in enumerate(segs):
            midi = start_midi + i + shift
            dev = deviation_of(segment_body(data, rate, seg), rate, midi) if 20 <= midi <= 72 else None
            devs.append(dev)
        anchor_devs = [abs(d) for d in devs[:4] if d is not None]
        if not anchor_devs:
            continue
        score = sum(anchor_devs) / len(anchor_devs) + 0.25 * abs(shift)
        if best_score is None or score < best_score:
            best_shift, best_devs, best_score = shift, devs, score
    best_good = sum(1 for d in best_devs if d is not None and abs(d) < 0.9)
    label = f"{fname} calib {calib} shift {best_shift:+d}"
    # Umbral laxo: basta con que la mitad de los segmentos afinen para fiarse de
    # la alineacion; los segmentos malos los descarta el filtro de abajo y la
    # nota sale de otro archivo (candidato alternativo) si lo hay.
    if best_good < max(2, len(segs) // 2):
        analysis_errors.append(f"{label}: solo {best_good}/{len(segs)} segmentos afinan -> SALTADO")
        continue
    used = 0
    for i, (seg, dev) in enumerate(zip(segs, best_devs)):
        midi = start_midi + i + best_shift
        seg_dur = seg[1] - seg[0]
        # fantasmas y colas: cortos o sin pitch coherente; el limite 1.4 admite
        # la desafinacion real medida en posiciones altas (hasta -1.3 st)
        if dev is None or abs(dev) > 1.4 or seg_dur < 1.2 or not (24 <= midi <= 67):
            continue
        candidates.setdefault(midi, []).append((abs(dev), dev, fname, seg))
        used += 1
    print(f"OK {label}: {len(segs)} segmentos, {used} candidatos")

# ---------------------------------------------------------------------------
# Fase 2: elegir candidato por nota, exportar con correccion y verificar
# ---------------------------------------------------------------------------
total = 0
errors = list(analysis_errors)
chosen = {}
corrected = []
for midi in range(24, 68):
    options = candidates.get(midi)
    if not options:
        continue
    options.sort(key=lambda option: (option[2] != PREFERRED.get(midi), option[0]))
    exported = False
    for _, dev, fname, seg in options:
        src = os.path.join(SRC_DIR, fname)
        applied_correction = dev
        dst = export_note(src, seg[0], seg[1], midi,
                          pitch_factor=2.0 ** (-applied_correction / 12.0) if abs(applied_correction) > 0.15 else 1.0)
        if abs(applied_correction) <= 0.15:
            applied_correction = 0.0
        residual = measure_deviation(dst, midi)
        attempts = 0
        while residual is not None and abs(residual) > 0.30 and attempts < 3 and abs(applied_correction + residual) < 2.0:
            applied_correction += residual
            dst = export_note(src, seg[0], seg[1], midi, pitch_factor=2.0 ** (-applied_correction / 12.0))
            residual = measure_deviation(dst, midi)
            attempts += 1
        if residual is None or abs(residual) > 0.30:
            errors.append(f"{fname} nota {midi}: residual {residual and round(residual, 2)} st tras corregir {round(applied_correction, 2)} -> probando alternativa")
            continue
        # nota usable de verdad: el recorte de silencio puede dejar un export
        # demasiado corto (golpe debil al final de un archivo); mejor otra cuerda
        with wave.open(dst, "rb") as exported:
            exported_seconds = exported.getnframes() / exported.getframerate()
        if exported_seconds < 0.8:
            errors.append(f"{fname} nota {midi}: export de {round(exported_seconds, 2)}s -> probando alternativa")
            continue
        if abs(applied_correction) > 0.0:
            corrected.append((midi, round(applied_correction, 2)))
        chosen[midi] = os.path.basename(dst)
        total += 1
        exported = True
        break
    if not exported:
        errors.append(f"nota {midi}: ningun candidato valido")

# limpiar huerfanos: exports de candidatos que luego fallaron la verificacion
for stray in os.listdir(OUT):
    if stray.endswith(".wav") and stray not in chosen.values():
        os.remove(os.path.join(OUT, stray))

missing = [m for m in range(24, 68) if m not in chosen]
print(f"\n=== {total} notas exportadas a {OUT} ===")
if corrected:
    print(f"afinacion corregida en {len(corrected)} notas: " +
          ", ".join(f"{m}({d:+.2f}st)" for m, d in corrected))
if missing:
    print(f"FALTAN midis: {missing}")
# El audit exige cobertura real 28-52; huecos fuera de ahi los cubre el fallback
# de zona mas cercana con stretch pequeno.
core_missing = [m for m in missing if 28 <= m <= 52]
if errors:
    print("AVISOS:")
    for e in errors:
        print("  -", e)
if core_missing:
    print(f"FALLO: faltan notas del nucleo 28-52: {core_missing}")
    sys.exit(1)
