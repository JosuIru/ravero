#!/usr/bin/env python3
"""
ESCALAS CROMÁTICAS DE U IOWA → banco ready-lite + manifest (2026-09-16).

La University of Iowa MIS graba cada instrumento en escalas cromáticas nota a nota, a
pp/mf/ff, y publica UN archivo por tramo: `Horn.pp.Bb1B1.aiff` son todas las notas de
Bb1 a B1 seguidas, separadas por silencio. Sus condiciones son las más limpias que
existen ("may be downloaded and used for any projects, without restrictions"), y la
densidad es la que no tiene ninguna biblioteca CC0: 1 semitono por muestra y tres
dinámicas, frente a los 3-4,4 semitonos de VSCO-2.

Hay que trocearlas. Este script generaliza lo que ya hacían `build-violin-split.py` y
`build-cello-split.py` para un instrumento concreto:

  1. Lee el tramo del NOMBRE (`Bb1B1` → de Bb1 a B1) y calcula cuántas notas espera.
  2. Trocea por silencio, calibrando el umbral por archivo hasta que el número de
     segmentos cuadre con lo esperado. Si no cuadra, DESCARTA el archivo y lo dice —
     un tramo mal troceado mete notas equivocadas, que es peor que un hueco.
  3. Mide la afinación real de cada nota contra la nominal y descarta la que se desvíe
     más de medio tono (señal de que el troceo se desplazó).
  4. IDENTIDAD MEDIDA, NO CONTADA (2026-10-21). El troceo por cuenta (punto 2) daba por
     buena una ranura cuando el número de trozos cuadraba, y el validador del punto 3
     pregunta «¿hay energía donde debería?», que lo engaña un armónico ajeno (el 3.º de Do#4
     cae donde el 2.º de Sol#4). Así salieron 63 muestras de violín/viola/cello que ERAN otra
     nota o ruido (`audit:otranota`), y en la cuerda frotada la cuenta cuadraba POR AZAR
     (varios golpes de arco por nota): un tramo Do4-Mib5 tenía la ranura 61 sonando 70.
     Ahora a cada trozo se le pregunta QUÉ nota es con `juzgarSenal` de
     scripts/audit/muestras-otra-nota.py (YIN libre + contienda de series armónicas + «la
     nota asoma»): la nota es la que lee YIN, solo si cae en el tramo del nombre, a ≤55 c de
     ella, y el juez no la condena. Gana el trozo más largo de cada nota. Lo que no se puede
     identificar se tira: una nota mal colocada es peor que un hueco. La cuenta y el
     validador viejo quedan solo para la ELECCIÓN del detector de silencio.
     Y LA COLA SE CORTA DONDE MUERE LA NOTA (mismo día, «alguna nota suena como afónica»): el
     trozo llegaba hasta el arranque de la nota siguiente, así que una toma de 1,5 s salía en un
     archivo de 5 con 3,5 s de ruido de sala —y hornear-loops ponía el bucle AHÍ (viola: 36 de
     104 tomas con el bucle a −50 dB del pico): la nota se apagaba en un soplo. Ahora el archivo
     acaba 120 ms después de que la envolvente caiga 40 dB bajo su pico y no vuelva.
  5. Exporta FLAC mono 44,1 kHz normalizado a RMS −17,5 dB, igual que el resto.

Uso:
  python3 scripts/build/trocear-escala-iowa.py <carpeta> <outName> "<Label>" \
      --patron "Horn" --capas pp,mf,ff [--lo N] [--hi N] [--dry-run]
"""
import argparse, json, os, re, shutil, subprocess, sys
import numpy as np

import importlib.util  # noqa: E402
# el juez vive en scripts/audit/muestras-otra-nota.py (con guiones: no es importable por nombre)
_espec = importlib.util.spec_from_file_location(
    "muestras_otra_nota", os.path.join(os.path.dirname(__file__), "..", "audit", "muestras-otra-nota.py"))
_juez = importlib.util.module_from_spec(_espec); _espec.loader.exec_module(_juez)
juzgarSenal = _juez.juzgarSenal

