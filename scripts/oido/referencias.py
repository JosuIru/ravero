#!/usr/bin/env python3
"""
OÍDO ARTIFICIAL — paso 3: construir referencias de música REAL.
============================================================================
Centroides CLAP por género a partir de la Free Music Archive (FMA large en
Hugging Face, benjamin-paine/free-music-archive-large): clips de 30 s de música
publicada, con licencia Creative Commons y géneros etiquetados por sus autores.

Por qué FMA y no éxitos comerciales: se puede analizar sin pisar derechos y
cada pista trae su licencia. Contrapartida conocida: es música independiente,
no el top 40 — el centroide dice "a qué suena un house real cualquiera", no "a
qué suena un número uno". Se eligen las pistas MÁS ESCUCHADAS de cada género
para acercarse a lo mejor producido. FMA no tiene etiqueta de trance.

No se descarga el dataset (≈90 GB, y los parquets vienen ordenados, no
barajados: el primero es casi todo rock). DuckDB lee por HTTP solo las columnas
y grupos de filas que hacen falta. Se guardan VECTORES, nunca el audio.

Velocidad (la primera versión tardó >1 h 30 sin decir por dónde iba y lo perdía
todo si se cortaba): las descargas van en paralelo (un hilo por parquet), cada
vector se apunta en vectores.jsonl nada más calcularse (al relanzar se salta lo
hecho) y se imprime el progreso n/total.

Uso:
  referencias.py indexar                  # géneros+escuchas de las 105k pistas (~1 min)
  referencias.py construir [--por-genero 20] [--hilos 6]
  referencias.py centroides               # solo recalcula centroides desde vectores.jsonl
  referencias.py audio [--generos house,jazz] [--por-genero 3]
                                          # (2026-10-20) SÍ baja audio: clips de 30 s a referencias/<genero>/
                                          # para la ronda ciega y `npm run comparar`; ver bajar_audio()
Salida: ~/.local/share/mesa-oido/referencias/{indice.parquet,vectores.jsonl,centroides.npz,pistas.json}
"""
import argparse
import io
import json
import os
import queue
import re
import sys
import threading
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))

CARPETA_REFERENCIAS = Path(os.path.expanduser("~/.local/share/mesa-oido/referencias"))
ARCHIVO_VECTORES = CARPETA_REFERENCIAS / "vectores.jsonl"
PATRON_REMOTO = "hf://datasets/benjamin-paine/free-music-archive-large/data/train-*-of-00171.parquet"
PLANTILLA_ARCHIVO = "hf://datasets/benjamin-paine/free-music-archive-large/data/train-{:05d}-of-00171.parquet"

# Nombre de género FMA → clave de referencia (las del motor cuando existe equivalente).
GENEROS_A_REFERENCIA = {
    "House": "house", "Techno": "techno", "Ambient Electronic": "ambient", "Drum & Bass": "drumandbass",
    "Dubstep": "dubstep", "Synth Pop": "synthpop", "Chiptune": "chiptune", "Hip-Hop Beats": "hiphop",
    "Jazz": "jazz", "Rock": "rock", "Pop": "pop", "Salsa": "salsa", "Reggae - Dub": "reggae",
    "Flamenco": "flamenco", "Celtic": "celtic", "Middle East": "arabic", "Classical": "classical",
    "Soul-RnB": "soul", "Blues": "blues", "Funk": "funk", "Industrial": "industrial", "IDM": "idm",
    "Downtempo": "downtempo", "Disco": "disco", "Breakbeat": "breakbeat", "Trip-Hop": "triphop",
    "Balkan": "balkan", "Tango": "tango", "New Age": "newage", "Metal": "metal", "Lo-Fi": "lofi",
    # Familia rock completa (2026-09-29, "las guitarras no tienen mucho sonido de género"): solo había
    # Rock y Metal. Loud-Rock es la etiqueta de FMA para el hard rock.
    "Punk": "punk", "Loud-Rock": "hardrock", "Garage": "garage",
}


def conexion_duckdb():
    import duckdb
    conexion = duckdb.connect()
    conexion.sql("INSTALL httpfs; LOAD httpfs; SET enable_progress_bar=false;")
    return conexion


