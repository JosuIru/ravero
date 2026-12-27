#!/usr/bin/env python3
"""
CROSS-VERIFICACIÓN + FIX de afinación de manifests.

Toma el reporte de sample-pitch.py (método: espaciado de armónicos) y, para cada
muestra marcada, obtiene una SEGUNDA opinión con autocorrelación en dominio
temporal (método independiente: falla por octava pero no por semitono). Solo se
corrige el `midi` del manifest cuando AMBOS métodos coinciden (±25 cents) en el
mismo semitono destino. Así un artefacto de análisis no puede "corregir" mal un
sample bueno.

Bancos EXCLUIDOS del fix (el modelo armónico no aplica — parciales inarmónicos,
drones dobles o notas demasiado cortas): idiófonos/campanas (marimba, vibraphone,
xylophone, kalimba, tubular-bells, glass, txalaparta, timpani, pandeireta),
gaita (drone+chanter), órgano (drawbars con subarmónicos), trumpet-stac (notas
cortas). Esos requieren oído humano; se listan como PENDIENTE.

Uso:
  python3 scripts/audit/sample-pitch-fix.py                # dry-run (no escribe)
  python3 scripts/audit/sample-pitch-fix.py --apply        # escribe manifests
"""
import argparse
import json
import subprocess
from pathlib import Path

import numpy as np

REPO = Path(__file__).resolve().parents[2]
REPORT_PATH = REPO / "reportes" / "sample-pitch.json"

# El modelo de pitch armónico NO aplica a estos bancos → nunca auto-corregir.
BANKS_REQUIRING_HUMAN_EAR = {
    "marimba", "vibraphone", "xylophone", "kalimba", "tubular-bells", "glass",
    "txalaparta", "timpani", "pandeireta", "bagpipe", "organ", "trumpet-stac",
    "fm-piano",  # síntesis FM: parciales no armónicos según ratio
}

ANALYSIS_SAMPLE_RATE = 22050
AGREEMENT_TOLERANCE_CENTS = 25.0

# Solo deltas PLAUSIBLES como error de etiquetado: ±12 (convención de octava del
# generador de manifests) y ±1/±2 (off-by-one/two del script de split). Deltas
# raros (−47, +9, +10…) casi siempre son un sample roto o un artefacto → oído.
PLAUSIBLE_LABEL_ERROR_DELTAS = {-12, -2, -1, 1, 2, 12}
# Y además el mismo delta debe repetirse en ≥2 muestras del banco (un patrón,
# no una casualidad de análisis).
MIN_SAMPLES_PER_DELTA_GROUP = 2


def decode_audio_mono(file_path: Path) -> np.ndarray | None:
    command = [
        "ffmpeg", "-v", "error", "-i", str(file_path),
        "-ac", "1", "-ar", str(ANALYSIS_SAMPLE_RATE), "-f", "f32le", "-",
    ]
    try:
        raw = subprocess.run(command, capture_output=True, timeout=30).stdout
    except subprocess.TimeoutExpired:
        return None
    return np.frombuffer(raw, dtype=np.float32) if raw else None


