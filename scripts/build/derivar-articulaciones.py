#!/usr/bin/env python3
"""
ARTICULACIONES QUE NO EXISTEN EN CC0, DERIVADAS DEL MATERIAL CC0 (2026-09-16).

Al sustituir Philharmonia (su licencia prohíbe redistribuir los samples "as is" y Ravero
los sirve por HTTP) quedaron tres articulaciones sin equivalente muestreado en ninguna
biblioteca libre conocida: el violín con SORDINA, el TRINO de violín y el SWELL de trompa.
Ninguna es decorativa —`articulacion-por-seccion.js` usa la sordina como voz de intro,
break y outro, y el swell de trompa se arregló a mano el 2026-09-11—, así que retirarlas
dejaría huecos audibles.

Las tres son GESTOS, no timbres nuevos: se pueden construir desde el arco y el sostenido
de VSCO-2 (CC0, así que lo derivado también es CC0). Y se declaran como derivadas en el
manifest: esto no es un banco muestreado y no se vende como tal.

  sordina  shelf −9 dB desde 1,5 kHz + −2 dB + 10 ms de ataque. La sordina es una pinza
           en el puente: añade masa y amortigua los parciales agudos.
  trino    alternancia de la nota con un tono por encima cada 65 ms, con fundidos de 8 ms
           para que no chasquee. El tono de arriba se obtiene resampleando la propia nota.
  swell    rampa de nivel de silencio a pleno en el 60 % de la toma: la trompa "creciendo",
           que es como entra en un tutti.
  spiccato (2026-10-21, «deriva spiccato y trémolo del violín de Iowa») el arco recortado a un
           bote: se entra 20 ms antes de que el ataque llegue a −6 dB del pico (el arco sostenido
           de Iowa tarda ~160 ms en subir; el spiccato real de VSCO-2 pica a 25-85 ms) y se cae
           como el real medido: −6 dB a +45 ms, −20 a +200, −40 a +600 (cello: +60/+300/+800).
           Dos tomas por nota (rr1/rr2) con entrada y caída distintas, para que no sea metralleta.
           Sustituye a VSCO-2 (15 notas, una cada tres semitonos) por las 44 cromáticas de Iowa.
  tremolo  el sostenido con golpes de arco: modulación de nivel a ~11 Hz (el real mide 12 Hz y
           profundidad 0,76 en la toma fuerte), cada golpe con subida rápida y caída exponencial,
           ±8 % de vaivén en el ritmo y ±1,5 dB en el nivel para que no sea un LFO. Los golpes se
           anclan al bucle horneado del arco (período = largo del bucle / golpes enteros): el bucle
           sigue siendo continuo. Sustituye al trémolo de VSCO-2 (14 notas).
Uso:  python3 scripts/build/derivar-articulaciones.py sordina|trino|swell|spiccato|tremolo|spiccato-cello
"""
import json, os, subprocess, sys
import numpy as np

RAIZ = os.path.join(os.path.dirname(__file__), "..", "..")
READY = os.path.join(RAIZ, "assets", "multisamples", "ready-lite")
MANIFESTS = os.path.join(RAIZ, "assets", "multisamples")

