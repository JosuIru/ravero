#!/usr/bin/env python3
"""
HORNEA BANCOS GM CON SUS LOOP POINTS (generalización de bake-sitar-loops, 2026-08-13).

El banco GM extraído a PCM plano sonaba FATAL ("indian suena mal", con el pitch
verificado correcto): las muestras duran ~0,7 s porque el soundfont las sostiene con
un BUCLE interno que la extracción tiró — un sitar real resuena 2-4 s por las cuerdas
simpáticas. Este script lee los loop points del chunk shdr de FluidR3 y hornea
muestras largas: [inicio..fin_de_loop] + K repeticiones de [loop] con crossfade corto
+ envolvente de decaimiento exponencial (τ≈0,9 s) desde el arranque del loop = el
ring-down natural que el SF2 fingía con su envolvente.

Escribe assets/multisamples/ready-lite/sitar-baked/*.flac y reescribe el manifest
para usar SOLO estas (fuera la mezcla sitar-gm + sitar/*d de dos fuentes).
Uso: python3 scripts/audit/bake-sitar-loops.py [--escribir]
"""
import sys, struct, math, json, subprocess, tempfile, os
from pathlib import Path
import importlib.util

RAIZ = Path(__file__).resolve().parents[2]
FLUID = Path("/usr/share/sounds/sf2/FluidR3_GM.sf2")
BANCOS = {
    # banco: (programa GM, τ de decaimiento s, duración objetivo s)
    "clavinet": (7, 0.35, 1.3),
    "celesta":  (8, 1.3, 3.0),
    "musicbox": (10, 1.5, 3.0),
    "banjo":    (105, 0.7, 2.0),
}
import sys as _sys
BANCO = _sys.argv[1] if len(_sys.argv) > 1 and not _sys.argv[1].startswith("--") else "celesta"
PROGRAMA, TAU, OBJ_S = BANCOS[BANCO]
DEST = RAIZ / f"assets/multisamples/ready-lite/{BANCO}-baked"
MANIFEST = RAIZ / f"assets/multisamples/{BANCO}-manifest.json"

_spec = importlib.util.spec_from_file_location("sf2z", Path(__file__).parent / "sf2-preset-zones.py")
sf2z = importlib.util.module_from_spec(_spec); _spec.loader.exec_module(sf2z)

datos = FLUID.read_bytes()
chunks = sf2z.leer_chunks(datos)
smpl = chunks["smpl"]

# shdr CON loop points (el parser compartido los descarta)
muestras = []
for k in range(len(chunks["shdr"]) // 46):
    r = chunks["shdr"][k * 46:(k + 1) * 46]
    nombre = r[:20].split(b"\0")[0].decode("latin-1")
    ini, fin, lini, lfin, rate, raiz, cents, _l, _t = struct.unpack("<IIIIIBbHH", r[20:46])
    muestras.append(dict(nombre=nombre, ini=ini, fin=fin, lini=lini, lfin=lfin, rate=rate))

_, zonas = sf2z.zonas_del_programa(FLUID, PROGRAMA)
print(f"zonas del preset {BANCO}: {len(zonas)}")

def pcm(ini, fin):
    return list(struct.unpack(f"<{fin-ini}h", smpl[ini*2:fin*2]))

escribir = "--escribir" in sys.argv
DEST.mkdir(parents=True, exist_ok=True)
files = []
vistos = set()
for z in sorted(zonas, key=lambda z: z["raizEfectiva"]):
    raiz = z["raizEfectiva"]
    if raiz in vistos: continue
    vistos.add(raiz)
    m = next(mm for mm in muestras if mm["nombre"] == z["nombre"])
    rate = m["rate"]
    a = pcm(m["ini"], m["fin"])
    li, lf = m["lini"] - m["ini"], m["lfin"] - m["ini"]
    if not (0 < li < lf <= len(a)):
        print(f"  zona {z['nombre']}: sin loop utilizable ({li}..{lf}) — se deja tal cual")
        out = a
    else:
        loop = a[li:lf]
        objetivo = int(rate * OBJ_S)
        out = a[:lf]
        xf = min(256, len(loop) // 4)
        # EL CROSSFADE NO PUEDE ACORTAR EL PERIODO (2026-08-23, clavinet +5 semitonos).
        # La versión anterior fundía las últimas xf muestras y luego añadía loop[xf:],
        # así que cada vuelta medía len(loop) − xf: con loops de UN ciclo (clavinet C5:
        # 168 muestras, xf = 42 → 126 → 350 Hz en vez de 262) la afinación subía una
        # cuarta; medido en FFT directa. Ahora se prepara UNA vuelta con la costura ya
        # fundida (las primeras xf muestras mezclan cola→cabeza del loop) y se repite
        # ENTERA: el periodo es exactamente len(loop), la afinación la del SF2.
        vuelta = list(loop)
        for i in range(xf):
            w = i / xf
            vuelta[i] = int(loop[len(loop) - xf + i] * (1 - w) + loop[i] * w)
        while len(out) < objetivo:
            out.extend(vuelta)
        out = out[:objetivo]
        # decaimiento natural desde el arranque del loop (τ = 0,9 s) + fundido final
        tau = TAU * rate
        for i in range(li, len(out)):
            out[i] = int(out[i] * math.exp(-(i - li) / tau))
        cola = int(rate * 0.05)
        for i in range(cola):
            out[len(out) - cola + i] = int(out[len(out) - cola + i] * (1 - i / cola))
    nombreOut = f"{BANCO}_{raiz}.flac"
    files.append(dict(file=f"assets/multisamples/ready-lite/{BANCO}-baked/{nombreOut}",
                      midi=raiz, velLow=1, velHigh=127))
    dur = len(out) / rate
    print(f"  {z['nombre']:16} raiz {raiz}  {len(a)/rate:.2f}s → {dur:.2f}s (loop {li}-{lf})")
    if escribir:
        with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as t: tmp = t.name
        import wave
        w = wave.open(tmp, "wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate)
        w.writeframes(struct.pack(f"<{len(out)}h", *out)); w.close()
        subprocess.run(["ffmpeg", "-v", "quiet", "-y", "-i", tmp, "-ar", "44100",
                        "-c:a", "flac", str(DEST / nombreOut)], check=True)
        os.unlink(tmp)

# rangos midiHigh: hasta la siguiente raíz −1 (la última cubre hacia arriba)
files.sort(key=lambda f: f["midi"])
for i, f in enumerate(files):
    f["midiHigh"] = (files[i + 1]["midi"] - 1) if i + 1 < len(files) else min(96, f["midi"] + 7)

if escribir:
    manifest = json.loads(MANIFEST.read_text())
    manifest["files"] = files
    manifest["__horneado"] = f"2026-08-13: loop points del SF2 + decaimiento τ={TAU}s (bake-gm-loops.py)"
    MANIFEST.write_text(json.dumps(manifest, indent=1, ensure_ascii=False) + "\n")
    print(f"manifest reescrito con {len(files)} zonas horneadas")
else:
    print("(simulación — añade --escribir para hornear)")
