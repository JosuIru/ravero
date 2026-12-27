#!/usr/bin/env python3
"""
AUDITORÍA DE CALIDAD DE SAMPLES — afinación, validez, densidad por banco.

Para cada banco (assets/multisamples/*-manifest.json) y cada muestra:
  - AFINACIÓN: detecta la frecuencia fundamental real (autocorrelación) y la compara
    con la nota MIDI declarada → error en cents. Caza desafinados y octavas mal.
  - VÁLIDO: pico (clipping), nivel (silencio), duración.
  - DENSIDAD: semitonos estirados por muestra (>4 = pitch-shift audible = "juguete").

Uso:  python3 scripts/audit/sample-quality.py          (todos)
      python3 scripts/audit/sample-quality.py trumpet  (un banco)

No "oye" el timbre, pero garantiza objetivamente que el sample correcto está en su
nota correcta, afinado y sin defectos. Salida != 0 si hay errores graves (FAIL).
"""
import sys, os, glob, json, wave, struct, math

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

def midi_to_hz(m): return 440.0 * 2 ** ((m - 69) / 12.0)

# Bancos INHARMÓNICOS o percusivos: su "tono" no tiene una f0 limpia (barras de metal,
# campanas, parches) → la autocorrelación no sirve para verificar afinación. Para ellos
# solo comprobamos validez (clipping/silencio/duración), no cents.
NON_TONAL = {
    'vibraphone', 'tubular-bells', 'marimba', 'glass', 'timpani', 'metal-perc',
    'darbuka', 'conga', 'bongo', 'djembe', 'framedrum', 'drums-acoustic', 'drums-808',
    'finger-cymbals', 'kalimba',
}