RAIZ = os.path.join(os.path.dirname(__file__), "..", "..")
READY = os.path.join(RAIZ, "assets", "multisamples", "ready-lite")
MANIFESTS = os.path.join(RAIZ, "assets", "multisamples")
RMS_OBJETIVO_DB = -17.5
SEMITONO = {"c": 0, "d": 2, "e": 4, "f": 5, "g": 7, "a": 9, "b": 11}
# Calibraciones de silencio, de la más exigente a la más laxa. El arco tiene ataque
# suave y cola larga: un único umbral no vale para todo el registro del instrumento.
# Las tomas FUERTES son las que peor se trocean: la cola de la nota anterior tapa el
# silencio, así que hacen falta umbrales ALTOS (−25, −20 dB) y silencios cortos. Y las
# suaves lo contrario. Se prueban en orden y gana la primera que da el número exacto de
# notas que promete el nombre del archivo.
CALIBRACIONES = [(-40, 0.30), (-45, 0.30), (-38, 0.25), (-50, 0.35), (-35, 0.20),
                 (-55, 0.40), (-30, 0.18), (-60, 0.45), (-28, 0.15), (-25, 0.15),
                 (-25, 0.12), (-22, 0.12), (-20, 0.10), (-18, 0.10), (-32, 0.12),
                 (-42, 0.15), (-48, 0.20), (-20, 0.20), (-15, 0.10), (-12, 0.08)]


def nota_a_midi(token):
    m = re.fullmatch(r"([A-Ga-g])([b#]?)(-?\d)", token)
    if not m:
        return None
    semi = SEMITONO[m.group(1).lower()]
    if m.group(2) == "#":
        semi += 1
    elif m.group(2) == "b":
        semi -= 1
    return semi + (int(m.group(3)) + 1) * 12


def tramo_del_nombre(nombre):
    """'Horn.pp.Bb1B1.aiff' → (58, 59). El tramo son DOS notas pegadas."""
    for trozo in nombre.split("."):
        m = re.fullmatch(r"([A-G][b#]?-?\d)([A-G][b#]?-?\d)", trozo)
        if m:
            a, b = nota_a_midi(m.group(1)), nota_a_midi(m.group(2))
            if a is not None and b is not None and b >= a:
                return a, b
    return None


def segmentos(ruta, ruido_db, silencio_min):
    salida = subprocess.run(
        ["ffmpeg", "-hide_banner", "-i", ruta, "-af",
         f"silencedetect=noise={ruido_db}dB:d={silencio_min}", "-f", "null", "-"],
        capture_output=True, text=True).stderr
    duracion = None
    m = re.search(r"Duration: (\d+):(\d+):([\d.]+)", salida)
    if m:
        duracion = int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3))
    arranques = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", salida)]
    silencios = [float(x) for x in re.findall(r"silence_start: (-?[\d.]+)", salida)]
    if silencios and (not arranques or silencios[0] < arranques[0]) and silencios[0] >= 0.4:
        arranques.insert(0, 0.0)
    trozos = []
    for i, inicio in enumerate(arranques):
        fin = arranques[i + 1] - 0.05 if i + 1 < len(arranques) else duracion
        if fin and fin > inicio + 0.25:
            trozos.append((inicio, fin))
    return trozos


def segmentos_calibrados(ruta, esperados):
    for ruido_db, silencio_min in CALIBRACIONES:
        trozos = segmentos(ruta, ruido_db, silencio_min)
        if len(trozos) == esperados:
            return trozos, (ruido_db, silencio_min)
    return None, None


