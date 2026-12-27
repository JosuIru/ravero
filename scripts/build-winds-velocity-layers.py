#!/usr/bin/env python3
"""
CAPAS DE VELOCIDAD PARA VIENTOS desde U Iowa MIS (dominio público) — pipeline
genérico que replica el de la trompeta (build-trumpet-velocity-layers.py) para
TROMBÓN TENOR, CLARINETE Bb y FLAUTA TRAVESERA:

  1. lee la página MIS del instrumento y descarga sus AIFF agrupados (idempotente;
     raw/ está gitignored — el script es reproducible sin commitear cientos de MB);
  2. trocea cada AIFF por detección de silencio y VERIFICA que el número de
     segmentos coincide con las notas cromáticas que anuncia el nombre del rango
     (si no coincide, ese archivo se SALTA y se avisa — nunca desafinar);
  3. exporta nota a nota como WAV mono 44.1k con el ataque preservado;
  4. con --manifest: convierte a FLAC en ready-lite/<banco>-uiowa/ y escribe el
     manifest con TRES capas de velocidad (pp 1-42 / mf 43-85 / ff 86-127).

Uso:
  python3 scripts/build-winds-velocity-layers.py [trombone|clarinet|flute]...
  python3 scripts/build-winds-velocity-layers.py --manifest trombone clarinet flute

El saxo queda FUERA a propósito: MIS solo tiene alto/soprano y el banco vivo es
TENOR (44-88) — reemplazarlo encogería registro y cambiaría la identidad tímbrica.
"""
import json, os, re, subprocess, sys, urllib.parse, urllib.request

ROOT = os.path.join(os.path.dirname(__file__), "..")
BASE = "https://theremin.music.uiowa.edu/"

INSTRUMENTS = {
    "trombone": {
        "page": "MIStenortrombone.html",
        "accept": lambda f: f.endswith((".aiff", ".aif")) and "ambient" not in f.lower(),
        "prefix": "trombone",
        "bank_dir": "trombone-uiowa",
        "manifest": "trombone-manifest.json",
        "manifest_name": "Trombón Tenor (U Iowa MIS — 3 capas pp/mf/ff)",
        "root_midi": 55,
    },
    "clarinet": {
        "page": "MISBbclarinet.html",
        "accept": lambda f: f.endswith((".aiff", ".aif")) and "ambient" not in f.lower(),
        "prefix": "clarinet",
        "bank_dir": "clarinet-uiowa",
        "manifest": "clarinet-manifest.json",
        "manifest_name": "Clarinete Bb (U Iowa MIS — 3 capas pp/mf/ff)",
        "root_midi": 67,
    },
    "flute": {
        "page": "MISflute.html",
        # vib: la flauta sin vibrato suena muerta de lead; MIS.vib es el clásico
        "accept": lambda f: f.endswith((".aiff", ".aif")) and ".vib." in f and "ambient" not in f.lower(),
        "prefix": "transverse-flute",
        "bank_dir": "transverse-flute-uiowa",
        "manifest": "transverse-flute-manifest.json",
        "manifest_name": "Flauta travesera (U Iowa MIS vib — 3 capas pp/mf/ff)",
        "root_midi": 72,
    },
}

VEL = {"pp": (1, 42), "mf": (43, 85), "ff": (86, 127)}
SEMITONE = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def note_to_midi(tok):
    m = re.fullmatch(r"([A-G])(b|#)?(\d)", tok)
    if not m:
        return None
    semi = SEMITONE[m.group(1)] + (1 if m.group(2) == "#" else -1 if m.group(2) == "b" else 0)
    return 12 * (int(m.group(3)) + 1) + semi


def parse_range(token):
    """'E2B2'→(40,8) · 'C5'→(72,1) · 'Db3B3'→(49,11) · 'C7Db7'→(96,2)."""
    m = re.fullmatch(r"([A-G](?:b|#)?\d)([A-G](?:b|#)?\d)?", token)
    if not m:
        return None
    lo = note_to_midi(m.group(1))
    hi = note_to_midi(m.group(2)) if m.group(2) else lo
    if lo is None or hi is None or hi < lo:
        return None
    return lo, hi - lo + 1


