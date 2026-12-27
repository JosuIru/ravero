#!/usr/bin/env python3
"""
CARPETA DE WAV CON LA NOTA EN EL NOMBRE → banco ready-lite + manifest (2026-09-16).

Hermano de `build-sfz-bank.py` para las bibliotecas que NO traen .sfz: VSCO-2 CE y VCSL
publican carpetas de wav cuyo nombre lleva la nota y, a veces, la capa de dinámica
(`LLVln_ArcoVib_A4_f.wav`, `LLVln_trem_C5_v2_rr1.wav`). Se escribió para sustituir los
bancos de Philharmonia, cuya licencia prohíbe redistribuir los samples "as is".

Mismo criterio que el hermano: FLAC mono 44,1 kHz normalizado a RMS −17,5 dB (la capa da
TIMBRE, el nivel lo pone la velocity).

Dos cosas que no son obvias y cuestan un banco desafinado:
 · La OCTAVA. Aquí C4 = 60. Si el banco entra una octava arriba, NO se toca a ojo el
   manifest: se mide con `python3 scripts/audit/sample-pitch.py --bank <banco>` y se usa
   --octava ±1.
 · Los HUECOS. Estos bancos saltan de 2 en 2 o de 3 en 3 semitonos. Cada muestra cubre
   hasta la siguiente (midiHigh), que suena mejor que dejar al reproductor estirar desde
   una vecina cualquiera.

Uso:
  python3 scripts/build/build-banco-por-nombre.py <carpeta> <outName> "<Label>" \
      [--capas f,p] [--step N] [--lo N] [--hi N] [--octava N] [--license ...] [--dry-run]
  --capas: tokens de dinámica, de la MÁS SUAVE a la más fuerte (p.ej. "p,f" o "v1,v2").
           Sin --capas, el banco es de una sola capa.
  --rr N:  tomas alternativas por (nota, capa). El motor las agrupa en una sola zona
           —misma nota, misma franja de velocity— y las rota con un cursor, que es lo que
           evita el efecto ametralladora al repetir nota. VSCO-2 y Weresax traen rr1/rr2 en
           pizzicato, spiccato y staccato; sin esto se tiraban a la basura.
"""
import argparse, json, os, re, shutil, subprocess, sys

RAIZ = os.path.join(os.path.dirname(__file__), "..", "..")
READY = os.path.join(RAIZ, "assets", "multisamples", "ready-lite")
MANIFESTS = os.path.join(RAIZ, "assets", "multisamples")
RMS_OBJETIVO_DB = -17.5
SEMITONO = {"c": 0, "d": 2, "e": 4, "f": 5, "g": 7, "a": 9, "b": 11}


def nota_a_midi(token, octava=0):
    m = re.fullmatch(r"([A-Ga-g])([#sb]?)(-?\d+)", token)
    if not m:
        return None
    semi = SEMITONO[m.group(1).lower()]
    if m.group(2) in ("#", "s"):
        semi += 1
    elif m.group(2) == "b":
        semi -= 1
    return semi + (int(m.group(3)) + 1 + octava) * 12


def medir_rms(ruta):
    salida = subprocess.run(
        ["ffmpeg", "-v", "info", "-i", ruta, "-af",
         "astats=measure_overall=RMS_level:measure_perchannel=none", "-f", "null", "-"],
        capture_output=True, text=True).stderr
    for linea in salida.splitlines():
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