def nombres_de_genero(conexion):
    """Los géneros vienen como ids de ClassLabel; los nombres viven en la metadata de HF."""
    fila = conexion.sql(
        f"SELECT value FROM parquet_kv_metadata('{PLANTILLA_ARCHIVO.format(0)}') WHERE key='huggingface'"
    ).fetchone()
    informacion = json.loads(fila[0])
    return informacion["info"]["features"]["genres"]["feature"]["names"]


def indexar():
    conexion = conexion_duckdb()
    CARPETA_REFERENCIAS.mkdir(parents=True, exist_ok=True)
    destino = CARPETA_REFERENCIAS / "indice.parquet"
    conexion.sql(f"""
        COPY (SELECT filename, file_row_number, genres, listens, title, artist, license, url
              FROM read_parquet('{PATRON_REMOTO}', filename=true, file_row_number=true))
        TO '{destino}' (FORMAT parquet)
    """)
    (CARPETA_REFERENCIAS / "generos.json").write_text(json.dumps(nombres_de_genero(conexion)))
    print(conexion.sql(f"SELECT count(*) AS pistas FROM '{destino}'").fetchall())


def pistas_elegidas(maximo_por_genero):
    """Las más escuchadas de cada género; una pista cuenta para UN solo género (el primero que la pida)."""
    conexion = conexion_duckdb()
    nombres = json.loads((CARPETA_REFERENCIAS / "generos.json").read_text())
    indice = CARPETA_REFERENCIAS / "indice.parquet"
    elegidas_por_archivo = defaultdict(dict)   # archivo → {fila: (referencia, título, artista, licencia)}
    ya_elegidas = set()
    for nombre_fma, referencia in GENEROS_A_REFERENCIA.items():
        identificador = nombres.index(nombre_fma)
        filas = conexion.sql(f"""
            SELECT filename, file_row_number, title, artist, license FROM '{indice}'
            WHERE list_contains(genres, {identificador}) ORDER BY listens DESC LIMIT {maximo_por_genero}
        """).fetchall()
        for archivo, numero_fila, titulo, artista, licencia in filas:
            if (archivo, numero_fila) in ya_elegidas:
                continue
            ya_elegidas.add((archivo, numero_fila))
            elegidas_por_archivo[archivo][numero_fila] = (referencia, titulo, artista, licencia)
    return elegidas_por_archivo


def leer_vectores_hechos():
    hechos = {}
    if ARCHIVO_VECTORES.exists():
        for linea in ARCHIVO_VECTORES.read_text().splitlines():
            try:
                registro = json.loads(linea)
                hechos[(registro["archivo"], registro["fila"])] = registro
            except (json.JSONDecodeError, KeyError):
                continue   # línea a medias de un corte: se rehace
    return hechos


def construir(maximo_por_genero, hilos):
    import soundfile
    from analizar import OidoClap

    CARPETA_REFERENCIAS.mkdir(parents=True, exist_ok=True)
    elegidas_por_archivo = pistas_elegidas(maximo_por_genero)
    hechos = leer_vectores_hechos()
    pendientes_por_archivo = {
        archivo: {fila: datos for fila, datos in filas.items() if (archivo, fila) not in hechos}
        for archivo, filas in elegidas_por_archivo.items()
    }
    pendientes_por_archivo = {archivo: filas for archivo, filas in pendientes_por_archivo.items() if filas}
    total = sum(len(filas) for filas in elegidas_por_archivo.values())
    pendientes = sum(len(filas) for filas in pendientes_por_archivo.values())
    print(f"{total} pistas elegidas · {total - pendientes} ya hechas · {pendientes} por hacer · "
          f"{len(pendientes_por_archivo)} parquets · {hilos} hilos de descarga", flush=True)

    # Productores: un hilo por parquet trae los bytes de audio. CLAP (consumidor) en el hilo
    # principal: torch ya usa varios núcleos y dos modelos a la vez solo se pisarían.
    cola_audio = queue.Queue(maxsize=hilos * 4)
    FIN = object()

    def descargar(archivo, filas):
        try:
            conexion = conexion_duckdb()
            lista_filas = ",".join(str(numero) for numero in filas)
            for numero_fila, audio in conexion.sql(f"""
                SELECT file_row_number, audio FROM read_parquet('{archivo}', file_row_number=true)
                WHERE file_row_number IN ({lista_filas})
            """).fetchall():
                cola_audio.put((archivo, numero_fila, filas[numero_fila], audio["bytes"]))
        except Exception as error:
            print(f"  ✗ descarga {archivo}: {error}", file=sys.stderr, flush=True)

    def lanzar_descargas():
        with ThreadPoolExecutor(max_workers=hilos) as ejecutor:
            for archivo, filas in pendientes_por_archivo.items():
                ejecutor.submit(descargar, archivo, filas)
        cola_audio.put(FIN)

    threading.Thread(target=lanzar_descargas, daemon=True).start()

    oido = OidoClap()
    temporal = CARPETA_REFERENCIAS / "clip-temporal.wav"
    hechas_ahora = 0
    with ARCHIVO_VECTORES.open("a") as salida:
        while True:
            elemento = cola_audio.get()
            if elemento is FIN:
                break
            archivo, numero_fila, (referencia, titulo, artista, licencia), datos_audio = elemento
            try:
                muestras, frecuencia = soundfile.read(io.BytesIO(datos_audio))
                soundfile.write(temporal, muestras, frecuencia)
                _, vector = oido.describir(str(temporal))
            except Exception as error:  # clip corrupto o formato raro: se salta
                print(f"  ✗ {titulo}: {error}", file=sys.stderr, flush=True)
                continue
            salida.write(json.dumps({
                "archivo": archivo, "fila": numero_fila, "referencia": referencia, "titulo": titulo,
                "artista": artista, "licencia": licencia, "vector": [round(float(v), 6) for v in vector],
            }, ensure_ascii=False) + "\n")
            salida.flush()
            hechas_ahora += 1
            print(f"  [{total - pendientes + hechas_ahora}/{total}] {referencia:12s} {artista} — {titulo}", flush=True)
    if temporal.exists():
        temporal.unlink()
    calcular_centroides()