def page_links(page, accept):
    html = urllib.request.urlopen(BASE + page, timeout=60).read().decode("utf8", "replace")
    hrefs = re.findall(r'href="([^"]*\.aiff?)"', html)
    return [h for h in hrefs if accept(os.path.basename(h))]


def parse_fname(fname):
    """Extrae (dinamica, rango) del nombre MIS: TenorTrombone.pp. E2B2.aiff, Flute.vib.ff.Db7.aiff…"""
    parts = [p.strip() for p in fname.split(".")]
    dyn = next((p for p in parts if p in ("pp", "mf", "ff")), None)
    rng = None
    for p in parts:
        if parse_range(p):
            rng = p
    return dyn, rng


def detect_segments(path, noise_db=-45, min_sil=1.5):
    cmd = ["ffmpeg", "-hide_banner", "-i", path,
           "-af", f"silencedetect=noise={noise_db}dB:d={min_sil}", "-f", "null", "-"]
    out = subprocess.run(cmd, capture_output=True, text=True).stderr
    dur = None
    m = re.search(r"Duration: (\d+):(\d+):([\d.]+)", out)
    if m:
        dur = int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3))
    sil_starts = [float(x) for x in re.findall(r"silence_start: ([-\d.]+)", out)]
    sil_ends = [float(x) for x in re.findall(r"silence_end: ([-\d.]+)", out)]
    onsets = [0.0] if (not sil_starts or sil_starts[0] > 0.5) else []
    onsets += sil_ends
    segments = []
    for onset in onsets:
        offset = next((s for s in sil_starts if s > onset + 0.05), dur)
        if offset and (offset - onset) > 1.0:
            segments.append((onset, offset))
    return segments


def export_note(src, start, end, midi, dyn, prefix, outdir):
    name = f"{prefix}_{midi}_{dyn}.wav"
    dst = os.path.join(outdir, name)
    dur = (end - start) + 0.10
    af = ("silenceremove=start_periods=1:start_silence=0.02:start_threshold=-50dB,"
          "areverse,silenceremove=start_periods=1:start_silence=0.05:start_threshold=-55dB,areverse,"
          "lowpass=f=16000,"
          "loudnorm=I=-18:TP=-1.5:LRA=11")
    cmd = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
           "-ss", str(max(0, start - 0.03)), "-t", str(dur), "-i", src,
           "-ac", "1", "-ar", "44100", "-af", af, dst]
    subprocess.run(cmd, check=True)
    return name


def build_instrument(key):
    cfg = INSTRUMENTS[key]
    raw = os.path.join(ROOT, "assets/multisamples/raw", cfg["bank_dir"])
    split = os.path.join(ROOT, "assets/multisamples/raw", cfg["bank_dir"] + "-split")
    os.makedirs(raw, exist_ok=True)
    os.makedirs(split, exist_ok=True)

    links = page_links(cfg["page"], cfg["accept"])
    print(f"[{key}] {len(links)} AIFF en la página MIS")
    saltados = []
    for href in links:
        fname = os.path.basename(href)
        dyn, rng = parse_fname(fname)
        if not dyn or not rng:
            print(f"  · {fname}: sin dinámica/rango reconocible — saltado")
            continue
        parsed = parse_range(rng)
        if not parsed:
            continue
        midi0, count = parsed
        local = os.path.join(raw, fname.replace(" ", "_"))
        if not (os.path.exists(local) and os.path.getsize(local) > 100000):
            url = BASE + urllib.parse.quote(href)
            print(f"  descargando {fname} …")
            subprocess.run(["curl", "-s", "--max-time", "600", "-o", local, url], check=True)
        # ¿ya troceado? (idempotencia: existe la última nota del rango)
        last = os.path.join(split, f"{cfg['prefix']}_{midi0 + count - 1}_{dyn}.wav")
        if os.path.exists(last):
            continue
        # Escalera de umbrales: la flauta vib tiene suelo de ruido alto entre notas
        # (respiración + vibrato continuo) y necesita detección menos sensible. La
        # VERIFICACIÓN de conteo hace segura la escalada: gana el primer umbral cuyo
        # número de segmentos coincide exactamente con las notas del rango.
        segs = []
        # …y peldaños FINOS para los pp (notas tan suaves que el sustain cae bajo
        # el umbral estándar y se parte/pierde: bajar el suelo y acortar el silencio).
        for noise_db, min_sil in [(-45, 1.5), (-38, 1.0), (-30, 0.8), (-25, 0.6), (-21, 0.4),
                                  (-50, 1.2), (-54, 0.9), (-58, 0.7), (-62, 0.5)]:
            segs = detect_segments(local, noise_db=noise_db, min_sil=min_sil)
            if len(segs) == count:
                break
        if len(segs) != count:
            saltados.append((fname, len(segs), count))
            print(f"  ✗ {fname}: {len(segs)} segmentos ≠ {count} notas — SALTADO (no desafinar)")
            continue
        for i, (s, e) in enumerate(segs):
            export_note(local, s, e, midi0 + i, dyn, cfg["prefix"], split)
        print(f"  ✓ {fname}: {count} notas → {cfg['prefix']}_{midi0}..{midi0+count-1}_{dyn}")
    return saltados


