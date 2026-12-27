#!/usr/bin/env python3
"""
AUDITORÍA DE AFINACIÓN DE BANCOS — pitch real medido vs `midi` del manifest.

Por qué existe: el banco de órgano tenía los roots ~una octava mal en el manifest
(el WAV sonaba una octava por debajo del nombre, registro 16') y sonaba "muy mal";
quedó pendiente comprobar si otros bancos ready-lite tienen el mismo problema.
Un sample cuyo pitch real no coincide con el `midi` declarado desafina TODO lo que
suene contra los synths (el playback calcula playbackRate desde ese campo) →
"instrumentos disonantes / mal afinados".

Método de medida: ESPACIADO DE ARMÓNICOS. HPS y autocorrelación fallan por octava
con timbres ricos (órgano con drawbars, cuerdas con formantes); la distancia entre
parciales consecutivos es robusta: f0 = mediana de las diferencias entre picos
espectrales, refinada ajustando cada pico a su múltiplo entero.

VEREDICTO DEL TRIAJE 2026-08-06: las salidas de esta sonda son HIPÓTESIS, no
sentencias. De 428 acusaciones, 192 se retiraron solas con el contraste directo
(f0 fantasma sin pico real) y las 5 "más limpias" restantes (octavas exactas
aisladas: strings-ensemble, bass-slap, french-horn-swell, celesta, banjo) se
verificaron una a una: TODAS falsas — la energía estaba en la frecuencia
declarada. Las ~236 supervivientes se concentran en timbres que el estimador
no mide bien (pizz/trem/trill/spic, tuba, piano, flauta). Antes de tocar un
manifest por esta sonda: contraste espectral directo del archivo concreto.

Uso:
  python3 scripts/audit/sample-pitch.py                 # todos los bancos melódicos
  python3 scripts/audit/sample-pitch.py --bank cello    # un banco
  python3 scripts/audit/sample-pitch.py --tolerance 35  # umbral en cents (default 35)
  python3 scripts/audit/sample-pitch.py --json reportes/sample-pitch.json
"""
import argparse
import json
import math
import subprocess
import sys
from pathlib import Path

import numpy as np

REPO = Path(__file__).resolve().parents[2]
MANIFESTS_DIR = REPO / "assets" / "multisamples"

# Bancos SIN pitch definido (percusión/ruido): medir su "afinación" no tiene sentido
# y el estimador devolvería basura. Se excluyen por nombre de archivo de manifest.
UNPITCHED_BANK_KEYWORDS = (
    "drum", "perc", "darbuka", "djembe", "conga", "bongo", "cymbal", "riq",
    "frame-drum", "tambourine", "shaker", "clap", "sfx", "scrape", "noise",
    "tabla",  # afinada a una nota pero glissandos/bols la hacen no medible con FFT simple
)

ANALYSIS_SAMPLE_RATE = 22050
MIN_FUNDAMENTAL_HZ = 40.0
MAX_FUNDAMENTAL_HZ = 2500.0


def decode_audio_mono(file_path: Path) -> np.ndarray | None:
    """Decodifica cualquier formato (wav/flac/mp3/ogg) a mono float32 vía ffmpeg."""
    command = [
        "ffmpeg", "-v", "error", "-i", str(file_path),
        "-ac", "1", "-ar", str(ANALYSIS_SAMPLE_RATE),
        "-f", "f32le", "-",
    ]
    try:
        raw = subprocess.run(command, capture_output=True, timeout=30).stdout
    except subprocess.TimeoutExpired:
        return None
    if not raw:
        return None
    return np.frombuffer(raw, dtype=np.float32)