def exportar(origen, destino, segundos_max=None):
    rms = medir_rms(origen)
    if rms is None or rms == float("-inf"):
        return False
    orden = ["ffmpeg", "-v", "error", "-y", "-i", origen]
    if segundos_max:
        orden += ["-t", str(segundos_max)]
    ganancia = ganancia_con_techo(RMS_OBJETIVO_DB - rms, medir_pico_db(origen))
    orden += ["-ac", "1", "-ar", "44100", "-af", f"volume={ganancia:.2f}dB",
              "-c:a", "flac", destino]
    return subprocess.run(orden, capture_output=True).returncode == 0


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("carpeta")
    ap.add_argument("outName")
    ap.add_argument("label")
    ap.add_argument("--capas", default="", help="tokens de dinámica de suave a fuerte, p.ej. p,f")
    ap.add_argument("--step", type=int, default=1, help="una nota cada N semitonos")
    ap.add_argument("--lo", type=int, default=0)
    ap.add_argument("--hi", type=int, default=127)
    ap.add_argument("--octava", type=int, default=0)
    ap.add_argument("--rr", type=int, default=1, help="tomas alternativas por nota y capa (round-robin)")
    ap.add_argument("--incluye", default="", help="solo ficheros cuyo nombre contenga este texto "
                    "(War Tuba mezcla en una carpeta sostenido, staccato, válvulas y respiraciones)")
    ap.add_argument("--max-seg", type=float, default=0.0,
                    help="recorta las tomas a N s antes de hornear el bucle (0 = no recortar)")
    ap.add_argument("--license", default="CC0 1.0")
    ap.add_argument("--source", default="")
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()

    capas = [c.strip() for c in a.capas.split(",") if c.strip()]
    candidatos = []
    for fichero in sorted(os.listdir(a.carpeta)):
        if not fichero.lower().endswith((".wav", ".flac", ".ogg", ".aiff", ".aif")):
            continue
        if a.incluye and a.incluye not in fichero:
            continue
        # La nota es el trozo <letra><alteración?><octava> entre separadores. Karoryfer la
        # pone al PRINCIPIO del nombre (a0_s_vl1_rr1_cnd.wav), así que vale también el
        # arranque de la cadena, no solo un separador.
        # El PUNTO también separa: U Iowa nombra su piano "Piano.pp.A0.aiff", un archivo
        # por nota y dinámica (no escalas agrupadas como el resto de su catálogo).
        m = re.search(r"(?:^|[_\-.])([A-Ga-g][#sb]?-?\d+)(?=[_\-.])", fichero)
        if not m:
            print(f"  ? sin nota reconocible: {fichero}")
            continue
        midi = nota_a_midi(m.group(1), a.octava)
        if midi is None or not (a.lo <= midi <= a.hi):
            continue
        indice_capa = 0
        if capas:
            tokens = set(re.split(r"[_\-.]", fichero))
            encontradas = [i for i, c in enumerate(capas) if c in tokens]
            if not encontradas:
                continue
            indice_capa = encontradas[0]
        candidatos.append((midi, indice_capa, os.path.join(a.carpeta, fichero)))

    if not candidatos:
        print("✗ ningún archivo con nota reconocible"); sys.exit(1)

    # hasta --rr tomas por (nota, capa), en orden alfabético (rr1, rr2…)
    elegidas = {}
    for midi, capa, ruta in candidatos:
        elegidas.setdefault((midi, capa), []).append(ruta)
    for clave in elegidas:
        elegidas[clave] = elegidas[clave][:max(1, a.rr)]

    notas = sorted({k[0] for k in elegidas})
    conservadas, ultima = [], None
    for n in notas:
        if ultima is None or n - ultima >= a.step:
            conservadas.append(n); ultima = n

    n_capas = max(1, len(capas))
    ancho = 128 / n_capas
    files = []
    destino_dir = os.path.join(READY, a.outName)
    if not a.dry_run:
        # CARPETA LIMPIA. Si no se borra, los restos del build anterior se quedan: no los
        # cita el manifest, pero viajan al paquete (el podador protege carpetas enteras) y
        # engañan a cualquier medida que mire la carpeta. Pasó el 2026-09-16: los sobrantes
        # de un build con otros nombres hicieron creer que el banco nuevo seguía recortado.
        if os.path.isdir(destino_dir):
            shutil.rmtree(destino_dir)
        os.makedirs(destino_dir, exist_ok=True)
    for i, nota in enumerate(conservadas):
        # el hueco hasta la siguiente muestra lo cubre esta (midiHigh), no una vecina al azar
        hasta = (conservadas[i + 1] - 1) if i + 1 < len(conservadas) else nota
        for capa in range(n_capas):
            rutas = elegidas.get((nota, capa)) or []
            vel_low = 1 if capa == 0 else round(capa * ancho)
            vel_high = 127 if capa == n_capas - 1 else round((capa + 1) * ancho) - 1
            for indice, ruta in enumerate(rutas):
                # MISMA nota y MISMA franja de velocity en todas las tomas: así el cargador
                # las mete en una sola zona y el cursor de round-robin las alterna.
                sufijo = "" if len(rutas) == 1 else f"_rr{indice + 1}"
                nombre = f"{a.outName}_{nota}_v{capa}{sufijo}.flac"
                if a.dry_run:
                    print(f"  {nota:3} ({nota}-{hasta}) capa {capa} ({vel_low}-{vel_high})"
                          f" rr{indice + 1} ← {os.path.basename(ruta)}")
                elif not exportar(ruta, os.path.join(destino_dir, nombre), a.max_seg or None):
                    print(f"  ⚠ no exportado {ruta}"); continue
                files.append({"file": f"assets/multisamples/ready-lite/{a.outName}/{nombre}",
                              "midi": nota, "midiHigh": hasta, "velLow": vel_low, "velHigh": vel_high})

    print(f"[{a.outName}] {len(conservadas)} notas ({conservadas[0]}-{conservadas[-1]}), "
          f"{n_capas} capa(s), {len(files)} archivos")
    if a.dry_run:
        return
    manifest = {"name": a.label, "rootMidi": conservadas[len(conservadas) // 2],
                "velocityLayers": n_capas > 1, "license": a.license,
                "source": a.source or f"scripts/build/build-banco-por-nombre.py {a.carpeta}",
                "files": files}
    with open(os.path.join(MANIFESTS, f"{a.outName}-manifest.json"), "w", encoding="utf8") as f:
        json.dump(manifest, f, indent=1, ensure_ascii=False)
        f.write("\n")


main()