def calcular_centroides():
    vectores_por_referencia = defaultdict(list)
    procedencia = defaultdict(list)
    for registro in leer_vectores_hechos().values():
        vectores_por_referencia[registro["referencia"]].append(np.array(registro["vector"]))
        procedencia[registro["referencia"]].append(
            {"artista": registro["artista"], "titulo": registro["titulo"], "licencia": registro["licencia"]})
    centroides = {}
    for referencia, vectores in vectores_por_referencia.items():
        if len(vectores) < 5:
            continue  # con menos de 5 pistas el centroide es la cara de una sola canción
        centroide = np.mean(vectores, axis=0)
        centroides[referencia] = centroide / np.linalg.norm(centroide)
    np.savez(CARPETA_REFERENCIAS / "centroides.npz", **centroides)
    (CARPETA_REFERENCIAS / "pistas.json").write_text(json.dumps(procedencia, indent=2, ensure_ascii=False))
    print(json.dumps({referencia: len(v) for referencia, v in vectores_por_referencia.items()}, indent=2))


def validar():
    """
    ¿VALE PARA ALGO ESTE ARMARIO DE REFERENCIAS? (2026-09-14)

    Una referencia que nadie ha validado es una opinión con formato de dato. Esto la
    somete a la prueba honesta: dejar fuera una pista real, reconstruir los centroides
    sin ella y ver si la reconoce su propio género (leave-one-out). Si un centroide no
    sabe reconocer la música de la que salió, no puede juzgar la nuestra.

    Lo medido el 2026-09-14 sobre las 500 pistas de FMA (31 géneros, azar 3,2 %):
    acierto 38,8 % y top-3 62,6 %. O sea: 12 veces mejor que el azar, pero falla 6 de
    cada 10. Sirve como AVISO DE DERIVA ("esto se parece más a disco que a house", que
    es como cazó un ambient que sonó a drum & bass), NO como juez de género.

    Y la curva por número de pistas, con la tarea fija en los 19 géneros que llegan a 17
    pistas: 4 -> 31,1 % (±6,9, inestable), 6 -> 41,1, 8 -> 42,6, 12 -> 44,6, 17 -> 47,4.
    Por debajo de 8 pistas el centroide es la cara de dos canciones; de 8 en adelante la
    curva se aplana, así que traer MUCHA más música sube poco el acierto — lo que de
    verdad falta es COBERTURA (géneros sin ninguna referencia), no más pistas de los que
    ya están.
    """
    vectores_por_referencia = defaultdict(list)
    for registro in leer_vectores_hechos().values():
        vector = np.array(registro["vector"], dtype=np.float32)
        norma = np.linalg.norm(vector)
        if norma:
            vectores_por_referencia[registro["referencia"]].append(vector / norma)
    generos = sorted(vectores_por_referencia)
    if len(generos) < 2:
        print("hacen falta al menos 2 géneros con vectores")
        return
    todas = [(genero, vector) for genero in generos for vector in vectores_por_referencia[genero]]
    aciertos = enTresPrimeros = total = 0
    confusiones = defaultdict(int)
    for indice, (genero, vector) in enumerate(todas):
        puntuacion = {}
        for candidato in generos:
            otras = [w for j, (h, w) in enumerate(todas) if h == candidato and j != indice]
            if not otras:
                continue
            media = np.mean(otras, axis=0)
            puntuacion[candidato] = float(vector @ (media / np.linalg.norm(media)))
        orden = sorted(puntuacion, key=lambda g: -puntuacion[g])
        total += 1
        aciertos += orden[0] == genero
        enTresPrimeros += genero in orden[:3]
        if orden[0] != genero:
            confusiones[(genero, orden[0])] += 1

    print(f"\nVALIDACIÓN DE REFERENCIAS — {len(generos)} géneros · {total} pistas reales")
    print(f"  acierto      {100 * aciertos / total:5.1f} %   (azar {100 / len(generos):.1f} %)")
    print(f"  top-3        {100 * enTresPrimeros / total:5.1f} %")
    print("\n  pistas por género (menos de 8 = centroide inestable):")
    for genero in generos:
        cuantas = len(vectores_por_referencia[genero])
        print(f"    {genero:14s} {cuantas:3d}{'   ← flojo' if cuantas < 8 else ''}")
    if confusiones:
        print("\n  se confunde sobre todo:")
        for (verdadero, dicho), veces in sorted(confusiones.items(), key=lambda kv: -kv[1])[:10]:
            print(f"    {verdadero:12s} -> {dicho:12s} {veces}")
    print("\n  Esta capa es un AVISO DE DERIVA, no un juez de género: úsala para ver si un")
    print("  render se aleja de su familia, no para afirmar a qué suena.")