RECETAS = {
    "sordina": {
        "origen": "violin", "destino": "violin-sord-iowa",
        "nombre": "Violín con sordina (derivado del arco de U Iowa MIS)",
        "derivado": "NO es un violín muestreado con sordina: es el arco con shelf −9 dB desde 1,5 kHz, −2 dB de nivel y 10 ms de ataque. No hay sordina en ninguna biblioteca CC0 conocida.",
    },
    "trino": {
        "origen": "violin", "destino": "violin-trill-iowa",
        "nombre": "Violín trino (derivado del arco de U Iowa MIS)",
        "derivado": "Trino sintetizado: la propia nota alternada con un tono por encima cada 65 ms. No hay trinos muestreados en CC0.",
    },
    "spiccato": {
        "origen": "violin", "destino": "violin-spic-iowa",
        "nombre": "Violín spiccato (derivado del arco de U Iowa MIS — 3 capas, 2 tomas)",
        "derivado": "NO es un spiccato muestreado: es el arco de Iowa recortado a un bote (entrada 20 ms antes de −6 dB del pico, caída −6/−20/−40 dB a +45/+200/+600 ms, la del spiccato real de VSCO-2), dos tomas por nota. Iowa no graba spiccato; VSCO-2 solo tiene 15 notas.",
        "caida": (0.045, 0.2, 0.6),
    },
    "spiccato-cello": {
        "origen": "cello", "destino": "cello-spic-iowa",
        "nombre": "Cello spiccato (derivado del arco de U Iowa MIS — 3 capas, 2 tomas)",
        "derivado": "NO es un spiccato muestreado: es el arco de Iowa recortado a un bote (caída −6/−20/−40 dB a +60/+300/+800 ms), dos tomas por nota. VSCO-2 solo tiene 13 notas de sección.",
        "caida": (0.06, 0.3, 0.8),
    },
    "tremolo": {
        "origen": "violin", "destino": "violin-trem-iowa",
        "nombre": "Violín trémolo (derivado del arco de U Iowa MIS — 3 capas)",
        "derivado": "NO es un trémolo muestreado: es el arco de Iowa con golpes de arco sintetizados (nivel a ~11 Hz, subida rápida y caída exponencial, vaivén de ritmo y nivel), anclados al bucle horneado. VSCO-2 solo tiene 14 notas.",
    },
    "swell": {
        "origen": "french-horn", "destino": "french-horn-swell-iowa",
        "nombre": "Trompa swell (derivada del sostenido de U Iowa MIS)",
        "derivado": "Swell sintetizado: rampa de nivel sobre el sostenido de la trompa. No hay swells muestreados en ninguna biblioteca libre. Se deriva del MISMO banco que toca la trompa: si no, el swell y el sostenido son dos trompas distintas.",
    },
}


def duracion(ruta):
    return float(subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", ruta]).strip())


def filtro_para(receta, ruta_origen):
    if receta == "sordina":
        return "treble=g=-9:f=1500:width_type=q:width=0.7,volume=-2dB,afade=t=in:st=0:d=0.010"
    if receta == "swell":
        # el swell crece durante el 60 % de la toma; el resto se sostiene
        return f"afade=t=in:st=0:d={duracion(ruta_origen) * 0.6:.3f}:curve=qsin"
    return None


def construir_trino(ruta_origen, ruta_destino):
    """Alterna la nota con un tono por encima. El de arriba sale de resamplear la propia
    toma (×2^(2/12)) y devolverla a 44,1 kHz: sube la altura y acorta, que es justo lo que
    hace un dedo trinando, no un cambio de timbre."""
    ancho, fundido = 0.065, 0.008
    total = duracion(ruta_origen)
    arriba = ruta_destino + ".arriba.flac"
    subprocess.check_call(["ffmpeg", "-v", "error", "-y", "-i", ruta_origen, "-af",
                           "asetrate=44100*1.122462,aresample=44100", "-c:a", "flac", arriba])
    trozos, filtros, etiquetas = [], [], []
    posicion, indice = 0.0, 0
    while posicion < total - 0.02 and indice < 40:
        fuente = 1 if indice % 2 else 0
        largo = min(ancho, total - posicion)
        filtros.append(
            f"[{fuente}:a]atrim=start={posicion:.3f}:duration={largo:.3f},asetpts=PTS-STARTPTS,"
            f"afade=t=in:st=0:d={fundido},afade=t=out:st={max(0, largo - fundido):.3f}:d={fundido}[t{indice}]")
        etiquetas.append(f"[t{indice}]")
        posicion += largo
        indice += 1
    grafo = ";".join(filtros) + ";" + "".join(etiquetas) + f"concat=n={indice}:v=0:a=1[salida]"
    subprocess.check_call(["ffmpeg", "-v", "error", "-y", "-i", ruta_origen, "-i", arriba,
                           "-filter_complex", grafo, "-map", "[salida]", "-c:a", "flac", ruta_destino])
    os.remove(arriba)
    return trozos


SR = 44100


def leer(ruta):
    crudo = subprocess.check_output(["ffmpeg", "-v", "error", "-i", ruta, "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"])
    return np.frombuffer(crudo, dtype=np.float32).copy()


def escribir(x, ruta):
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ac", "1", "-ar", str(SR), "-i", "-", "-c:a", "flac", ruta],
                   input=np.clip(x, -1, 1).astype(np.float32).tobytes(), check=True)