def build_manifest(key):
    cfg = INSTRUMENTS[key]
    split = os.path.join(ROOT, "assets/multisamples/raw", cfg["bank_dir"] + "-split")
    outdir = os.path.join(ROOT, "assets/multisamples/ready-lite", cfg["bank_dir"])
    os.makedirs(outdir, exist_ok=True)
    entries = []
    for fn in sorted(os.listdir(split)):
        m = re.match(rf"{cfg['prefix']}_(\d+)_(pp|mf|ff)\.wav$", fn)
        if m:
            entries.append((int(m.group(1)), m.group(2), fn))
    if not entries:
        print(f"[{key}] sin splits — nada que empaquetar")
        return
    # Mapeo de velocidad según las capas DISPONIBLES: si faltó pp (flauta vib: la
    # respiración continua impide trocear los pp con fiabilidad), mf baja a cubrir
    # 1-85 — dos capas reales siguen siendo un salto enorme sobre una.
    dyns = sorted(set(d for _, d, _ in entries), key=["pp", "mf", "ff"].index)
    if dyns == ["pp", "mf", "ff"]:
        vel_map = VEL
    elif dyns == ["mf", "ff"]:
        vel_map = {"mf": (1, 85), "ff": (86, 127)}
    elif dyns == ["pp", "ff"]:
        vel_map = {"pp": (1, 64), "ff": (65, 127)}
    else:
        vel_map = {d: (1, 127) for d in dyns}
    files = []
    for midi, dyn, fn in entries:
        out = fn.replace(".wav", ".flac")
        subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
                        "-i", os.path.join(split, fn), "-c:a", "flac",
                        "-compression_level", "8", os.path.join(outdir, out)], check=True)
        vl, vh = vel_map[dyn]
        files.append({"file": f"assets/multisamples/ready-lite/{cfg['bank_dir']}/{out}",
                      "midi": midi, "midiHigh": midi, "velLow": vl, "velHigh": vh})
    files.sort(key=lambda f: (f["velLow"], f["midi"]))
    manifest = {"name": cfg["manifest_name"], "rootMidi": cfg["root_midi"],
                "velocityLayers": True, "license": "U Iowa MIS (dominio público)",
                "files": files}
    dest = os.path.join(ROOT, "assets/multisamples", cfg["manifest"])
    with open(dest, "w") as f:
        json.dump(manifest, f, indent=2)
    midis = sorted(set(x["midi"] for x in files))
    print(f"[{key}] {len(files)} zonas ({len(midis)} notas, MIDI {midis[0]}-{midis[-1]}) → {cfg['manifest']}")


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    keys = args or list(INSTRUMENTS)
    if "--manifest" in sys.argv:
        for k in keys:
            build_manifest(k)
    else:
        todos_saltados = {}
        for k in keys:
            todos_saltados[k] = build_instrument(k)
        print("\nRESUMEN:")
        for k, s in todos_saltados.items():
            print(f"  {k}: {len(s)} archivo(s) saltado(s)" + (f" → {s}" if s else ""))
