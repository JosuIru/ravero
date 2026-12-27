#!/usr/bin/env python3
"""
FICHA CONTRA REFERENCIAS (2026-10-22) — ¿en qué se aleja un render de la música real de su género, en números?
El usuario: «creo que todavía tienes mal oído». Cada diagnóstico se hacía a mano (sox por bandas, python por
ventanas de 25 ms sobre UN golpe) y con la vara que se le ocurría a cada sesión. Esto saca SIEMPRE la misma ficha
de cualquier audio y la pone al lado de las referencias de referencias/<genero>/ (bajadas con
`npm run referencias:bajar` o grabadas con `npm run grabar`). Todo en dB RELATIVOS al total del audio: comparar
sonoridad absoluta engaña (el más fuerte parece mejor), comparar reparto no.
Qué mide, y de qué queja sale cada columna:
  - graves/medios/agudos: reparto por bandas (10-21: bombo sin grave, «puy puy» = medios encima).
  - golpe/entre: 40-120 Hz en el primer cuarto de cada pulso frente al resto (10-22: bombo −15 / rodante −33 =
    «bombo-silencio»; en la psy real el bajo va 5-9 dB debajo y nunca calla). bombo-bajo = golpe − entre.
  - ataques/s: arranques de nota en 400-4000 Hz por segundo, mediana de ventanas de 10 s (10-21 «acelerado» = 13 ataques melódicos/s).
  - brillo: centroide espectral. crest: pico/RMS. vaivén: desviación de la sonoridad por segundo (forma plana).
  - centro del grave: frecuencia que parte en dos la energía de 20-150 Hz (10-22: goa en 45 Hz, psytrance en 32,
    acid con un pico en 24; las referencias, 48-90).
  - SEGUNDA TABLA, por octavas (31 Hz-16 kHz, parte del total): la que enseñó el fallo de verdad. El 10-22 los
    «medios hundidos» de goa no eran falta de medios: la octava de 22-44 Hz llevaba 14 dB más que cualquier
    referencia y, con el total limitado, todo lo de encima bajaba. Mira primero si una octava SOBRA.
Marca con ◀ lo que cae FUERA del rango de las referencias (con 1 dB / 10 % de holgura). Fuera de rango no es
«está mal»: es dónde mirar primero. El veredicto sigue siendo del oído del usuario.
Uso: npm run oido:ficha -- goa reportes/oido/wav/<render>/goa-s7.wav [más wavs]
     npm run oido:ficha -- goa            (solo las referencias: ver cuánto varían entre sí)
     npm run oido:ficha -- goa --composicion <wav>   (+ cómo está HECHA: bajo frente a bombo, acordes, rumble, cortes)
     npm run oido:medir-referencias       (= --todas --composicion: mide TODOS los géneros y llena la caché)
LAS REFERENCIAS SE MIDEN UNA VEZ (2026-10-23, el usuario: «saca datos de la música de muestra que tenemos para no
tener que medirla cada vez»). Cada medida se guarda en docs/referencias-sonido/medidas/<género>.json, atada al
archivo por nombre y tamaño y a la VERSION_DE_MEDIDA de abajo: si el audio no cambia, no se vuelve a medir (el audio
no se versiona; los números sí). --recalcular ignora la caché. Súbele la versión si cambias lo que se mide.
"""
import json
import subprocess
import sys
from pathlib import Path
import numpy as np
import librosa
from scipy.signal import butter, sosfiltfilt

RAIZ = Path(__file__).resolve().parents[2]
SR = 22050
EXTENSIONES = {".wav", ".webm", ".mp3", ".ogg", ".flac", ".m4a", ".opus"}
CARPETA_DE_MEDIDAS = RAIZ / "docs" / "referencias-sonido" / "medidas"
VERSION_DE_MEDIDA = 2   # 2: ataques/s por ventanas (10-31). 1: ficha (bandas, golpe/entre, octavas) + composición (composicion.py) del 2026-10-23

def db(valor):
    return 20 * np.log10(max(float(valor), 1e-9))

def rms(senal):
    return float(np.sqrt(np.mean(senal ** 2))) if len(senal) else 0.0

def banda(senal, desde, hasta):
    sos = butter(4, [desde, min(hasta, SR / 2 - 1)], btype="band", fs=SR, output="sos")
    return sosfiltfilt(sos, senal)

def cargar(ruta, segundos):
    # webm/opus (lo que graba el navegador) no lo abre libsndfile: lo decodifica ffmpeg.
    try:
        return librosa.load(str(ruta), sr=SR, mono=True, duration=segundos)[0]
    except Exception:
        crudo = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(ruta), "-t", str(segundos), "-ac", "1",
                                "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
        return np.frombuffer(crudo, dtype=np.float32).copy()