def desvio_en_cents(ruta, inicio, fin, midi):
    """Desvío contra la altura NOMINAL, buscando el pico dentro de ±1,3 semitonos de cada
    armónico — el mismo método que build-violin-split.py. Es un VALIDADOR, no un
    estimador: preguntar "¿hay energía donde debería?" acierta donde "¿qué nota es esta?"
    falla, que es lo que pasa en el registro grave de la trompa (el espaciado de armónicos
    daba −200 cents en notas perfectamente afinadas)."""
    cuerpo_ini = inicio + min(0.4, (fin - inicio) * 0.3)
    duracion = min(1.0, max(0.25, (fin - inicio) * 0.5))
    crudo = subprocess.check_output(
        ["ffmpeg", "-v", "error", "-ss", str(cuerpo_ini), "-i", ruta, "-t", str(duracion),
         "-f", "f32le", "-ac", "1", "-ar", "44100", "-"])
    x = np.frombuffer(crudo, dtype=np.float32)
    if len(x) < 4096:
        return None
    esp = np.abs(np.fft.rfft(x * np.hanning(len(x)), 1 << 17))
    pico = esp.max()
    if not pico:
        return None
    esp = esp / pico
    frec = np.fft.rfftfreq(1 << 17, 1 / 44100)
    nominal = 440.0 * 2 ** ((midi - 69) / 12)
    candidatos = []
    for armonico in range(1, 5):
        centro = nominal * armonico
        banda = (frec >= centro * 2 ** (-1.3 / 12)) & (frec <= centro * 2 ** (1.3 / 12))
        if not banda.any():
            continue
        indices = np.where(banda)[0]
        mejor = indices[int(np.argmax(esp[indices]))]
        candidatos.append((float(esp[mejor]), float(frec[mejor]) / armonico))
    if not candidatos:
        return None
    candidatos.sort(reverse=True)
    frecuencias = sorted(f for _, f in candidatos[:3])
    return 1200 * np.log2(frecuencias[len(frecuencias) // 2] / nominal)


def altura_estable(ruta, inicio, fin, midi):
    """¿El segmento es UNA nota o son dos pegadas? Medido en el cello de Iowa: el detector
    de silencio unía notas cuando la cola de una tapaba el silencio siguiente, y el trozo
    empezaba en Mi2 y acababa en Do3. El validador de siempre solo miraba el principio y
    daba el visto bueno. Aquí se contrasta a un tercio, a la mitad y a dos tercios: si
    alguna de las tres no casa con la nota declarada, el trozo no sirve."""
    duracion = fin - inicio
    if duracion < 0.5:
        return True
    # Los puntos van en el CUERPO (15-55 %), no en la cola: el segmento llega hasta el
    # arranque de la nota siguiente, así que su último tercio suele ser silencio y medirlo
    # devuelve ruido. Con los tres puntos repartidos hasta el 75 % este filtro se llevaba
    # por delante 97 notas BUENAS del cello.
    medidas = []
    for fraccion in (0.15, 0.35, 0.55):
        punto = inicio + duracion * fraccion
        desvio = desvio_en_cents(ruta, punto, min(fin, punto + 0.4), midi)
        if desvio is not None:
            medidas.append(abs(desvio))
    if len(medidas) < 2:
        return True          # no medible no es lo mismo que mal: no se acusa sin prueba
    return max(medidas) <= 60


def nivel_suficiente(ruta, inicio, fin):
    """Descarta trozos que son prácticamente silencio. Las tomas pp de Iowa en cámara
    anecoica tienen tan poca energía que algunos trozos son cola de la nota anterior: al
    normalizarlos a RMS −17,5 lo que sube es el ruido de sala."""
    salida = subprocess.run(
        ["ffmpeg", "-v", "info", "-ss", str(inicio), "-to", str(fin), "-i", ruta, "-af",
         "astats=measure_overall=RMS_level+Peak_level:measure_perchannel=none", "-f", "null", "-"],
        capture_output=True, text=True).stderr
    pico = None
    for linea in salida.splitlines():
        if "Peak level dB" in linea:
            try:
                pico = float(linea.split()[-1])
            except ValueError:
                pass
    return pico is not None and pico > -42.0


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


def asignar_por_altura(ruta, trozos, grave, agudo):
    """Cuando el número de trozos NO cuadra con lo que promete el nombre, no se tira el
    archivo: se le pregunta a cada trozo QUÉ nota es. Pasa en la cuerda frotada de Iowa,
    donde una misma nota lleva varios golpes de arco y el detector de silencio ve tres
    trozos donde hay una nota. Cada trozo se contrasta contra todas las notas del tramo y
    se queda con la que tenga el pico más limpio dentro de ±1,3 semitonos; si ninguna pasa
    de 55 cents, el trozo se descarta. Gana el trozo MÁS LARGO de cada nota, que es el
    golpe de arco entero y no la cola."""
    asignadas = {}
    for inicio, fin in trozos:
        mejor = None
        for midi in range(grave, agudo + 1):
            desvio = desvio_en_cents(ruta, inicio, fin, midi)
            if desvio is None or abs(desvio) > 55:
                continue
            if mejor is None or abs(desvio) < mejor[0]:
                mejor = (abs(desvio), midi)
        if mejor is None:
            continue
        midi = mejor[1]
        if not altura_estable(ruta, inicio, fin, midi) or not nivel_suficiente(ruta, inicio, fin):
            continue
        anterior = asignadas.get(midi)
        if anterior is None or (fin - inicio) > (anterior[1] - anterior[0]):
            asignadas[midi] = (inicio, fin)
    return asignadas


def leer_segmento(ruta, inicio, fin):
    crudo = subprocess.check_output(
        ["ffmpeg", "-v", "error", "-ss", str(inicio), "-to", str(fin), "-i", ruta,
         "-af", "highpass=f=10", "-f", "f32le", "-ac", "1", "-ar", "44100", "-"])
    return np.frombuffer(crudo, dtype=np.float32)


def juez_final(ruta, inicio, fin, midi):
    """(veredicto, notaReal). veredicto None = es su nota. Ver punto 4 de la cabecera."""
    x = leer_segmento(ruta, inicio, fin)
    if len(x) < 44100 // 4:
        return "RUIDO", None
    veredicto, mediana, _ = juzgarSenal(x, midi)
    return veredicto, (int(round(mediana)) if mediana is not None else None)


def asignar_por_juez(ruta, trozos, grave, agudo, descartados, fichero):
    """Punto 4 de la cabecera: la nota de cada trozo es la que se MIDE. Devuelve {midi: (ini, fin)}."""
    asignadas = {}
    for inicio, fin in trozos:
        x = leer_segmento(ruta, inicio, fin)
        if len(x) < 44100 // 4:
            continue
        _, mediana, _ = juzgarSenal(x, grave)      # solo para leer YIN; el juicio va después
        if mediana is None:
            descartados.append((f"{fichero}[{inicio:.1f}s]", "sin tono estable")); continue
        midi = int(round(mediana))
        if not (grave <= midi <= agudo):
            descartados.append((f"{fichero}[{inicio:.1f}s]", f"suena {midi}, fuera del tramo {grave}-{agudo}")); continue
        if abs(mediana - midi) * 100 > 55:
            descartados.append((f"{fichero}[{inicio:.1f}s]", f"a {(mediana - midi) * 100:+.0f} c de {midi}")); continue
        veredicto, _, detalle = juzgarSenal(x, midi)
        if veredicto is not None:
            descartados.append((f"{fichero}[{inicio:.1f}s]", f"{veredicto} contra {midi}")); continue
        if not altura_estable(ruta, inicio, fin, midi):
            descartados.append((f"{fichero}[{midi}]", "dos notas pegadas")); continue
        if not nivel_suficiente(ruta, inicio, fin):
            descartados.append((f"{fichero}[{midi}]", "casi silencio")); continue
        previa = asignadas.get(midi)
        if previa is None or (fin - inicio) > (previa[1] - previa[0]):
            asignadas[midi] = (inicio, fin)
    return asignadas


def con_juez_final(ruta, candidatas, grave, agudo, descartados, fichero):
    """Pasa cada candidata por el juez. Las que suenan OTRA nota del tramo se recolocan (gana la
    más larga si ya había una); las de ruido o de fuera del tramo se descartan."""
    firmes = {}
    for midi, (inicio, fin) in sorted(candidatas.items()):
        veredicto, real = juez_final(ruta, inicio, fin, midi)
        if veredicto is None:
            destino = midi
        elif veredicto == "OTRA NOTA" and real is not None and grave <= real <= agudo and real != midi:
            descartados.append((f"{fichero}[{midi}]", f"era {real}: recolocada"))
            destino = real
        else:
            descartados.append((f"{fichero}[{midi}]", f"juez final: {veredicto}" + (f" (suena {real})" if real else "")))
            continue
        previa = firmes.get(destino)
        if previa is None or (fin - inicio) > (previa[1] - previa[0]):
            firmes[destino] = (inicio, fin)
    # una recolocada no puede pisar a la que el juez dio por buena en su sitio
    return firmes


def fin_de_la_nota(ruta, inicio, fin):
    """Punto 4, última parte: dónde acaba de verdad la nota dentro del trozo."""
    x = leer_segmento(ruta, inicio, fin)
    if len(x) < 44100 // 4:
        return fin
    ventana = 441
    env = np.sqrt(np.convolve(x.astype(np.float64) ** 2, np.ones(ventana) / ventana, "same"))
    pico = env.max()
    if pico <= 0:
        return fin
    umbral = pico * 10 ** (-40 / 20)
    i_pico = int(np.argmax(env))
    sostenido = int(0.15 * 44100)
    bajo = (env < umbral).astype(np.int32)
    # primer punto tras el pico desde el que la envolvente queda 150 ms seguidos bajo el umbral
    acumulado = np.concatenate([[0], np.cumsum(bajo)])
    ventana_baja = acumulado[sostenido:] - acumulado[:-sostenido]      # cuántas de las próximas `sostenido` muestras están bajas
    candidatos = np.where(ventana_baja[i_pico:] == sostenido)[0]
    if not len(candidatos):
        return fin
    return inicio + (i_pico + int(candidatos[0]) + int(0.12 * 44100)) / 44100


def exportar(origen, destino, inicio, fin):
    medida = subprocess.run(
        ["ffmpeg", "-v", "info", "-ss", str(inicio), "-to", str(fin), "-i", origen,
         "-af", "astats=measure_overall=RMS_level:measure_perchannel=none", "-f", "null", "-"],
        capture_output=True, text=True).stderr
    rms = None
    for linea in medida.splitlines():
        if "RMS level dB" in linea:
            try:
                rms = float(linea.split()[-1])
            except ValueError:
                pass
    if rms is None or rms == float("-inf"):
        return False
    return subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-ss", str(inicio), "-to", str(fin), "-i", origen,
         "-ac", "1", "-ar", "44100",
         # highpass a 10 Hz = bloqueo de continua: los AIFF de Iowa traen offset y sin
         # quitarlo el pico del archivo es la continua, no la nota (medido: el pico
         # espectral de varias muestras estaba en 0-1 Hz).
         # 4 ms de entrada: el detector de silencio corta A VECES dentro de la nota y el
         # archivo arranca a −5 dB del pico, que es un CLIC. Cuatro milisegundos son
         # inaudibles sobre un ataque de arco (el más rápido del catálogo tarda 40 ms) y
         # quitan el chasquido. Medido en la viola: 48 y 49 arrancaban a −5,3 y −7,1 dB.
         "-af", f"highpass=f=10,afade=t=in:st=0:d=0.004,"
         f"volume={ganancia_con_techo(RMS_OBJETIVO_DB - rms, medir_pico_db(origen, inicio, fin)):.2f}dB",
         "-c:a", "flac", destino], capture_output=True).returncode == 0


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("carpeta")
    ap.add_argument("outName")
    ap.add_argument("label")
    ap.add_argument("--patron", required=True, help="prefijo de los ficheros del instrumento (Horn, Cello…)")
    ap.add_argument("--capas", default="pp,mf,ff")
    ap.add_argument("--excluye", default="pizz", help="subcadena a saltar (por defecto los pizzicatos)")
    ap.add_argument("--lo", type=int, default=0)
    ap.add_argument("--hi", type=int, default=127)
    ap.add_argument("--license", default="U Iowa MIS (dominio público: \"may be downloaded and used for any projects, without restrictions\")")
    ap.add_argument("--preroll", type=float, default=0.04,
                    help="segundos ANTES del arranque detectado que se conservan (el ataque)")
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()

    capas = [c.strip() for c in a.capas.split(",") if c.strip()]
    destino_dir = os.path.join(READY, a.outName)
    if not a.dry_run:
        # CARPETA LIMPIA. Si no se borra, los restos del build anterior se quedan: no los
        # cita el manifest, pero viajan al paquete (el podador protege carpetas enteras) y
        # engañan a cualquier medida que mire la carpeta. Pasó el 2026-09-16: los sobrantes
        # de un build con otros nombres hicieron creer que el banco nuevo seguía recortado.
        if os.path.isdir(destino_dir):
            shutil.rmtree(destino_dir)
        os.makedirs(destino_dir, exist_ok=True)

    por_nota_capa = {}
    descartados = []
    for fichero in sorted(os.listdir(a.carpeta)):
        if not fichero.lower().endswith((".aiff", ".aif", ".wav")):
            continue
        if not fichero.startswith(a.patron):
            continue
        if a.excluye and a.excluye in fichero:
            continue
        indice_capa = next((i for i, c in enumerate(capas) if f".{c}." in fichero), None)
        if indice_capa is None:
            continue
        tramo = tramo_del_nombre(fichero)
        if not tramo:
            descartados.append((fichero, "sin tramo en el nombre")); continue
        grave, agudo = tramo
        esperados = agudo - grave + 1
        ruta = os.path.join(a.carpeta, fichero)
        trozos, calibracion = segmentos_calibrados(ruta, esperados)
        if not trozos:
            # sin cuenta exacta, el detector laxo: los golpes de arco sueltos también son trozos
            trozos = segmentos(ruta, -45, 0.20) or segmentos(ruta, -35, 0.15) or []
            calibracion = "laxa"
        candidatas = asignar_por_juez(ruta, trozos, grave, agudo, descartados, fichero)
        if not candidatas:
            descartados.append((fichero, f"ninguna nota identificable ({esperados} esperadas)")); continue
        for midi, (inicio, fin) in sorted(candidatas.items()):
            if not (a.lo <= midi <= a.hi):
                continue
            # CUERDA: la cuerda frotada se graba cuerda por cuerda (sulC, sulG, sulD,
            # sulA) y los tramos se solapan. Gana la toma donde la nota cae MÁS ABAJO en
            # su recorrido, o sea la cuerda más grave que llega a ella tocando en posición
            # baja: es donde la cuerda suena más llena y menos apretada, que es lo que
            # haría el intérprete. Sin esta regla ganaba el orden alfabético (sulA para
            # todo), que pone las notas graves en la cuerda aguda y suenan delgadas.
            previo = por_nota_capa.get((midi, indice_capa))
            if previo is None or grave > previo[3]:
                por_nota_capa[(midi, indice_capa)] = (ruta, inicio, fin, grave)
        print(f"  {fichero}: {len(candidatas)} notas ({grave}-{agudo}) · calibración {calibracion}")

    if not por_nota_capa:
        print("✗ nada troceado"); sys.exit(1)

    notas = sorted({k[0] for k in por_nota_capa})
    ancho = 128 / max(1, len(capas))
    files = []
    for nota in notas:
        for capa in range(len(capas)):
            entrada = por_nota_capa.get((nota, capa))
            if not entrada:
                continue
            ruta, inicio, fin = entrada[0], entrada[1], entrada[2]
            # PRE-ROLL: el detector de silencio marca el arranque cuando la señal YA ha
            # subido, así que se come el ataque. Medido: la viola de Iowa salía con
            # ataque50 = 0 ms —o sea, arrancaba a media potencia: una viola sin arcada—
            # mientras el cello conservaba 430 ms. Cuarenta milisegundos antes recuperan
            # la mordida sin traerse la cola de la nota anterior (en cámara anecoica ahí
            # hay silencio).
            inicio = max(0.0, inicio - a.preroll)
            fin = min(fin, fin_de_la_nota(ruta, inicio, fin))
            nombre = f"{a.outName}_{nota}_v{capa}.flac"
            vel_low = 1 if capa == 0 else round(capa * ancho)
            vel_high = 127 if capa == len(capas) - 1 else round((capa + 1) * ancho) - 1
            if not a.dry_run and not exportar(ruta, os.path.join(destino_dir, nombre), inicio, fin):
                print(f"  ⚠ no exportado {nombre}"); continue
            files.append({"file": f"assets/multisamples/ready-lite/{a.outName}/{nombre}",
                          "midi": nota, "midiHigh": nota, "velLow": vel_low, "velHigh": vel_high})

    print(f"[{a.outName}] {len(notas)} notas ({notas[0]}-{notas[-1]}), {len(capas)} capas, {len(files)} archivos"
          f" · {len(descartados)} descarte(s)")
    for nombre, motivo in descartados[:60]:
        print(f"    descartado {nombre}: {motivo}")
    if a.dry_run:
        return
    manifest = {"name": a.label, "rootMidi": notas[len(notas) // 2], "velocityLayers": len(capas) > 1,
                "license": a.license,
                "source": f"scripts/build/trocear-escala-iowa.py sobre {a.carpeta}",
                "files": files}
    with open(os.path.join(MANIFESTS, f"{a.outName}-manifest.json"), "w", encoding="utf8") as f:
        json.dump(manifest, f, indent=1, ensure_ascii=False)
        f.write("\n")


main()