def autocorr_f0_near(samples: np.ndarray | None, candidate_hz: float) -> float | None:
    """Autocorrelación acotada a ±2 semitonos del candidato (evita el fallo de octava
    buscando SOLO alrededor de la hipótesis del método espectral)."""
    if samples is None or samples.size < ANALYSIS_SAMPLE_RATE // 4:
        return None
    attack_skip = min(int(0.12 * ANALYSIS_SAMPLE_RATE), samples.size // 4)
    segment = samples[attack_skip:attack_skip + ANALYSIS_SAMPLE_RATE].astype(np.float64)
    if segment.size < ANALYSIS_SAMPLE_RATE // 8 or np.max(np.abs(segment)) < 1e-4:
        return None
    segment -= segment.mean()

    lag_low = int(ANALYSIS_SAMPLE_RATE / (candidate_hz * (2 ** (2 / 12.0))))
    lag_high = int(np.ceil(ANALYSIS_SAMPLE_RATE / (candidate_hz / (2 ** (2 / 12.0)))))
    lag_high = min(lag_high, segment.size - 2)
    if lag_low < 2 or lag_high <= lag_low:
        return None

    # Autocorrelación normalizada solo en la ventana de lags de interés.
    full_energy = float(np.dot(segment, segment))
    if full_energy <= 0:
        return None
    best_lag, best_score = None, -1.0
    for lag in range(lag_low, lag_high + 1):
        overlap_a = segment[:-lag]
        overlap_b = segment[lag:]
        score = float(np.dot(overlap_a, overlap_b)) / full_energy
        if score > best_score:
            best_score, best_lag = score, lag
    if best_lag is None or best_score < 0.2:  # correlación floja = no fiable
        return None
    # Interpolación parabólica del pico de autocorrelación.
    def corr_at(lag: int) -> float:
        return float(np.dot(segment[:-lag], segment[lag:])) / full_energy
    if 2 < best_lag < lag_high:
        left, center, right = corr_at(best_lag - 1), best_score, corr_at(best_lag + 1)
        denom = left - 2 * center + right
        offset = 0.5 * (left - right) / denom if abs(denom) > 1e-12 else 0.0
    else:
        offset = 0.0
    return ANALYSIS_SAMPLE_RATE / (best_lag + offset)


def midi_to_hz(midi_note: float) -> float:
    return 440.0 * (2.0 ** ((midi_note - 69) / 12.0))


def cents_between(a_hz: float, b_hz: float) -> float:
    return 1200.0 * np.log2(a_hz / b_hz)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true", help="escribe los manifests")
    args = parser.parse_args()

    # GUARD DE FRESCURA (2026-07-02): el reporte en disco puede ser ANTERIOR a un
    # --apply previo (pasó de verdad: sample-pitch.py sin --json no escribe el JSON,
    # y este script re-propuso las 148 correcciones YA aplicadas). `midi` se escribe
    # absoluto (re-aplicar sería inocuo), pero midiHigh/midiMax se desplazan en
    # RELATIVO (+= shift) → una segunda pasada corrompería las zonas de mapeo.
    # Si cualquier manifest es más nuevo que el reporte, abortar y pedir regenerar.
    report_mtime = REPORT_PATH.stat().st_mtime
    stale_manifests = sorted(
        p.name for p in (REPO / "assets" / "multisamples").glob("*-manifest.json")
        if p.stat().st_mtime > report_mtime)
    if stale_manifests:
        preview = ", ".join(stale_manifests[:6])
        print(f"ERROR: reportes/sample-pitch.json es MÁS VIEJO que {len(stale_manifests)} "
              f"manifest(s) ({preview}…) → el reporte está obsoleto y este script "
              "re-propondría correcciones ya aplicadas (midiHigh/midiMax se dañarían).")
        print("Regenera primero: python3 scripts/audit/sample-pitch.py --json reportes/sample-pitch.json")
        return 1

    reports = json.loads(REPORT_PATH.read_text())
    corrections_by_manifest: dict[str, list[dict]] = {}
    skipped_human_ear, rejected_disagreement = [], []

    for report in reports:
        bank = report["bank"]
        flagged = [r for r in report["results"]
                   if r.get("status") not in (None, "OK", "MISSING", "UNMEASURABLE")]
        if not flagged:
            continue
        if bank in BANKS_REQUIRING_HUMAN_EAR:
            skipped_human_ear.append(f"{bank} ({len(flagged)})")
            continue
        for entry in flagged:
            declared_midi = entry["midi"]
            measured_hz = entry["measuredHz"]
            # Semitono destino según el método espectral.
            target_midi = declared_midi + round(entry["cents"] / 100.0)
            if target_midi == declared_midi:
                continue  # desafine fino <50c: no es error de etiqueta, no tocar
            audio_path = REPO / entry["file"]
            autocorr_hz = autocorr_f0_near(decode_audio_mono(audio_path), measured_hz)
            if autocorr_hz is None:
                rejected_disagreement.append(f"{bank}/{Path(entry['file']).name}: autocorr no fiable")
                continue
            deviation_vs_target = cents_between(autocorr_hz, midi_to_hz(target_midi))
            if abs(deviation_vs_target) > AGREEMENT_TOLERANCE_CENTS:
                rejected_disagreement.append(
                    f"{bank}/{Path(entry['file']).name}: espectral→{target_midi} "
                    f"pero autocorr Δ{deviation_vs_target:+.0f}c")
                continue
            corrections_by_manifest.setdefault(report["manifest"], []).append({
                "file": entry["file"], "from": declared_midi, "to": target_midi,
                "bank": bank,
            })

    # Filtro de plausibilidad: delta en la lista blanca Y patrón repetido en el banco.
    for manifest_rel in list(corrections_by_manifest):
        corrections = corrections_by_manifest[manifest_rel]
        delta_counts: dict[int, int] = {}
        for c in corrections:
            delta_counts[c["to"] - c["from"]] = delta_counts.get(c["to"] - c["from"], 0) + 1
        kept = []
        for c in corrections:
            delta = c["to"] - c["from"]
            if delta not in PLAUSIBLE_LABEL_ERROR_DELTAS:
                rejected_disagreement.append(
                    f"{c['bank']}/{Path(c['file']).name}: delta {delta:+d} implausible como etiqueta → oído")
            elif delta_counts[delta] < MIN_SAMPLES_PER_DELTA_GROUP:
                rejected_disagreement.append(
                    f"{c['bank']}/{Path(c['file']).name}: delta {delta:+d} singleton en el banco → oído")
            else:
                kept.append(c)
        if kept:
            corrections_by_manifest[manifest_rel] = kept
        else:
            del corrections_by_manifest[manifest_rel]

    total = sum(len(v) for v in corrections_by_manifest.values())
    print(f"CONFIRMADAS por doble método: {total} correcciones "
          f"en {len(corrections_by_manifest)} manifests\n")
    for manifest_rel, corrections in sorted(corrections_by_manifest.items()):
        bank = corrections[0]["bank"]
        deltas = sorted({c["to"] - c["from"] for c in corrections})
        print(f"  {bank:<20} {len(corrections):>3} muestras, delta(s) {deltas}")

    if rejected_disagreement:
        print(f"\nRECHAZADAS (métodos no coinciden): {len(rejected_disagreement)}")
        for line in rejected_disagreement[:15]:
            print(f"  · {line}")
    if skipped_human_ear:
        print(f"\nPENDIENTE OÍDO HUMANO (modelo armónico no aplica): {', '.join(skipped_human_ear)}")

    if not args.apply:
        print("\n(dry-run: nada escrito; usa --apply para corregir los manifests)")
        return 0

    for manifest_rel, corrections in corrections_by_manifest.items():
        manifest_path = REPO / manifest_rel
        manifest = json.loads(manifest_path.read_text())
        fix_by_file = {c["file"]: c for c in corrections}
        applied = 0
        for file_entry in manifest.get("files", []):
            correction = fix_by_file.get(file_entry.get("file"))
            if not correction:
                continue
            shift = correction["to"] - correction["from"]
            file_entry["midi"] = correction["to"]
            # midiHigh delimita la zona; desplazar igual para mantener su anchura.
            if isinstance(file_entry.get("midiHigh"), int):
                file_entry["midiHigh"] += shift
            if isinstance(file_entry.get("midiMax"), int):
                file_entry["midiMax"] += shift
            applied += 1
        manifest_path.write_text(json.dumps(manifest, indent=1) + "\n")
        print(f"escrito {manifest_rel}: {applied} entradas corregidas")
    return 0


if __name__ == "__main__":
    main()
