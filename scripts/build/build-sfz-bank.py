#!/usr/bin/env python3
"""
SFZ → banco ready-lite + manifest (genérico, 2026-08-23).

Parsea un .sfz (hereda opcodes de <global>/<master>/<group> en <region>), lee
sample / lokey / hikey / pitch_keycenter / lovel / hivel / seq_position / offset /
end, y exporta cada región elegida a FLAC mono 44,1 kHz NORMALIZADO a RMS −17,5
(patrón Philharmonia/U Iowa: la capa da TIMBRE, el nivel lo pone la velocity).

Selección (para caber en el tope de 72 archivos del cargador de escritorio):
  --step N        una nota cada N semitonos (por pitch_keycenter; default 2)
  --layers a,b    capas de velocidad a conservar, por índice ORDENADO de lovel
                  (p.ej. "0,2,3" de cuatro capas); default: todas
  --rr N          round-robins por (nota, capa) (default 1; 0 = todos)
  --lo/--hi       rango MIDI de pitch_keycenter
  --transpose N   semitonos a sumar a pitch_keycenter (Karoryfer basses: -12, mapean
                  la altura ESCRITA del bajo; medido: "c4" suena 131 Hz = C3). Medir SIEMPRE.
  --vel-map       reparto de velLow/velHigh: 'sfz' (los del archivo) o 'even'
                  (reparte 0-127 a partes iguales entre las capas conservadas; default)

Uso:
  python3 scripts/build/build-sfz-bank.py <sfz> <outName> "<Label>" [opciones]
  Escribe assets/multisamples/ready-lite/<outName>/ y <outName>-manifest.json.
  --dry-run: solo lista lo que haría.
"""
import argparse
import json
import os
import re
import subprocess
import sys

ROOT = os.path.join(os.path.dirname(__file__), "..", "..")
READY = os.path.join(ROOT, "assets", "multisamples", "ready-lite")
MANIFEST_DIR = os.path.join(ROOT, "assets", "multisamples")
TARGET_RMS_DB = -17.5
SEMI = {"c": 0, "d": 2, "e": 4, "f": 5, "g": 7, "a": 9, "b": 11}


def nota_a_midi(token):
    token = str(token).strip().lower()
    if re.fullmatch(r"-?\d+", token):
        return int(token)
    m = re.fullmatch(r"([a-g])(#|b)?(-?\d)", token)
    if not m:
        return None
    n = SEMI[m.group(1)] + (1 if m.group(2) == "#" else -1 if m.group(2) == "b" else 0)
    return 12 * (int(m.group(3)) + 1) + n


def parse_sfz(path, visto=None):
    """Devuelve lista de regiones (dict de opcodes) con herencia global/master/group y #include."""
    visto = visto or set()
    path = os.path.abspath(path)
    if path in visto:
        return []
    visto.add(path)
    base = os.path.dirname(path)
    texto = open(path, encoding="utf-8", errors="replace").read()
    texto = re.sub(r"//[^\n]*", "", texto)
    regiones = []
    ctx = {"global": {}, "master": {}, "group": {}}
    actual = None
    defines = {}
    tokens = re.split(r"(<[a-z]+>)", texto)
    for tok in tokens:
        if re.fullmatch(r"<[a-z]+>", tok or ""):
            actual = tok[1:-1]
            if actual == "region":
                regiones.append({**ctx["global"], **ctx["master"], **ctx["group"]})
            elif actual in ctx:
                ctx[actual] = {}
                if actual == "master":
                    ctx["group"] = {}
                if actual == "global":
                    ctx["master"] = {}
                    ctx["group"] = {}
            continue
        if not tok or not tok.strip():
            continue
        for inc in re.findall(r'#include\s+"([^"]+)"', tok):
            sub = os.path.join(base, inc)
            for r in parse_sfz(sub, visto):
                regiones.append(r)
        for k, v in re.findall(r"#define\s+(\$\w+)\s+(\S+)", tok):
            defines[k] = v
        cuerpo = re.sub(r"#(include|define)[^\n]*", "", tok)
        for k, v in defines.items():
            cuerpo = cuerpo.replace(k, v)
        # opcode=valor ; el valor puede llevar espacios (rutas) hasta el siguiente opcode
        pares = re.findall(r"(\w+)=((?:(?!\s\w+=).)*)", cuerpo)
        destino = regiones[-1] if actual == "region" and regiones else (ctx.get(actual) if actual in ctx else None)
        if destino is None:
            continue
        for k, v in pares:
            destino[k.lower()] = v.strip()
    for r in regiones:
        r["__base"] = base
    return regiones