def envolvente(x, ventana=441):
    return np.sqrt(np.convolve(x.astype(np.float64) ** 2, np.ones(ventana) / ventana, "same"))


def construir_spiccato(ruta_origen, ruta_destino, caida, toma):
    """Un bote de arco desde el sostenido: ver la cabecera. `toma` 0/1 cambia entrada y caída un poco."""
    x = leer(ruta_origen)
    env = envolvente(x)
    tope = int(min(len(x), 0.6 * SR))
    pico = int(np.argmax(env[:tope]))
    umbral = env[pico] * 0.5
    llegada = int(np.argmax(env[:pico + 1] >= umbral)) if pico > 0 else 0
    inicio = max(0, llegada - int((0.015 + 0.010 * toma) * SR))
    a6, a20, a40 = caida
    factor = 1.0 + 0.18 * toma                      # la segunda toma cae un poco más lenta
    puntos_t = np.array([0.0, a6 * factor, a20 * factor, a40 * factor, a40 * factor + 0.25])
    puntos_db = np.array([0.0, -6.0, -20.0, -40.0, -70.0])
    largo = int(puntos_t[-1] * SR) + (llegada - inicio) + int(0.03 * SR)
    y = x[inicio:inicio + largo].astype(np.float64)
    if len(y) < SR // 5:
        return False
    t = np.arange(len(y)) / SR
    # La caída empieza 30 ms después de la llegada a −6 dB, NO en el pico del arco sostenido (que
    # llega 300-400 ms después y daba un spiccato que se hinchaba antes de picar). Medido tras el
    # arreglo: pico a ~45 ms del archivo, como el real.
    desde = (llegada - inicio) / SR + 0.03
    ganancia_db = np.interp(np.maximum(0, t - desde), puntos_t, puntos_db)
    y *= 10 ** (ganancia_db / 20)
    entrada = int(0.005 * SR)
    y[:entrada] *= np.linspace(0, 1, entrada)
    escribir(y, ruta_destino)
    return True


def construir_tremolo(ruta_origen, ruta_destino, bucle, azar):
    x = leer(ruta_origen).astype(np.float64)
    n = len(x)
    ritmo = 11.0
    if bucle:
        ini, fin = int(bucle[0] * SR), int(bucle[1] * SR)
        golpes = max(1, round((fin - ini) / SR * ritmo))
        periodo = (fin - ini) / golpes
        ancla = ini
    else:
        periodo = SR / ritmo
        ancla = 0
    # golpes: bordes a partir del ancla hacia los dos lados, con vaivén solo FUERA del bucle
    bordes = [ancla]
    t = ancla
    while t < n:
        dentro = bucle and ancla <= t < int(bucle[1] * SR)
        t += periodo * (1.0 if dentro else (1.0 + azar.uniform(-0.08, 0.08)))
        bordes.append(t)
    t = ancla
    while t > 0:
        t -= periodo * (1.0 + azar.uniform(-0.08, 0.08))
        bordes.insert(0, t)
    gan = np.ones(n)
    for a, b in zip(bordes[:-1], bordes[1:]):
        ia, ib = max(0, int(a)), min(n, int(b))
        if ib <= ia:
            continue
        largo = ib - ia
        subida = max(1, min(largo, int(0.012 * SR)))
        forma = np.exp(-np.arange(largo) / (0.55 * largo))      # caída exponencial del golpe
        forma[:subida] *= np.linspace(0.25, 1.0, subida)        # subida rápida (no desde cero: el arco no para)
        nivel = 10 ** (azar.uniform(-1.5, 1.5) / 20) if not (bucle and ancla <= a < int(bucle[1] * SR)) else 1.0
        gan[ia:ib] = (0.24 + 0.76 * forma) * nivel               # profundidad 0,76, como la toma fuerte real
    escribir(x * gan, ruta_destino)
    return True