def ficha(ruta, segundos=90):
    senal = cargar(ruta, segundos)
    total = rms(senal)
    graves = banda(senal, 40, 120)
    medios = banda(senal, 400, 4000)
    # El pulso: el tempo del bombo manda; los golpes se buscan en la envolvente de graves (si no, un charles
    # o un arpegio se llevan el seguimiento y el «golpe» cae donde no hay bombo).
    envolvente = librosa.onset.onset_strength(y=graves, sr=SR)
    tempo, golpes = librosa.beat.beat_track(onset_envelope=envolvente, sr=SR, units="samples")
    tempo = float(np.atleast_1d(tempo)[0])
    en_golpe, entre_golpes = [], []
    for inicio, fin in zip(golpes[:-1], golpes[1:]):
        cuarto = inicio + (fin - inicio) // 4
        en_golpe.append(rms(graves[inicio:cuarto]))
        entre_golpes.append(rms(graves[cuarto:fin]))
    golpe = db(np.median(en_golpe)) - db(total) if en_golpe else float("nan")
    entre = db(np.median(entre_golpes)) - db(total) if entre_golpes else float("nan")
    # POR VENTANAS (2026-10-31, «la caja de metal no corta»): onset_detect normaliza por el pico MÁXIMO del audio, así que
    # la vuelta de un break (thrash, 11 veces el p95) dejaba 0,9 ataques/s donde cada tramo tenía 5,5 y hacía creer que
    # faltaba la caja. Mediana de ventanas de 10 s: un solo golpe ya no decide la cifra.
    ventana_de_ataques = 10 * SR
    ataques_por_ventana = [len(librosa.onset.onset_detect(y=medios[i:i + ventana_de_ataques], sr=SR, units="time")) / 10
                           for i in range(0, max(1, len(medios) - ventana_de_ataques), ventana_de_ataques)]
    por_segundo = [db(rms(senal[i:i + SR])) for i in range(0, len(senal) - SR, SR)]
    espectro = (np.abs(librosa.stft(senal, n_fft=8192, hop_length=4096)) ** 2).mean(axis=1)
    frecuencias = librosa.fft_frequencies(sr=SR, n_fft=8192)
    en_grave = (frecuencias >= 20) & (frecuencias <= 150)
    acumulado = np.cumsum(espectro[en_grave]) / max(espectro[en_grave].sum(), 1e-12)
    centro_del_grave = float(frecuencias[en_grave][np.searchsorted(acumulado, 0.5)])
    octavas = [10 * np.log10(espectro[(frecuencias >= c / np.sqrt(2)) & (frecuencias < c * np.sqrt(2))].sum()
                             / max(espectro.sum(), 1e-12) + 1e-12) for c in CENTROS_DE_OCTAVA]
    return {
        "tempo": tempo,
        "graves": db(rms(graves)) - db(total),
        "medios": db(rms(medios)) - db(total),
        "agudos": db(rms(banda(senal, 4000, 10000))) - db(total),
        "golpe": golpe, "entre": entre, "bombo-bajo": golpe - entre,
        "ataques/s": float(np.median(ataques_por_ventana)),
        "brillo": float(np.mean(librosa.feature.spectral_centroid(y=senal, sr=SR))),
        "crest": db(np.max(np.abs(senal))) - db(total),
        "vaivén": float(np.std([v for v in por_segundo if v > -60])) if por_segundo else 0.0,
        "grave Hz": centro_del_grave,
        "octavas": octavas,
    }

COLUMNAS = [("tempo", "{:5.0f}", 4.0), ("graves", "{:6.1f}", 1.0), ("medios", "{:6.1f}", 1.0),
            ("agudos", "{:6.1f}", 1.0), ("golpe", "{:6.1f}", 1.0), ("entre", "{:6.1f}", 1.0),
            ("bombo-bajo", "{:6.1f}", 1.0), ("ataques/s", "{:5.1f}", 0.1), ("brillo", "{:6.0f}", 0.1),
            ("crest", "{:5.1f}", 1.0), ("vaivén", "{:5.1f}", 0.3), ("grave Hz", "{:5.0f}", 0.1)]
# SR 22050 → la octava de 16 kHz no cabe; la de 8 kHz es la última honesta.
CENTROS_DE_OCTAVA = [31, 63, 125, 250, 500, 1000, 2000, 4000, 8000]

def fila_de_octavas(nombre, octavas, minimos=None, maximos=None):
    celdas = []
    for indice, valor in enumerate(octavas):
        fuera = minimos is not None and (valor < minimos[indice] - 1 or valor > maximos[indice] + 1)
        celdas.append(f"{valor:6.1f}{'◀' if fuera else ' '}")
    return f"{nombre[:34]:34s} " + " ".join(celdas)