def medir_rms(ruta, ini=None, fin=None):
    orden = ["ffmpeg", "-v", "info", "-i", ruta]
    if ini is not None:
        orden += ["-ss", str(ini)]
    if fin is not None:
        orden += ["-to", str(fin)]
    orden += ["-af", "astats=measure_overall=RMS_level:measure_perchannel=none", "-f", "null", "-"]
    out = subprocess.run(orden, capture_output=True, text=True).stderr
    for linea in out.splitlines():
        if "RMS level dB" in linea:
            try:
                return float(linea.split()[-1])
            except ValueError:
                return None
    return None


# TECHO DE PICO (2026-09-16). Normalizar a RMS sin mirar el pico RECORTA: en un pizzicato o
# un golpe de púa el transitorio está 20 dB por encima del RMS, así que la ganancia que deja
# el cuerpo en −17,5 dB lo empuja fuera de escala y el FLAC guarda la onda ya cortada. Medido:
# 15 bancos publicados con muestras a tope, uno de ellos con TODAS. No se puede deshacer
# después —el recorte ya está grabado—, así que se calcula aquí: se baja la ganancia lo que
# haga falta para que el pico quede en −1 dBFS. El banco suena un poco más bajo y el nivel lo
# recupera el gainMul del motor, que es donde debe estar.
PICO_MAXIMO_DB = -1.0


def medir_pico_db(ruta, ini=None, fin=None):
    orden = ["ffmpeg", "-v", "info"]
    if ini is not None:
        orden += ["-ss", str(ini)]
    if fin is not None:
        orden += ["-to", str(fin)]
    orden += ["-i", ruta, "-af", "astats=measure_overall=Peak_level:measure_perchannel=none",
              "-f", "null", "-"]
    salida = subprocess.run(orden, capture_output=True, text=True).stderr
    for linea in salida.splitlines():
        if "Peak level dB" in linea:
            try:
                return float(linea.split()[-1])
            except ValueError:
                return None
    return None


def ganancia_con_techo(ganancia_db, pico_db):
    """La ganancia pedida por RMS, recortada para que el pico no pase de −1 dBFS."""
    if pico_db is None:
        return ganancia_db
    return min(ganancia_db, PICO_MAXIMO_DB - pico_db)