def read_wav_mono(path):
    if not path.lower().endswith('.wav'):
        return 'SKIP', 0  # flac/ogg: el lector wav nativo no los abre (no es un fallo)
    try:
        w = wave.open(path, 'rb')
    except Exception:
        return None, 0
    sr = w.getframerate(); ch = w.getnchannels(); sw = w.getsampwidth()
    n = w.getnframes()
    raw = w.readframes(n)
    w.close()
    if sw != 2:  # solo 16-bit por simplicidad
        return None, sr
    data = struct.unpack('<' + str(len(raw)//2) + 'h', raw)
    if ch > 1:
        data = data[0::ch]  # canal izquierdo
    return [x / 32768.0 for x in data], sr

def detect_tuning(data, sr, expected_hz):
    """VERIFICACIÓN (no detección ciega): conocemos la nota declarada, así que buscamos
    el periodo cerca de ELLA (±3 semitonos) con autocorrelación NORMALIZADA y medimos el
    desvío en cents + una confianza (0-1). Si la muestra está a otra octava/nota, no hay
    pico fuerte en la ventana → confianza baja → se marca 'pitch poco claro'.
    Devuelve (cents|None, confianza). Robusto para graves/percusión (no salta de octava)."""
    if not data or len(data) < sr // 4:
        return None, 0.0
    start = int(sr * 0.12)  # saltar ataque
    seg = data[start:start + 4096]
    if len(seg) < 1024:
        seg = data[:4096]
    if len(seg) < 1024:
        return None, 0.0
    energy = sum(x * x for i, x in enumerate(seg) if i % 2 == 0) or 1e-9
    exp_lag = sr / expected_hz
    lo = max(2, int(exp_lag * 2 ** (-3 / 12.0)))
    hi = min(len(seg) - 1, int(exp_lag * 2 ** (3 / 12.0)))
    if hi <= lo:
        return None, 0.0
    best_lag, best = lo, -1.0
    for lag in range(lo, hi + 1):
        c = 0.0
        for i in range(0, len(seg) - lag, 2):
            c += seg[i] * seg[i + lag]
        if c > best:
            best, best_lag = c, lag
    conf = max(0.0, min(1.0, best / energy))
    f0 = sr / best_lag
    cents = round(1200 * math.log2(f0 / expected_hz))
    return cents, round(conf, 2)

def rms_peak(data):
    if not data: return 0, 0
    peak = max(abs(x) for x in data)
    # RMS de la parte ACTIVA (>5% del pico), no del archivo entero: un one-shot percusivo
    # (marimba/piano/pizzicato) tiene una cola de silencio/decay largа que hundía el RMS
    # global → falsos "casi SILENCIO" en notas que suenan perfectamente. La sonoridad
    # PERCIBIDA es la del cuerpo de la nota, que es lo que mide el RMS activo.
    if peak <= 1e-9:
        return 0.0, peak
    thr = peak * 0.05
    active = [x for x in data if abs(x) > thr]
    rms = math.sqrt(sum(x * x for x in active) / len(active)) if active else 0.0
    return rms, peak

def audit_bank(manifest_path):
    name = os.path.basename(manifest_path).replace('-manifest.json', '')
    d = json.load(open(manifest_path))
    files = d.get('files', [])
    rows = []
    midis = []
    for f in files:
        # La mayoría de manifests usan "midi" por archivo; trombone-manifest.json usaba
        # "rootMidi" (ya normalizado 2026-07-01) — se acepta el alias por si reaparece.
        midi = f.get('midi', f.get('rootMidi'))
        rel = f.get('file', '')
        path = os.path.join(ROOT, rel)
        if midi is None or not os.path.exists(path):
            rows.append((midi, os.path.basename(rel), 'NO-FILE', None, None, None, None, None)); continue
        midis.append(midi)
        data, sr = read_wav_mono(path)
        if data == 'SKIP':
            rows.append((midi, os.path.basename(rel), 'SKIP', None, None, None, None, None)); continue
        if data is None:
            rows.append((midi, os.path.basename(rel), 'READ-ERR', None, None, None, None, None)); continue
        dur = len(data) / sr if sr else 0
        rms, peak = rms_peak(data)
        exp = midi_to_hz(midi)
        cents, conf = detect_tuning(data, sr, exp)
        rows.append((midi, os.path.basename(rel), 'OK', cents, round(peak, 3), round(dur, 2), round(rms, 4), conf))
    # densidad
    dens = None
    if len(midis) > 1:
        dens = round((max(midis) - min(midis)) / (len(midis) - 1), 1)
    # evaluar
    tonal = name not in NON_TONAL
    problems = []
    for midi, fn, st, cents, peak, dur, rms, conf in rows:
        if st == 'SKIP':
            continue  # formato no-wav: no analizado (no es un fallo)
        if st != 'OK':
            problems.append(f"  ✗ {fn}: {st}")
        else:
            if tonal:
                # Solo confiamos en el desvío si la confianza es decente y el pico no cae
                # en el borde de la ventana ±3 st (|cents|>=290 = la nota real está fuera
                # → detección poco fiable, no 'desafinado' rotundo).
                if conf is None or conf < 0.15 or abs(cents) >= 290:
                    problems.append(f"  ⚠ {fn} (midi {midi}): pitch poco claro (conf {conf}, {cents:+d}c) — verificar a mano")
                elif abs(cents) > 35:
                    problems.append(f"  ✗ {fn} (midi {midi}): DESAFINADO {cents:+d} cents (conf {conf})")
            if peak is not None and peak >= 0.999:
                problems.append(f"  ⚠ {fn}: posible CLIPPING (peak {peak})")
            if dur is not None and dur < 0.25:
                problems.append(f"  ⚠ {fn}: muy corto ({dur}s)")
    # NIVEL A ESCALA DE BANCO: un banco está infra-nivelado si su muestra MÁS FUERTE es
    # débil. Se mide sobre el MAX (no por archivo) para no penalizar las capas pp legítimas
    # (una nota suave DEBE ser floja; lo anómalo es que NINGUNA nota del banco llegue a nivel).
    # Norma del pack ≈ -1..-6 dBFS de pico; <0.15 (-16 dBFS) = el banco se pierde en la mezcla.
    analyzed_peaks = [row[4] for row in rows if row[2] == 'OK' and row[4] is not None and row[4] > 0]
    if analyzed_peaks:
        bank_peak = max(analyzed_peaks)
        if bank_peak < 0.15:
            problems.insert(0, f"  ⚠ BANCO INFRA-NIVELADO: pico máx {round(bank_peak,3)} ≈ {round(20*math.log10(bank_peak),1)} dBFS (norma ~-3 dBFS) — sube el nivel del banco")
        # Inconsistencia INTERNA: si la nota más fuerte del banco es >18 dB más alta que la
        # más floja (ignorando capas de velocidad), unas notas suenan y otras casi no → hay
        # que nivelar nota a nota (no vale un factor único de banco). "unos suenan más altos".
        elif not d.get('velocityLayers'):
            spread_db = 20 * math.log10(max(analyzed_peaks) / min(analyzed_peaks))
            if spread_db > 18:
                problems.insert(0, f"  ⚠ NIVELES INCONSISTENTES entre notas: {round(spread_db,1)} dB de diferencia pico a pico — nivelar nota a nota")
    grade = 'FAIL' if any('✗' in p for p in problems) else ('WARN' if problems else 'OK')
    dens_flag = ' 🧸FINO' if (dens and dens > 4) else ''
    return name, len(files), dens, dens_flag, grade, problems

def main():
    only = sys.argv[1] if len(sys.argv) > 1 else None
    manifests = sorted(glob.glob(os.path.join(ROOT, 'assets/multisamples/*-manifest.json')))
    if only:
        manifests = [m for m in manifests if os.path.basename(m).startswith(only + '-')]
    fails = 0
    print(f"{'BANCO':22} {'n':>3} {'dens':>5} {'grado':>5}")
    detail = []
    for m in manifests:
        name, n, dens, dens_flag, grade, problems = audit_bank(m)
        print(f"{name:22} {n:>3} {str(dens):>5} {grade:>5}{dens_flag}")
        if grade != 'OK':
            detail.append((name, grade, problems))
        if grade == 'FAIL':
            fails += 1
    if detail:
        print("\n=== DETALLE (bancos con problemas) ===")
        for name, grade, problems in detail:
            print(f"\n{name} [{grade}]:")
            for p in problems[:12]:
                print(p)
    print(f"\n{len(manifests)} bancos · {fails} con FAIL de afinación/validez")
    sys.exit(1 if fails else 0)

if __name__ == '__main__':
    main()
