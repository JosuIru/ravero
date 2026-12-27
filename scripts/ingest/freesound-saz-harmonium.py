#!/usr/bin/env python3
"""Ingesta de SAZ/BAĞLAMA (pack 40093, fcerim) y HARMONIUM (pack 29512, cabled_mess)
desde Freesound — ambos CC0 verificado por-sonido en la API.

- Descarga los previews-hq-mp3 (mismo criterio que la capa atmosphere; los originales
  requieren OAuth2 y el preview 128k es el formato de los bancos mp3 existentes).
- AFINACIÓN MEDIDA, NO CREÍDA (lección de los 148 midis malos):
  · bağlama: nombres crípticos (Baglama_Ah, _Cs3h, _D1N…) → midi por DOBLE MÉTODO
    (espaciado de armónicos + autocorrelación, acuerdo ±35c); sin acuerdo → se descarta.
  · harmonium: nombres cromáticos limpios (C2…C5) → midi del NOMBRE (lengüeta libre:
    el detector se confunde como con el acordeón, earOk-style), con medición de sanidad
    reportada al lado.
- Manifests con zonas contiguas (midiHigh = siguiente−1).

Uso:  FREESOUND_TOKEN=xxx python3 scripts/ingest/freesound-saz-harmonium.py
"""
import json
import os
import re
import sys
import urllib.request
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO / "scripts" / "audit"))
import importlib.util
spec = importlib.util.spec_from_file_location("spf", REPO / "scripts" / "audit" / "sample-pitch-fix.py")
spf = importlib.util.module_from_spec(spec)
spec.loader.exec_module(spf)
spec2 = importlib.util.spec_from_file_location("sp", REPO / "scripts" / "audit" / "sample-pitch.py")
sp = importlib.util.module_from_spec(spec2)
spec2.loader.exec_module(sp)

TOKEN = os.environ.get("FREESOUND_TOKEN")
if not TOKEN:
    print("ERROR: falta FREESOUND_TOKEN"); sys.exit(1)

NOTE_TO_PC = {"C": 0, "C#": 1, "D": 2, "D#": 3, "E": 4, "F": 5, "F#": 6, "G": 7, "G#": 8, "A": 9, "A#": 10, "B": 11}

def api(url):
    with urllib.request.urlopen(f"{url}{'&' if '?' in url else '?'}token={TOKEN}") as r:
        return json.load(r)

def fetch_pack_sounds(pack_id):
    sounds, url = [], f"https://freesound.org/apiv2/packs/{pack_id}/sounds/?fields=id,name,license,previews&page_size=50"
    while url:
        page = api(url)
        sounds += page["results"]
        url = page.get("next")
    for s in sounds:
        assert "zero" in s["license"], f"NO CC0: {s['name']} {s['license']}"
    return sounds

def download(url, dest):
    if dest.exists():
        return
    urllib.request.urlretrieve(url, dest)

def measure_double(path):
    """(midi, detalle) por doble método, o (None, motivo)."""
    audio = spf.decode_audio_mono(path)
    hz_spec = sp.estimate_fundamental_hz(audio)
    if not hz_spec:
        return None, "no medible (espectral)"
    midi_target = round(69 + 12 * (float(__import__('math').log2(hz_spec / 440.0))))
    hz_auto = spf.autocorr_f0_near(audio, hz_spec)
    if hz_auto is None:
        return None, "autocorr no fiable"
    cents = spf.cents_between(hz_auto, spf.midi_to_hz(midi_target))
    if abs(cents) > 35:
        return None, f"métodos discrepan ({cents:+.0f}c)"
    return midi_target, f"{hz_spec:.1f}Hz Δ{cents:+.0f}c"

def build_manifest(bank, label_note, entries, root_midi, license_note):
    entries.sort(key=lambda e: e["midi"])
    # zonas contiguas: cada muestra cubre hasta la anterior a la siguiente
    for i, e in enumerate(entries):
        e["midiHigh"] = (entries[i + 1]["midi"] - 1) if i + 1 < len(entries) else e["midi"] + 4
        e["velLow"], e["velHigh"] = 1, 127
    manifest = {"name": label_note, "rootMidi": root_midi, "license": license_note, "files": entries}
    out = REPO / "assets" / "multisamples" / f"{bank}-manifest.json"
    out.write_text(json.dumps(manifest, indent=1, ensure_ascii=False) + "\n")
    print(f"  manifest: {out.name} ({len(entries)} zonas, {entries[0]['midi']}-{entries[-1]['midi']})")

# ─── SAZ / BAĞLAMA (medido) ───────────────────────────────────────────────────
print("SAZ/BAĞLAMA (pack 40093)…")
saz_dir = REPO / "assets" / "multisamples" / "ready-lite" / "saz"
saz_dir.mkdir(parents=True, exist_ok=True)
saz_entries, skipped = [], []
for s in fetch_pack_sounds(40093):
    fname = re.sub(r"[^A-Za-z0-9]+", "_", s["name"]) + ".mp3"
    dest = saz_dir / fname
    download(s["previews"]["preview-hq-mp3"], dest)
    midi, detail = measure_double(dest)
    if midi is None:
        skipped.append(f"{s['name']}: {detail}")
        dest.unlink()  # no ensuciar el banco con muestras inciertas
        continue
    print(f"  {s['name']:20} → midi {midi} ({detail})")
    saz_entries.append({"file": f"assets/multisamples/ready-lite/saz/{fname}", "midi": midi})
# dedup por midi (el pack trae variantes h/l de la misma nota: nos quedamos una por semitono)
seen, unique = set(), []
for e in saz_entries:
    if e["midi"] in seen:
        Path(REPO / e["file"]).unlink()
        continue
    seen.add(e["midi"]); unique.append(e)
build_manifest("saz", "Saz / Bağlama (Freesound fcerim, CC0)", unique,
               60, "CC0 1.0 — Freesound pack 40093 (fcerim), afinación medida por doble método")
if skipped:
    print(f"  descartadas {len(skipped)}: " + "; ".join(skipped[:5]))

# ─── HARMONIUM (nombres cromáticos; medición solo de sanidad) ────────────────
print("HARMONIUM (pack 29512)…")
harm_dir = REPO / "assets" / "multisamples" / "ready-lite" / "harmonium"
harm_dir.mkdir(parents=True, exist_ok=True)
harm_entries = []
for s in fetch_pack_sounds(29512):
    m = re.search(r"Harmonium-([A-G]#?)(\d)", s["name"])
    if not m:
        print(f"  ⚠ nombre raro: {s['name']} — saltado"); continue
    midi = NOTE_TO_PC[m.group(1)] + (int(m.group(2)) + 1) * 12
    fname = f"harmonium_{midi}.mp3"
    dest = harm_dir / fname
    download(s["previews"]["preview-hq-mp3"], dest)
    measured, detail = measure_double(dest)
    flag = "" if (measured == midi) else f"  [detector dice {measured} — lengüeta libre, earOk]"
    print(f"  {s['name']:16} → midi {midi} ({detail}){flag}")
    harm_entries.append({"file": f"assets/multisamples/ready-lite/harmonium/{fname}", "midi": midi, "earOk": True})
build_manifest("harmonium", "Harmonium (Freesound cabled_mess, CC0)", harm_entries,
               60, "CC0 1.0 — Freesound pack 29512 (cabled_mess); midi del nombre cromático (earOk: free-reed)")
print("OK")