def fila(nombre, datos, rangos=None):
    celdas = []
    for clave, formato, holgura in COLUMNAS:
        texto = formato.format(datos[clave])
        marca = " "
        if rangos:
            minimo, maximo = rangos[clave]
            # holgura < 1 = proporcional (ataques, brillo), ≥ 1 = absoluta en dB
            margen = holgura if holgura >= 1 or clave == "vaivén" else holgura * max(abs(minimo), abs(maximo))
            if datos[clave] < minimo - margen or datos[clave] > maximo + margen:
                marca = "◀"
        celdas.append(texto + marca)
    return f"{nombre[:34]:34s} " + " ".join(celdas)

def nombre_de_render(ruta):
    # «carpeta-del-render/archivo»: dos renders del mismo género se llaman igual (goa-s7) y solo la carpeta los distingue.
    camino = Path(ruta)
    return f"{camino.parent.name[:16]}/{camino.stem}"

def medidas_guardadas(genero):
    ruta = CARPETA_DE_MEDIDAS / f"{genero}.json"
    try:
        datos = json.loads(ruta.read_text(encoding="utf-8"))
        return datos if datos.get("version") == VERSION_DE_MEDIDA else {"version": VERSION_DE_MEDIDA, "pistas": {}}
    except (OSError, ValueError):
        return {"version": VERSION_DE_MEDIDA, "pistas": {}}

def guardar_medidas(genero, datos):
    CARPETA_DE_MEDIDAS.mkdir(parents=True, exist_ok=True)
    datos["genero"] = genero
    (CARPETA_DE_MEDIDAS / f"{genero}.json").write_text(json.dumps(datos, ensure_ascii=False, indent=1, sort_keys=True, default=lambda valor: valor.item() if hasattr(valor, "item") else str(valor)) + "\n", encoding="utf-8")

def medida_de_referencia(genero, ruta, guardadas, con_composicion, recalcular):
    """La ficha (y si se pide la composición) de una referencia: de la caché si el archivo no ha cambiado."""
    entrada = guardadas["pistas"].get(ruta.name)
    tamano = ruta.stat().st_size
    if recalcular or not entrada or entrada.get("tamano") != tamano:
        entrada = {"tamano": tamano, "ficha": ficha(ruta)}
    if con_composicion and "composicion" not in entrada:
        from composicion import composicion
        entrada["composicion"] = composicion(ruta)
    guardadas["pistas"][ruta.name] = entrada
    return entrada

COLUMNAS_DE_COMPOSICION = [("compases_por_acorde", "{:6.1f}"), ("raices_distintas", "{:4d}"), ("rumble_dB", "{:6.1f}"),
                           ("compases_sin_bombo_pct", "{:5.0f}"), ("notas_a_la_vez_resto", "{:4.0f}"), ("ataques_resto_s", "{:5.1f}")]

def fila_de_composicion(nombre, datos):
    def patron(perfil):
        return "".join("X" if v >= 0.6 else ("x" if v >= 0.35 else ".") for v in (perfil or []))
    celdas = []
    for clave, formato in COLUMNAS_DE_COMPOSICION:
        valor = datos.get(clave)
        celdas.append(formato.format(valor) if isinstance(valor, (int, float)) else f"{'—':>{len(formato.format(0))}s}")
    partes = datos.get("dB_por_parte", {})
    pesos = "/".join(f"{partes.get(k, float('nan')):.0f}" for k in ("drums", "bass", "other"))
    return (f"{nombre[:34]:34s} " + " ".join(celdas) + f"  {pesos:>11s}  bombo {patron(datos.get('bombo16'))}"
            + f"  bajo {patron(datos.get('bajo16'))}")

def esperar_si_quema(tope=90, intentos=30):
    """Entre pista y pista: si la máquina pasa del tope, espera (el portátil se calienta; ver la memoria del 10-07)."""
    import glob, time
    for _ in range(intentos):
        temperaturas = []
        for zona in glob.glob("/sys/class/thermal/thermal_zone*/temp"):
            try: temperaturas.append(int(open(zona).read()) / 1000)
            except (OSError, ValueError): pass
        if not temperaturas or max(temperaturas) <= tope: return
        print(f"  a {max(temperaturas):.0f} °C: espero un minuto", flush=True); time.sleep(60)

def generos_con_referencias():
    return sorted(p.name for p in (RAIZ / "referencias").iterdir() if p.is_dir() and not p.name.startswith("_"))