def main():
    receta = sys.argv[1] if len(sys.argv) > 1 else ""
    if receta not in RECETAS:
        print(f"Uso: {sys.argv[0]} {'|'.join(RECETAS)}"); sys.exit(1)
    cfg = RECETAS[receta]
    origen = json.load(open(os.path.join(MANIFESTS, f"{cfg['origen']}-manifest.json"), encoding="utf8"))
    destino_dir = os.path.join(READY, cfg["destino"])
    os.makedirs(destino_dir, exist_ok=True)

    nuevos = []
    azar = np.random.default_rng(20261021)
    for entrada in origen["files"]:
        ruta_origen = os.path.join(RAIZ, entrada["file"])
        nombre = os.path.basename(entrada["file"]).replace(cfg["origen"], cfg["destino"])
        ruta_destino = os.path.join(destino_dir, nombre)
        if receta.startswith("spiccato"):
            for toma in (0, 1):
                nombre_toma = nombre.replace(".flac", f"_rr{toma + 1}.flac")
                if construir_spiccato(ruta_origen, os.path.join(destino_dir, nombre_toma), cfg["caida"], toma):
                    copia = {k: v for k, v in entrada.items() if k not in ("loopStart", "loopEnd")}
                    copia["file"] = f"assets/multisamples/ready-lite/{cfg['destino']}/{nombre_toma}"
                    nuevos.append(copia)
            continue
        if receta == "tremolo":
            bucle = (entrada["loopStart"], entrada["loopEnd"]) if "loopStart" in entrada else None
            construir_tremolo(ruta_origen, ruta_destino, bucle, azar)
            copia = dict(entrada)
            copia["file"] = f"assets/multisamples/ready-lite/{cfg['destino']}/{nombre}"
            nuevos.append(copia)
            continue
        if receta == "trino":
            construir_trino(ruta_origen, ruta_destino)
        else:
            subprocess.check_call(["ffmpeg", "-v", "error", "-y", "-i", ruta_origen,
                                   "-af", filtro_para(receta, ruta_origen), "-c:a", "flac", ruta_destino])
        copia = {k: v for k, v in entrada.items() if k not in ("loopStart", "loopEnd")}
        copia["file"] = f"assets/multisamples/ready-lite/{cfg['destino']}/{nombre}"
        # el trino y el swell son gestos con forma propia: buclarlos los destruiría.
        if receta == "sordina" and "loopStart" in entrada:
            copia["loopStart"], copia["loopEnd"] = entrada["loopStart"], entrada["loopEnd"]
        nuevos.append(copia)

    manifest = {"name": cfg["nombre"], "rootMidi": origen["rootMidi"],
                "velocityLayers": origen.get("velocityLayers", False),
                "license": (origen.get("license") or "") + " (derivado)",
                "source": f"scripts/build/derivar-articulaciones.py {receta} sobre {cfg['origen']}",
                "__derivado": cfg["derivado"], "files": nuevos}
    with open(os.path.join(MANIFESTS, f"{cfg['destino']}-manifest.json"), "w", encoding="utf8") as f:
        json.dump(manifest, f, indent=1, ensure_ascii=False)
        f.write("\n")
    print(f"[{cfg['destino']}] {len(nuevos)} archivos desde {cfg['origen']}")


main()