def exportar(origen, destino, ini=None, fin=None):
    rms = medir_rms(origen, ini, fin)
    if rms is None or rms == float("-inf"):
        return False
    ganancia = ganancia_con_techo(TARGET_RMS_DB - rms, medir_pico_db(origen, ini, fin))
    orden = ["ffmpeg", "-v", "error", "-y", "-i", origen]
    if ini is not None:
        orden += ["-ss", str(ini)]
    if fin is not None:
        orden += ["-to", str(fin)]
    orden += ["-ac", "1", "-ar", "44100", "-af", f"volume={ganancia:.2f}dB", "-c:a", "flac", destino]
    return subprocess.run(orden, capture_output=True).returncode == 0


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("sfz")
    ap.add_argument("outName")
    ap.add_argument("label")
    ap.add_argument("--step", type=int, default=2)
    ap.add_argument("--layers", default="")
    ap.add_argument("--rr", type=int, default=1)
    ap.add_argument("--lo", type=int, default=0)
    ap.add_argument("--hi", type=int, default=127)
    ap.add_argument("--vel-map", choices=["sfz", "even"], default="even")
    ap.add_argument("--transpose", type=int, default=0,
                    help="semitonos a SUMAR al pitch_keycenter (bajo escrito→sonante: -12). Verificar con FFT.")
    ap.add_argument("--license", default="CC0 1.0")
    ap.add_argument("--source", default="")
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()

    regiones = [r for r in parse_sfz(a.sfz) if r.get("sample")]
    if not regiones:
        print("sin regiones con sample"); sys.exit(1)
    for r in regiones:
        key = nota_a_midi(r.get("pitch_keycenter", r.get("lokey", "60")))
        r["_key"] = (key + a.transpose) if key is not None else None
        r["_lovel"] = int(float(r.get("lovel", 0)))
        r["_hivel"] = int(float(r.get("hivel", 127)))
        r["_seq"] = int(float(r.get("seq_position", 1)))
        ruta = os.path.join(r["__base"], r.get("default_path", ""), r["sample"].replace("\\", "/"))
        r["_ruta"] = os.path.normpath(ruta)
    regiones = [r for r in regiones if r["_key"] is not None and a.lo <= r["_key"] <= a.hi]

    # capas reales (ordenadas por lovel)
    capas = sorted({(r["_lovel"], r["_hivel"]) for r in regiones})
    if a.layers:
        idx = [int(x) for x in a.layers.split(",")]
        capas = [capas[i] for i in idx if i < len(capas)]
    # notas cada N st, ancladas a la más grave
    keys = sorted({r["_key"] for r in regiones})
    elegidas = []
    ultima = None
    for k in keys:
        if ultima is None or k - ultima >= a.step:
            elegidas.append(k); ultima = k

    ancho = 128 / max(1, len(capas))
    files = []
    out_dir = os.path.join(READY, a.outName)
    if not a.dry_run:
        os.makedirs(out_dir, exist_ok=True)
    for k in elegidas:
        for ci, (lv, hv) in enumerate(capas):
            cand = sorted([r for r in regiones if r["_key"] == k and (r["_lovel"], r["_hivel"]) == (lv, hv)], key=lambda r: r["_seq"])
            if not cand:
                continue
            if a.rr > 0:
                cand = cand[:a.rr]
            vel_low = lv if a.vel_map == "sfz" else round(ci * ancho)
            vel_high = hv if a.vel_map == "sfz" else (127 if ci == len(capas) - 1 else round((ci + 1) * ancho) - 1)
            for ri, r in enumerate(cand):
                nombre = f"{a.outName}_{k}_v{ci}_rr{ri + 1}.flac"
                destino = os.path.join(out_dir, nombre)
                if not os.path.exists(r["_ruta"]):
                    print(f"  ⚠ falta {r['_ruta']}"); continue
                ini = float(r["offset"]) / 44100 if r.get("offset") else None
                if a.dry_run:
                    print(f"  {k:3} capa {ci} ({vel_low}-{vel_high}) rr{ri + 1} ← {os.path.basename(r['_ruta'])}")
                else:
                    if not exportar(r["_ruta"], destino, ini, None):
                        print(f"  ⚠ no exportado {r['_ruta']}"); continue
                files.append({"file": f"assets/multisamples/ready-lite/{a.outName}/{nombre}", "midi": k, "midiHigh": k,
                              "velLow": vel_low, "velHigh": vel_high})
    print(f"[{a.outName}] {len(elegidas)} notas ({elegidas[0] if elegidas else '?'}-{elegidas[-1] if elegidas else '?'}), {len(capas)} capas, {len(files)} archivos")
    if a.dry_run:
        return
    manifest = {"name": a.label, "rootMidi": elegidas[len(elegidas) // 2], "velocityLayers": len(capas) > 1,
                "license": a.license, "source": a.source or f"scripts/build/build-sfz-bank.py {os.path.relpath(a.sfz, ROOT)}",
                "files": files}
    with open(os.path.join(MANIFEST_DIR, f"{a.outName}-manifest.json"), "w") as f:
        json.dump(manifest, f, indent=1, ensure_ascii=False)
        f.write("\n")


if __name__ == "__main__":
    main()