def estimate_fundamental_hz(samples: np.ndarray | None) -> float | None:
    """f0 por espaciado de armónicos sobre el tramo sostenido del sample."""
    if samples is None or samples.size < ANALYSIS_SAMPLE_RATE // 4:
        return None

    # Saltar el ataque (transitorio inarmónico) y analizar el tramo sostenido.
    attack_skip = min(int(0.12 * ANALYSIS_SAMPLE_RATE), samples.size // 4)
    sustained = samples[attack_skip:]
    window_len = min(sustained.size, ANALYSIS_SAMPLE_RATE)  # ≤1 s
    if window_len < ANALYSIS_SAMPLE_RATE // 8:
        return None
    segment = sustained[:window_len].astype(np.float64)
    if np.max(np.abs(segment)) < 1e-4:  # silencio
        return None
    segment *= np.hanning(segment.size)

    # FFT con zero-padding para resolución fina de picos.
    fft_size = 1 << (int(np.ceil(np.log2(segment.size))) + 2)
    magnitude = np.abs(np.fft.rfft(segment, fft_size))
    freqs = np.fft.rfftfreq(fft_size, 1.0 / ANALYSIS_SAMPLE_RATE)

    band = (freqs >= MIN_FUNDAMENTAL_HZ) & (freqs <= 6000.0)
    band_magnitude = magnitude.copy()
    band_magnitude[~band] = 0.0
    peak_floor = band_magnitude.max() / 60.0
    if band_magnitude.max() <= 0:
        return None

    # Picos locales por encima del suelo, separados al menos ~20 Hz.
    min_separation_bins = max(1, int(20.0 / (freqs[1] - freqs[0])))
    candidate_indices = []
    last_peak_index = -min_separation_bins
    for i in range(1, band_magnitude.size - 1):
        if band_magnitude[i] < peak_floor:
            continue
        if band_magnitude[i] >= band_magnitude[i - 1] and band_magnitude[i] > band_magnitude[i + 1]:
            if i - last_peak_index >= min_separation_bins:
                candidate_indices.append(i)
                last_peak_index = i
            elif band_magnitude[i] > band_magnitude[last_peak_index]:
                candidate_indices[-1] = i
                last_peak_index = i
    if len(candidate_indices) < 2:
        # Tono casi puro (flauta pp): usa el pico más fuerte como f0 directo.
        strongest = int(np.argmax(band_magnitude))
        f0 = freqs[strongest]
        return f0 if MIN_FUNDAMENTAL_HZ <= f0 <= MAX_FUNDAMENTAL_HZ else None

    # Interpolación parabólica de cada pico (precisión sub-bin).
    peak_freqs = []
    for i in candidate_indices[:24]:
        left, center, right = magnitude[i - 1], magnitude[i], magnitude[i + 1]
        denom = left - 2 * center + right
        offset = 0.5 * (left - right) / denom if abs(denom) > 1e-12 else 0.0
        peak_freqs.append(freqs[i] + offset * (freqs[1] - freqs[0]))
    peak_freqs = np.array(sorted(peak_freqs))

    spacings = np.diff(peak_freqs)
    plausible = spacings[(spacings >= MIN_FUNDAMENTAL_HZ) & (spacings <= MAX_FUNDAMENTAL_HZ)]
    if plausible.size == 0:
        f0_guess = peak_freqs[0]
    else:
        f0_guess = float(np.median(plausible))

    # Refinado: cada pico "vota" f0 = frecuencia/múltiplo entero más cercano.
    votes = []
    for freq in peak_freqs:
        harmonic_number = max(1, round(freq / f0_guess))
        votes.append(freq / harmonic_number)
    f0 = float(np.median(votes))

    # El pico más grave real puede ser el fundamental aunque el espaciado diga
    # el doble (fundamental débil): si hay un pico a ~f0/2, preferirlo.
    lowest_peak = peak_freqs[0]
    if abs(lowest_peak - f0 / 2) / (f0 / 2) < 0.03:
        f0 = f0 / 2
    return f0 if MIN_FUNDAMENTAL_HZ <= f0 <= MAX_FUNDAMENTAL_HZ else None


def spectral_peak_db_rel_max(audio: "np.ndarray", target_hz: float) -> float:
    """Energía del pico en target_hz (±4%) relativa al máximo del espectro, en dB.

    Ventana estable: salta el ataque (20%) y usa hasta 64k muestras. Sirve para el
    CONTRASTE DIRECTO: ¿existe de verdad un pico donde el estimador dice que está f0?
    """
    n = len(audio)
    if n < 1024:
        return -120.0
    start = min(n // 5, max(0, n - 8192))
    segment = audio[start:start + min(65536, n - start)]
    spectrum = np.abs(np.fft.rfft(segment * np.hanning(len(segment))))
    freqs = np.fft.rfftfreq(len(segment), 1.0 / ANALYSIS_SAMPLE_RATE)
    mask = (freqs > target_hz * 0.96) & (freqs < target_hz * 1.04)
    if not mask.any():
        return -120.0
    peak = spectrum[mask].max()
    top = spectrum.max()
    if top <= 0 or peak <= 0:
        return -120.0
    return float(20.0 * np.log10(peak / top))


def midi_to_hz(midi_note: float) -> float:
    return 440.0 * (2.0 ** ((midi_note - 69) / 12.0))


def cents_between(measured_hz: float, expected_hz: float) -> float:
    return 1200.0 * math.log2(measured_hz / expected_hz)


def audit_manifest(manifest_path: Path, tolerance_cents: float) -> dict:
    manifest = json.loads(manifest_path.read_text())
    bank_name = manifest_path.stem.replace("-manifest", "")
    entries = manifest.get("files") or manifest.get("samples") or []
    results = []
    for entry in entries:
        declared_midi = entry.get("midi", entry.get("rootMidi"))
        file_rel = entry.get("file") or entry.get("path")
        if declared_midi is None or not file_rel:
            continue
        audio_path = (REPO / file_rel) if not str(file_rel).startswith("/") else Path(file_rel)
        if not audio_path.exists():
            results.append({"file": file_rel, "midi": declared_midi, "status": "MISSING"})
            continue
        # VERIFICADO A OÍDO (sesión de escucha dirigida): el detector no aplica a este
        # sample — p.ej. la afinación musette del acordeón (dos lengüetas batiendo a
        # propósito) mide una f0 intermedia "desafinada" que el oído humano aprueba.
        # `earOk: true` en el manifest = veredicto humano firme; no volver a marcar.
        if entry.get("earOk") is True:
            results.append({"file": file_rel, "midi": declared_midi, "status": "OK"})
            continue
        audio = decode_audio_mono(audio_path)
        fundamental = estimate_fundamental_hz(audio)
        if fundamental is None:
            results.append({"file": file_rel, "midi": declared_midi, "status": "UNMEASURABLE"})
            continue
        deviation = cents_between(fundamental, midi_to_hz(declared_midi))
        # Clasificación: error de OCTAVA (±1200±tol), de SEMITONO(s) (múltiplo de 100),
        # desafine fino (> tolerancia), u OK.
        status = "OK"
        nearest_octave = round(deviation / 1200.0)
        nearest_semitone = round(deviation / 100.0)
        if abs(deviation) <= tolerance_cents:
            status = "OK"
        elif nearest_octave != 0 and abs(deviation - nearest_octave * 1200) <= tolerance_cents:
            status = f"OCTAVE({nearest_octave:+d})"
        elif nearest_semitone != 0 and abs(deviation - nearest_semitone * 100) <= tolerance_cents:
            status = f"SEMITONE({nearest_semitone:+d})"
        else:
            status = "DETUNED"
        # CONTRASTE DIRECTO (2026-08-06, triaje de las 428 acusaciones): las 5 acusaciones
        # "más limpias" (octavas exactas aisladas) resultaron TODAS falsas — el estimador de
        # espaciado engancha sub-espaciados en timbres ricos (ensemble con quintas internas,
        # púas inarmónicas, fundamentales débiles) y devuelve una f0 FANTASMA donde no hay
        # ningún pico. Antes de acusar, mirar el espectro: si en la f0 "medida" no hay
        # energía (>45 dB bajo el máximo) y en la declarada (o sus armónicos 2x/3x) sí,
        # la acusación es un artefacto del estimador, no un sample desafinado.
        if status != "OK" and audio is not None:
            measured_db = spectral_peak_db_rel_max(audio, fundamental)
            declared_hz = midi_to_hz(declared_midi)
            declared_db = max(spectral_peak_db_rel_max(audio, declared_hz * mult) for mult in (1, 2, 3))
            if measured_db < -45.0 and declared_db > -40.0:
                status = "F0-FANTASMA"
        results.append({
            "file": file_rel,
            "midi": declared_midi,
            "measuredHz": round(fundamental, 2),
            "expectedHz": round(midi_to_hz(declared_midi), 2),
            "cents": round(deviation, 1),
            "status": status,
        })
    return {"bank": bank_name, "manifest": str(manifest_path.relative_to(REPO)), "results": results}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--bank", help="solo este banco (subcadena del nombre)")
    parser.add_argument("--tolerance", type=float, default=35.0,
                        help="umbral en cents para marcar problema (default 35)")
    parser.add_argument("--json", help="ruta para volcar el reporte JSON completo")
    args = parser.parse_args()

    manifest_paths = sorted(MANIFESTS_DIR.glob("*-manifest.json"))
    if args.bank:
        manifest_paths = [p for p in manifest_paths if args.bank.lower() in p.stem.lower()]
    melodic_paths = [
        p for p in manifest_paths
        if not any(keyword in p.stem.lower() for keyword in UNPITCHED_BANK_KEYWORDS)
    ]
    skipped = [p.stem.replace("-manifest", "") for p in manifest_paths if p not in melodic_paths]
    if skipped:
        print(f"(saltados {len(skipped)} bancos sin pitch: {', '.join(skipped)})\n")

    all_reports = []
    total_problems = 0
    for manifest_path in melodic_paths:
        report = audit_manifest(manifest_path, args.tolerance)
        all_reports.append(report)
        measured = [r for r in report["results"] if "cents" in r]
        problems = [r for r in measured if r["status"] not in ("OK", "F0-FANTASMA")]
        unmeasurable = [r for r in report["results"] if r["status"] in ("UNMEASURABLE", "MISSING")]
        ghosts = [r for r in measured if r["status"] == "F0-FANTASMA"]
        total_problems += len(problems)
        flag = "✗" if problems else "✓"
        print(f"{flag} {report['bank']:<24} {len(measured):>3} medidos, "
              f"{len(problems):>2} problema(s), {len(unmeasurable)} no medibles")
        if ghosts:
            print(f"    ({len(ghosts)} acusación(es) retiradas por f0 fantasma — artefacto del estimador)")
        for problem in problems:
            print(f"    {problem['status']:<14} midi={problem['midi']:<3} "
                  f"medido={problem['measuredHz']}Hz esperado={problem['expectedHz']}Hz "
                  f"Δ={problem['cents']:+.0f}c  {Path(problem['file']).name}")

    print(f"\nTOTAL: {total_problems} muestras con la afinación declarada MAL "
          f"(umbral ±{args.tolerance:.0f} cents) en {len(melodic_paths)} bancos.")
    if args.json:
        out_path = REPO / args.json
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(json.dumps(all_reports, indent=1))
        print(f"JSON: {out_path.relative_to(REPO)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