# Licencias que se pueden usar sin pedir nada más que el crédito (y CC0, ni eso): se prefieren. Las demás
# (NC, ND…) valen para escuchar en privado, que es lo único que se hace aquí, pero van detrás.
LICENCIAS_LIBRES = ("CC0", "CC-BY 1", "CC-BY 2", "CC-BY 3", "CC-BY 4", "CC-BY-SA", "Free Art License")
GENEROS_DEL_SNAPSHOT = "ambient,celtic,classical,flamenco,funk,hiphop,house,jazz,pop,rock,soul,techno"


def nombres_de_licencia(conexion):
    fila = conexion.sql(
        f"SELECT value FROM parquet_kv_metadata('{PLANTILLA_ARCHIVO.format(0)}') WHERE key='huggingface'"
    ).fetchone()
    return json.loads(fila[0])["info"]["features"]["license"]["names"]


def bajar_audio(generos_pedidos, maximo_por_genero):
    """
    AUDIO REAL PARA LA RONDA CIEGA (2026-10-20). Lo de arriba guarda vectores; la ronda ciega y `npm run comparar`
    necesitan OÍR, y referencias/<genero>/ estaba vacía. Para cada género del motor, los clips más escuchados de la
    FMA (30 s), libres primero; quedan en referencias/<genero>/ (gitignorado: no se versionan ni se despliegan) con
    un CREDITOS.md al lado — CC-BY obliga a citar si algún día salen de esta máquina.
    """
    conexion = conexion_duckdb()
    licencias = nombres_de_licencia(conexion)
    indices_libres = [indice for indice, nombre in enumerate(licencias) if nombre.startswith(LICENCIAS_LIBRES)]
    indice = CARPETA_REFERENCIAS / "indice.parquet"
    if not indice.exists():
        sys.exit("falta el índice: referencias.py indexar (~1 min)")
    nombres = json.loads((CARPETA_REFERENCIAS / "generos.json").read_text())
    referencia_a_fma = defaultdict(list)
    for nombre_fma, referencia in GENEROS_A_REFERENCIA.items():
        referencia_a_fma[referencia].append(nombre_fma)
    raiz = Path(__file__).resolve().parents[2]
    # Lo ya bajado en OTRAS carpetas cuenta (se puede pedir un género suelto y no debe repetir el de otro).
    temas_ya_usados = set()
    for creditos_previos in (raiz / "referencias").glob("*/CREDITOS-FMA.md"):
        if creditos_previos.parent.name in generos_pedidos:
            continue
        for linea in creditos_previos.read_text(encoding="utf-8").splitlines():
            encontrado = re.match(r"- `[^`]+`: «(.*)» de (.*) — .* — ", linea)
            if encontrado:
                temas_ya_usados.add(f"{encontrado.group(2)}|{encontrado.group(1)}".lower())

    for genero in generos_pedidos:
        if genero not in referencia_a_fma:
            print(f"  ✗ {genero}: la FMA no tiene ese género (sin trance/goa; hay que grabarlo: npm run grabar)")
            continue
        identificadores = [nombres.index(nombre) for nombre in referencia_a_fma[genero]]
        condicion = " OR ".join(f"list_contains(genres, {identificador})" for identificador in identificadores)
        filas = conexion.sql(f"""
            SELECT filename, file_row_number, title, artist, license, url FROM '{indice}'
            WHERE ({condicion})
            ORDER BY (license IN ({",".join(map(str, indices_libres))})) DESC, (len(genres) <= 2) DESC, listens DESC
            LIMIT {maximo_por_genero * 15}
        """).fetchall()
        # Un clip por artista: los más escuchados de un género suelen ser cinco temas del mismo disco, y una ronda
        # ciega con un solo artista mide a ese artista, no al género. Las etiquetas de la FMA las pone el autor y
        # son flojas («Dubstep» etiquetado house): lo que no sea del género, se borra a mano y se vuelve a pedir.
        # Y un tema, un género: el autor etiqueta con varios («Suck City» salía en pop y en rock), así que se prefieren
        # los de ≤2 etiquetas y un tema ya usado en otro género no se repite.
        artistas_vistos = set()
        # El mismo tema puede estar dos veces con enlaces distintos (disco y single): la clave es artista+título.
        filas = [fila for fila in filas if f"{fila[3]}|{fila[2]}".lower() not in temas_ya_usados
                 and not (fila[3] in artistas_vistos or artistas_vistos.add(fila[3]))]
        filas = filas[:maximo_por_genero]
        temas_ya_usados.update(f"{fila[3]}|{fila[2]}".lower() for fila in filas)
        carpeta = raiz / "referencias" / genero
        carpeta.mkdir(parents=True, exist_ok=True)
        creditos = []
        for archivo, numero_fila, titulo, artista, licencia, enlace in filas:
            nombre_limpio = "".join(c if c.isalnum() else "-" for c in f"{artista}-{titulo}")[:60].strip("-")
            destino = carpeta / f"fma-{nombre_limpio}.mp3"
            if not destino.exists():
                audio = conexion.sql(f"""
                    SELECT audio FROM read_parquet('{archivo}', file_row_number=true) WHERE file_row_number = {numero_fila}
                """).fetchone()[0]
                destino.write_bytes(audio["bytes"])
            creditos.append(f"- `{destino.name}`: «{titulo}» de {artista} — {licencias[licencia]} — {enlace}")
            print(f"  {genero:10} {licencias[licencia]:16} {artista} — {titulo}", flush=True)
        (carpeta / "CREDITOS-FMA.md").write_text(
            "# Referencias de la Free Music Archive (clips de 30 s)\n\n" + "\n".join(creditos) + "\n", encoding="utf-8")


def main():
    analizador = argparse.ArgumentParser()
    analizador.add_argument("modo", choices=["indexar", "construir", "centroides", "validar", "audio"])
    analizador.add_argument("--por-genero", type=int, default=20)
    analizador.add_argument("--hilos", type=int, default=6)
    analizador.add_argument("--generos", default=GENEROS_DEL_SNAPSHOT)
    argumentos = analizador.parse_args()
    if argumentos.modo == "indexar":
        indexar()
    elif argumentos.modo == "construir":
        construir(argumentos.por_genero, argumentos.hilos)
    elif argumentos.modo == "audio":
        bajar_audio([genero.strip() for genero in argumentos.generos.split(",") if genero.strip()],
                    argumentos.por_genero if argumentos.por_genero != 20 else 3)
    elif argumentos.modo == "validar":
        validar()
    else:
        calcular_centroides()


if __name__ == "__main__":
    main()
