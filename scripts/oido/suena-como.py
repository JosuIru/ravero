#!/usr/bin/env python3
"""
SUENA COMO ESTO (2026-10-08) — pones un tema y dice qué género y qué CARA del motor se le parecen.
============================================================================
El oído artificial (analizar.py) ya sabía decir a qué música REAL se parece un render del motor.
Esto le da la vuelta: a qué parte del MOTOR se parece una música real. Tres modos:

  motor    Indexa con CLAP las muestras del corpus (suena-como-corpus.js: una por cara, desde el
           segundo 40) → ~/.local/share/mesa-oido/suena-como/motor.jsonl. Al relanzar solo
           calcula lo nuevo (caché por ruta y fecha del WAV).
  tema     Un archivo de audio cualquiera (wav, mp3, webm… lo decodifica ffmpeg): toma hasta seis
           trozos de 10 s repartidos por el tema (sin el principio ni el final), los pasa por
           CLAP y los compara con cada cara. Además saca tempo y tonalidad con librosa.
           Devuelve las caras más parecidas con el enlace que abre el motor en ellas
           (index.html?g=…&cara=…&bpm=…&tono=…: EnlaceDeCancion arranca la primera canción a ese
           tempo y en esa tonalidad, o en su relativa si la escala de la cara es del otro modo).
  validar  LA VARA DE ESTA HERRAMIENTA, sin renderizar nada: las ~1.000 pistas de la Free Music
           Archive (con su género puesto por sus autores, vectores ya hechos en referencias/)
           pasan por el mismo emparejamiento. ¿Una pista de rock real cae en el rock del motor?
           Con CONTROL NEGATIVO: lo mismo con las etiquetas del motor barajadas. Si el acierto no
           se separa del barajado, la herramienta no sabe nada y lo dice.

TEMPO: la franja de BPM de cada cara (catalogo.json) penaliza un poco a las caras cuyo tempo no
casa con el del tema (contando la mitad y el doble: el detector se equivoca de octava a menudo).
Es una penalización pequeña y SIN CALIBRAR — el parecido lo decide CLAP; el tempo desempata.

Lo que NO hace: copiar el tema, ni su melodía ni sus acordes. Elige qué parte del motor arrancar.
El veredicto, como siempre, es del oído del usuario.

Uso (con el venv del oído):
  suena-como.py motor
  suena-como.py tema ~/pistas-ravero/algo.webm [--top 5] [--base http://localhost:8123/index.html] [--json]
  suena-como.py validar
"""
import argparse
import json
import os
import random
import subprocess
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))

RAIZ = Path(__file__).resolve().parents[2]
CARPETAS_DE_MUESTRAS = [RAIZ / "reportes" / "oido" / "wav" / "suena-como-corpus",
                        RAIZ / "reportes" / "oido" / "wav" / "catalogo-vs-real"]
ARCHIVO_CATALOGO = RAIZ / "reportes" / "oido" / "suena-como" / "catalogo.json"
CARPETA_DATOS = Path(os.path.expanduser("~/.local/share/mesa-oido/suena-como"))
ARCHIVO_MOTOR = CARPETA_DATOS / "motor.jsonl"
ARCHIVO_REFERENCIAS = Path(os.path.expanduser("~/.local/share/mesa-oido/referencias/vectores.jsonl"))
CENTROIDES_REFERENCIA = Path(os.path.expanduser("~/.local/share/mesa-oido/referencias/centroides.npz"))
BASE_POR_DEFECTO = "http://localhost:8123/index.html"

FRECUENCIA_CLAP = 48000
SEGUNDOS_POR_TROZO = 10
TROZOS_MAXIMOS = 6
# Principio y final fuera: intros y colas de silencio no dicen a qué suena el tema.
MARGEN_DEL_TEMA = 0.08
# Cuánto baja el parecido de una cara si su franja de tempo no casa con el tema. Del orden de la
# diferencia entre la 1.ª y la 3.ª cara en las primeras pruebas: desempata, no da la vuelta.
PENALIZACION_TEMPO = 0.02
HOLGURA_TEMPO_BPM = 4