def main():
    argumentos = [a for a in sys.argv[1:] if not a.startswith("--")]
    con_composicion = "--composicion" in sys.argv
    recalcular = "--recalcular" in sys.argv
    if "--todas" in sys.argv:
        # Toda la biblioteca, sin renders: llena la caché (lo que corre de noche: demucs tarda ~1 min por pista).
        sys.path.insert(0, str(Path(__file__).resolve().parent))
        for genero in generos_con_referencias():
            carpeta = RAIZ / "referencias" / genero
            guardadas = medidas_guardadas(genero)
            for ruta in sorted(p for p in carpeta.glob("*") if p.suffix.lower() in EXTENSIONES):
                try:
                    esperar_si_quema()
                    medida_de_referencia(genero, ruta, guardadas, con_composicion, recalcular)
                    print(f"✓ {genero}/{ruta.name}", flush=True)
                except Exception as error:   # una pista rota no tumba la noche
                    print(f"✗ {genero}/{ruta.name}: {error}", flush=True)
                guardar_medidas(genero, guardadas)
        return 0
    if not argumentos:
        print(__doc__); return 2
    genero = argumentos[0]
    carpeta = RAIZ / "referencias" / genero
    referencias = sorted(p for p in carpeta.glob("*") if p.suffix.lower() in EXTENSIONES)
    guardadas = medidas_guardadas(genero)
    if not referencias and not guardadas["pistas"]:
        print(f"✗ sin referencias en {carpeta} (npm run referencias:bajar -- {genero})"); return 1
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    cabecera = f"{'':34s} " + " ".join(f"{c[:6]:>{len(f.format(0))+1}s}" for c, f, _ in COLUMNAS)
    print(f"FICHA · {genero} · dB relativos al total del audio\n{cabecera}")
    fichas, composiciones = {}, {}
    # Sin el audio (otro aparato, o referencias borradas) siguen valiendo los números guardados.
    if referencias:
        for ruta in referencias:
            entrada = medida_de_referencia(genero, ruta, guardadas, con_composicion, recalcular)
            fichas[ruta.name] = entrada["ficha"]
            if "composicion" in entrada: composiciones[ruta.name] = entrada["composicion"]
        guardar_medidas(genero, guardadas)
    else:
        for nombre, entrada in guardadas["pistas"].items():
            fichas[nombre] = entrada["ficha"]
            if "composicion" in entrada: composiciones[nombre] = entrada["composicion"]
    for nombre, datos in fichas.items():
        print(fila("ref " + Path(nombre).stem, datos))
    rangos = {c: (min(f[c] for f in fichas.values()), max(f[c] for f in fichas.values())) for c, _, _ in COLUMNAS}
    print(fila("— mediana de las referencias", {c: float(np.median([f[c] for f in fichas.values()])) for c, _, _ in COLUMNAS}))
    renders = {ruta: ficha(ruta) for ruta in argumentos[1:]}
    for ruta, datos in renders.items():
        print(fila(nombre_de_render(ruta), datos, rangos))
    matriz = np.array([f["octavas"] for f in fichas.values()])
    print(f"\nPOR OCTAVAS · dB de la energía total que cae en cada octava\n{'Hz':34s} "
          + " ".join(f"{c:>7d}" for c in CENTROS_DE_OCTAVA))
    print(fila_de_octavas("— mediana de las referencias", np.median(matriz, axis=0)))
    print(fila_de_octavas("— mínimo", matriz.min(axis=0)))
    print(fila_de_octavas("— máximo", matriz.max(axis=0)))
    for ruta, datos in renders.items():
        print(fila_de_octavas(nombre_de_render(ruta), datos["octavas"], matriz.min(axis=0), matriz.max(axis=0)))
    if con_composicion:
        print(f"\nCOMPOSICIÓN · cómo está hecha (composicion.py; pesos = batería/bajo/resto en dB del total)\n{'':34s} "
              + " ".join(f"{c[:6]:>6s}" for c, _ in COLUMNAS_DE_COMPOSICION))
        for nombre, datos in composiciones.items():
            print(fila_de_composicion("ref " + Path(nombre).stem, datos))
        from composicion import composicion
        for ruta in argumentos[1:]:
            print(fila_de_composicion(nombre_de_render(ruta), composicion(ruta)))
        print("acorde = compases por acorde · raíces = notas distintas del bajo · rumble = grave en el hueco frente al golpe"
              " · sin bombo = % de compases · notas = a la vez en el resto · OJO: demucs se lleva parte del sub a la batería")
    if len(argumentos) > 1:
        print("◀ = fuera del rango de las referencias: dónde mirar primero, no un veredicto.")
    return 0

if __name__ == "__main__":
    sys.exit(main())