# ── AUDIO ──────────────────────────────────────────────────────────────────────────────────────

def decodificar(ruta, frecuencia):
    """Cualquier formato que entienda ffmpeg → mono float32 a la frecuencia pedida."""
    proceso = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(ruta), "-ac", "1", "-ar", str(frecuencia), "-f", "f32le", "-"],
        capture_output=True, check=False)
    if proceso.returncode != 0 or not proceso.stdout:
        sys.exit(f"ffmpeg no pudo leer {ruta}: {proceso.stderr.decode(errors='replace')[-300:]}")
    return np.frombuffer(proceso.stdout, dtype=np.float32).copy()


def trozos_repartidos(audio):
    """Hasta TROZOS_MAXIMOS trozos de 10 s repartidos por el cuerpo del tema."""
    muestras_trozo = SEGUNDOS_POR_TROZO * FRECUENCIA_CLAP
    inicio = int(len(audio) * MARGEN_DEL_TEMA)
    fin = int(len(audio) * (1 - MARGEN_DEL_TEMA))
    cuerpo = audio[inicio:fin] if fin - inicio >= muestras_trozo else audio
    caben = max(1, len(cuerpo) // muestras_trozo)
    cuantos = min(TROZOS_MAXIMOS, caben)
    if cuantos == 1:
        return [cuerpo[:muestras_trozo]]
    paso = (len(cuerpo) - muestras_trozo) / (cuantos - 1)
    return [cuerpo[int(i * paso):int(i * paso) + muestras_trozo] for i in range(cuantos)]


def tempo_y_tonalidad(audio_48k):
    """Del tramo central (≤ 90 s): tempo de librosa y tonalidad por Krumhansl, con su claridad."""
    import librosa
    from analizar import tonalidades_candidatas
    mono = librosa.resample(audio_48k, orig_sr=FRECUENCIA_CLAP, target_sr=22050)
    centro = len(mono) // 2
    mitad_ventana = 45 * 22050
    tramo = mono[max(0, centro - mitad_ventana):centro + mitad_ventana]
    envolvente = librosa.onset.onset_strength(y=tramo, sr=22050)
    tempo, _ = librosa.beat.beat_track(onset_envelope=envolvente, sr=22050)
    croma = librosa.feature.chroma_cqt(y=tramo, sr=22050, hop_length=2048)
    candidatos = tonalidades_candidatas(croma.mean(axis=1))
    return {
        "tempo": round(float(np.atleast_1d(tempo)[0]), 1),
        "tonalidad": candidatos[0][1],
        "claridad_tonal": round(float(candidatos[0][0] - candidatos[1][0]), 3),
    }


# ── ÍNDICE DEL MOTOR ───────────────────────────────────────────────────────────────────────────

def muestra_limpia(informe):
    """Solo renders del motor tal cual: sin knobs, sin pista sola, sin cambios de instrumento."""
    overrides = {clave: valor for clave, valor in (informe.get("overrides") or {}).items() if clave != "__forceSongRecipe"}
    if overrides or informe.get("pistaSola") or informe.get("cambios") or informe.get("trasCargar"):
        return False
    if not informe.get("cara") or informe.get("descartada") or informe.get("recorteFallido"):
        return False
    # Si el export compuso OTRO género, el WAV no es de este (los virtuales se componen como su padre).
    compuesto = informe.get("generoCompuesto")
    padre = {"sueno": "ingravidez", "orbita": "ingravidez", "palimpsesto-hard": "palimpsesto"}.get(informe.get("generoPedido"))
    if compuesto and compuesto not in ("?", informe.get("generoPedido"), padre):
        return False
    return not informe.get("caraPedida") or informe["caraPedida"] == informe["cara"]


def leer_indice_motor():
    if not ARCHIVO_MOTOR.exists():
        return []
    return [json.loads(linea) for linea in ARCHIVO_MOTOR.read_text().splitlines() if linea.strip()]


def indexar_motor():
    from analizar import OidoClap
    CARPETA_DATOS.mkdir(parents=True, exist_ok=True)
    hechos = {(registro["ruta"], registro["fecha"]) for registro in leer_indice_motor()}
    pendientes = []
    for carpeta in CARPETAS_DE_MUESTRAS:
        if not carpeta.exists():
            continue
        for informe_json in sorted(carpeta.glob("*.json")):
            wav = informe_json.with_suffix(".wav")
            if not wav.exists():
                continue
            informe = json.loads(informe_json.read_text())
            if not muestra_limpia(informe):
                continue
            clave = (str(wav.relative_to(RAIZ)), int(wav.stat().st_mtime))
            if clave not in hechos:
                pendientes.append((wav, informe, clave))
    print(f"  {len(hechos)} muestras ya indexadas · {len(pendientes)} por indexar", flush=True)
    if not pendientes:
        return
    oido = OidoClap()
    with ARCHIVO_MOTOR.open("a") as salida:
        for numero, (wav, informe, (ruta, fecha)) in enumerate(pendientes, 1):
            vector = oido.embedding_audio(str(wav)).detach().numpy()
            salida.write(json.dumps({
                "ruta": ruta, "fecha": fecha, "genero": informe["generoPedido"], "cara": informe["cara"],
                "bpm": informe.get("bpm"), "vector": [round(float(v), 6) for v in vector],
            }) + "\n")
            salida.flush()
            print(f"  [{numero}/{len(pendientes)}] {informe['generoPedido']}/{informe['cara']}", flush=True)


def caras_del_motor():
    """{(género, cara): vector medio normalizado} — la última muestra de cada ruta manda."""
    por_ruta = {}
    for registro in leer_indice_motor():
        por_ruta[registro["ruta"]] = registro
    vectores = defaultdict(list)
    for registro in por_ruta.values():
        vectores[(registro["genero"], registro["cara"])].append(np.array(registro["vector"]))
    caras = {}
    for clave, lista in vectores.items():
        media = np.mean(lista, axis=0)
        caras[clave] = media / np.linalg.norm(media)
    return caras


def franjas_de_tempo():
    if not ARCHIVO_CATALOGO.exists():
        return {}
    catalogo = json.loads(ARCHIVO_CATALOGO.read_text())["generos"]
    return {(genero, entrada["cara"]): entrada.get("bpm") for genero, caras in catalogo.items() for entrada in caras}


def casa_el_tempo(tempo, franja):
    """¿El tempo del tema (o su mitad o su doble) cae en la franja de la cara? None si no se sabe."""
    if not tempo or not franja:
        return None
    desde, hasta = franja[0] - HOLGURA_TEMPO_BPM, franja[1] + HOLGURA_TEMPO_BPM
    return any(desde <= candidato <= hasta for candidato in (tempo, tempo / 2, tempo * 2))


NOMBRE_EN_BEMOLES = {"C": "C", "C#": "Db", "D": "D", "D#": "Eb", "E": "E", "F": "F", "F#": "Gb", "G": "G",
                     "G#": "Ab", "A": "A", "A#": "Bb", "B": "B"}


def tono_para_enlace(tonalidad):
    """"C# menor" → "Dbm" (el enlace lo lee EnlaceDeCancion; con bemoles no hay que escapar el #)."""
    nota, modo = tonalidad.split()
    return NOMBRE_EN_BEMOLES[nota] + ("m" if modo == "menor" else "")


def tempo_para_la_cara(tempo, franja):
    """El tempo del tema, a la octava (mitad, doble) más cercana a la franja de la cara: el detector
    se equivoca de octava a menudo y un techno a 68 BPM no es lo que suena."""
    if not tempo:
        return None
    candidatos = [tempo, tempo / 2, tempo * 2]
    if not franja:
        return round(tempo)
    centro = (franja[0] + franja[1]) / 2
    return round(min(candidatos, key=lambda candidato: abs(candidato - centro)))


def enlace_de_la_cara(base, genero, cara, tempo, tonalidad, franja):
    partes = [f"g={genero}", f"cara={cara}"]
    bpm = tempo_para_la_cara(tempo, franja)
    if bpm:
        partes.append(f"bpm={bpm}")
    if tonalidad:
        partes.append(f"tono={tono_para_enlace(tonalidad)}")
    return f"{base}?" + "&".join(partes)


def ordenar_caras(vector, caras, tempo=None, franjas=None):
    """[(puntuación, coseno, género, cara, casa_tempo), …] de más a menos parecida."""
    claves = list(caras.keys())
    matriz = np.stack([caras[clave] for clave in claves])
    cosenos = matriz @ vector
    resultado = []
    for clave, coseno in zip(claves, cosenos):
        casa = casa_el_tempo(tempo, (franjas or {}).get(clave))
        puntuacion = float(coseno) - (PENALIZACION_TEMPO if casa is False else 0.0)
        resultado.append((puntuacion, float(coseno), clave[0], clave[1], casa))
    resultado.sort(reverse=True)
    return resultado


def generos_en_orden(caras_ordenadas):
    """Cada género con su mejor cara, en orden."""
    vistos = {}
    for puntuacion, _, genero, cara, _ in caras_ordenadas:
        if genero not in vistos:
            vistos[genero] = (puntuacion, cara)
    return sorted(((puntuacion, genero, cara) for genero, (puntuacion, cara) in vistos.items()), reverse=True)


def leer_referencias():
    if not ARCHIVO_REFERENCIAS.exists():
        return []
    return [json.loads(linea) for linea in ARCHIVO_REFERENCIAS.read_text().splitlines() if linea.strip()]


# ── TEMA ───────────────────────────────────────────────────────────────────────────────────────

_oido_cargado = None


def oido_clap():
    """El modelo pesa ~800 MB: uno por proceso aunque se pasen varios temas."""
    global _oido_cargado
    if _oido_cargado is None:
        from analizar import OidoClap
        _oido_cargado = OidoClap()
    return _oido_cargado


def escuchar_tema(ruta, cuantas, base, como_json):
    caras = caras_del_motor()
    if not caras:
        sys.exit("No hay muestras del motor indexadas: suena-como.py motor (y antes suena-como-corpus.js).")
    audio = decodificar(ruta, FRECUENCIA_CLAP)
    if len(audio) < 3 * FRECUENCIA_CLAP:
        sys.exit("El tema dura menos de 3 s: no hay nada que escuchar.")
    vector = oido_clap().embedding_de_trozos(trozos_repartidos(audio)).detach().numpy()
    senal = tempo_y_tonalidad(audio)
    franjas = franjas_de_tempo()
    ordenadas = ordenar_caras(vector, caras, senal["tempo"], franjas)

    # ¿CUÁNTO se parece? Un coseno suelto no dice nada; se compara con lo que sacan las pistas
    # REALES de la FMA contra el motor (su mejor cara). Percentil alto = el motor tiene algo de
    # verdad parecido a esto; bajo = lo más parecido que hay, pero lejos.
    mejores_de_la_fma = [float(np.max(np.stack(list(caras.values())) @ np.array(registro["vector"])))
                         for registro in leer_referencias()]
    # El mejor COSENO (sin la penalización de tempo), igual que lo que se mide en cada pista FMA.
    mejor_coseno = max(coseno for _, coseno, _, _, _ in ordenadas)
    percentil = (round(100 * float(np.mean(np.array(mejores_de_la_fma) <= mejor_coseno)))
                 if mejores_de_la_fma else None)

    vecinos_reales = []
    if CENTROIDES_REFERENCIA.exists():
        centroides = np.load(CENTROIDES_REFERENCIA)
        # breakbeat fuera: con 5 pistas sale primero para todo lo electrónico (OIDO-ARTIFICIAL.md).
        vecinos_reales = sorted(((float(centroides[nombre] @ vector), nombre) for nombre in centroides.files
                                 if nombre != "breakbeat"), reverse=True)[:3]

    resultado = {
        "tema": str(ruta),
        "segundos": round(len(audio) / FRECUENCIA_CLAP, 1),
        **senal,
        "percentil_de_parecido": percentil,
        "caras": [{"genero": genero, "cara": cara, "parecido": round(coseno, 3), "puntuacion": round(puntuacion, 3),
                   "tempo_casa": casa,
                   "enlace": enlace_de_la_cara(base, genero, cara, senal["tempo"], senal["tonalidad"], franjas.get((genero, cara)))}
                  for puntuacion, coseno, genero, cara, casa in ordenadas[:cuantas]],
        "generos": [{"genero": genero, "cara": cara, "puntuacion": round(puntuacion, 3)}
                    for puntuacion, genero, cara in generos_en_orden(ordenadas)[:cuantas]],
        "parecido_a_musica_real": [{"genero": nombre, "parecido": round(coseno, 3)} for coseno, nombre in vecinos_reales],
        "caras_con_muestra": len(caras),
    }
    if como_json:
        print(json.dumps(resultado, indent=2, ensure_ascii=False))
        return
    print(f"\n  SUENA COMO · {Path(ruta).name}  ({resultado['segundos']} s)")
    print(f"  tempo ≈ {senal['tempo']} BPM · {senal['tonalidad']} (claridad {senal['claridad_tonal']})")
    if percentil is not None:
        lectura = "se parece de verdad" if percentil >= 60 else ("se parece a medias" if percentil >= 25 else "lo más cercano, pero LEJOS")
        print(f"  parecido: percentil {percentil} frente a las pistas reales de la FMA → {lectura}")
    print("\n  caras más parecidas:")
    for entrada in resultado["caras"]:
        marca_tempo = {True: "tempo ✓", False: "tempo ✗", None: "       "}[entrada["tempo_casa"]]
        print(f"    {entrada['puntuacion']:.3f}  {marca_tempo}  {entrada['genero']}/{entrada['cara']}")
    print(f"\n  ▶ {resultado['caras'][0]['enlace']}")
    print("\n  por género: " + " · ".join(f"{entrada['genero']} ({entrada['cara']})" for entrada in resultado["generos"]))
    if vecinos_reales:
        print("  música real más parecida (FMA): " + " · ".join(f"{nombre} {coseno:.2f}" for coseno, nombre in vecinos_reales))
    print(f"\n  ({len(caras)} caras con muestra en el motor; las que no tienen no pueden salir)\n")


# ── VALIDAR ────────────────────────────────────────────────────────────────────────────────────

def validar():
    caras = caras_del_motor()
    referencias = leer_referencias()
    generos_del_motor = {genero for genero, _ in caras}
    evaluables = [registro for registro in referencias if registro["referencia"] in generos_del_motor]
    if not caras or not evaluables:
        sys.exit("Sin muestras del motor o sin pistas FMA de géneros que el motor tenga.")

    # DOS CIFRAS (2026-10-11): la de siempre compite con TODAS las caras, también las de géneros que la FMA no
    # tiene (world, trap, chillout…) y que no se pueden comprobar — cada cara nueva de esos géneros bajaba el
    # acierto (14 → 11 → 7 % con 29 → 69 → 88 caras) sin que la herramienta empeorase: con solo los géneros de
    # la FMA compitiendo daba 12 %. Se dan las dos, y quién se lleva los temas que no son suyos.
    def aciertos(etiqueta_de_cara, solo_comprobables=False):
        claves = [clave for clave in caras if not solo_comprobables or clave[0] in generos_comprobables]
        matriz = np.stack([caras[clave] for clave in claves])
        primero = tres = 0
        por_genero = defaultdict(lambda: [0, 0])
        for registro in evaluables:
            cosenos = matriz @ np.array(registro["vector"])
            orden_generos = []
            for indice in np.argsort(-cosenos):
                genero = etiqueta_de_cara[claves[indice]]
                if genero not in orden_generos:
                    orden_generos.append(genero)
                if len(orden_generos) == 3:
                    break
            acierta = orden_generos[0] == registro["referencia"]
            primero += acierta
            tres += registro["referencia"] in orden_generos
            por_genero[registro["referencia"]][0] += acierta
            por_genero[registro["referencia"]][1] += 1
        return primero / len(evaluables), tres / len(evaluables), por_genero

    generos_comprobables = {registro["referencia"] for registro in referencias}
    reales = {clave: clave[0] for clave in caras}
    acierto_1, acierto_3, por_genero = aciertos(reales)
    cerrado_1, cerrado_3, _ = aciertos(reales, solo_comprobables=True)
    claves_todas = list(caras.keys())
    matriz_todas = np.stack([caras[clave] for clave in claves_todas])
    ladronas = defaultdict(int)
    for registro in evaluables:
        cara = claves_todas[int(np.argmax(matriz_todas @ np.array(registro["vector"])))]
        if cara[0] != registro["referencia"]:
            ladronas[cara] += 1

    # CONTROL NEGATIVO: las mismas caras con los géneros barajados (10 barajadas). Si la vara mide
    # algo, el acierto real tiene que quedar muy por encima de esto.
    azar = random.Random(7)
    barajados_1, barajados_3 = [], []
    for _ in range(10):
        generos = [clave[0] for clave in caras]
        azar.shuffle(generos)
        uno, tres_, _ = aciertos(dict(zip(caras.keys(), generos)))
        barajados_1.append(uno)
        barajados_3.append(tres_)

    print(f"\n  SUENA COMO · validación contra {len(evaluables)} pistas reales de la FMA "
          f"({len(generos_del_motor & {r['referencia'] for r in evaluables})} géneros en común, "
          f"{len(caras)} caras con muestra)")
    print(f"  acierta el género: 1.º {acierto_1:.0%} · entre los 3 primeros {acierto_3:.0%}")
    print(f"  solo con los géneros que la FMA tiene compitiendo: 1.º {cerrado_1:.0%} · 3 primeros {cerrado_3:.0%}")
    print(f"  control (géneros barajados): 1.º {np.mean(barajados_1):.0%} (máx {max(barajados_1):.0%}) · "
          f"3 primeros {np.mean(barajados_3):.0%} (máx {max(barajados_3):.0%})")
    veredicto = "SEPARA del azar" if acierto_1 > 2 * max(barajados_1) else "NO se separa bien del azar"
    print(f"  → {veredicto}")
    print("  caras que más temas ajenos se llevan: " + ", ".join(
        f"{genero}/{cara} {veces}{'' if genero in generos_comprobables else ' (sin FMA)'}"
        for (genero, cara), veces in sorted(ladronas.items(), key=lambda par: -par[1])[:6]))
    print("\n  por género (acierta / pistas):")
    for genero, (bien, total) in sorted(por_genero.items(), key=lambda par: -par[1][0] / par[1][1]):
        print(f"    {genero:14s} {bien:3d}/{total:<3d} {'█' * round(10 * bien / total)}")
    print()


def main():
    analizador = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    analizador.add_argument("modo", choices=["motor", "tema", "validar"])
    analizador.add_argument("rutas", nargs="*")
    analizador.add_argument("--top", type=int, default=5)
    analizador.add_argument("--base", default=BASE_POR_DEFECTO)
    analizador.add_argument("--json", action="store_true")
    argumentos = analizador.parse_args()
    if argumentos.modo == "motor":
        indexar_motor()
    elif argumentos.modo == "validar":
        validar()
    else:
        if not argumentos.rutas:
            sys.exit("tema: falta el archivo de audio")
        for ruta in argumentos.rutas:
            escuchar_tema(ruta, argumentos.top, argumentos.base, argumentos.json)


if __name__ == "__main__":
    main()
