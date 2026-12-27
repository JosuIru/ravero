#!/usr/bin/env python3
"""
NOCHE CONTRA REFERENCIAS (2026-12-16) — cada noche, unos géneros del motor frente a la música real del usuario
============================================================================
El usuario: «todas las noches hago un barrido nocturno y el oído compara con música real». No era verdad: el juez
de caras lee la partitura y el barrido mide balance y fallos; el oído que compara AUDIO con grabaciones se lanzaba
a mano (la última vez, cuatro días antes). Esto lo mete en la noche, barato:

  1. Las referencias NO se vuelven a medir: sus fichas están en docs/referencias-sonido/medidas/<género>.json
     (ficha.py, primeros 90 s de cada grabación). Aquí solo se lee su rango.
  2. Cada noche se renderizan UNOS POCOS géneros (--por-noche, 5) por turno, de modo que en ~12 noches pasan todos
     los que tienen referencias. Render de los primeros 90 s, semilla 7: la MISMA ventana que la de las referencias.
  3. Cada render pasa por la misma ficha y se cuenta cuántas de sus 21 medidas (12 columnas + 9 octavas) caen
     DENTRO del rango de las referencias, con la holgura de ficha.py (lo que allí sale con ◀ es lo de fuera).
  4. Informe: reportes/oido/noche-referencias/ultimo.md (+ fecha + json) e historial.json con la última medida de
     cada género. `npm run noche` lo enseña en dos líneas.

Qué NO es: un veredicto. «Fuera de rango» es dónde mirar primero; con tres referencias el rango es estrecho y una
canción sola no vale por su género (una semilla, la cara que sortee). Sirve para ver la CURVA: si el motor se
acerca o se aleja de la música real noche a noche. El veredicto es del oído, y a ciegas es ronda-ciega.html.

  npm run oido:noche                                   # el turno de hoy, renderizando este árbol
  npm run oido:noche -- --generos=house,techno         # a mano (no mueve el turno; sí el historial)
  npm run oido:noche -- --motor=../mesa-noche          # renderiza OTRO árbol (el del último commit: lo que hace la noche)
  npm run oido:noche -- --por-noche=8 --minutos=60 --temperatura=85   # por defecto 5 géneros, 50 min y 90 °C
  npm run oido:noche -- --solo-informe                 # rehace ultimo.md con el historial, sin renderizar
Lo lanza scripts/eval/barrido-nocturno.sh al acabar el barrido, con el candado de medida ya cogido.
NUNCA con el directo sonando: el render roba CPU al audio.
Síntomas: «¿nos parecemos a la música real?», «¿cómo vamos contra las referencias?», «comparación de audio de la noche».
"""
import glob
import json
import subprocess
import sys
import time
from datetime import datetime
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(Path(__file__).resolve().parent))

SEGUNDOS_DE_RENDER = 90          # la ventana de ficha.py: primeros 90 s, igual que las referencias
SEMILLA = 7
ETIQUETA_DE_RENDER = "noche-referencias"
REFERENCIAS_MINIMAS = 3          # con menos, el «rango» es casi un punto: se mide, pero no entra en la nota global
HOLGURA_DE_OCTAVA_DB = 1.0       # la de fila_de_octavas en ficha.py


def valor_de_argumento(nombre, por_defecto):
    encontrado = next((a for a in sys.argv[1:] if a.startswith(f"--{nombre}=")), None)
    return encontrado[len(nombre) + 3:] if encontrado else por_defecto


def temperatura_maxima():
    lecturas = []
    for zona in glob.glob("/sys/class/thermal/thermal_zone*/temp"):
        try:
            lecturas.append(int(open(zona).read()) / 1000)
        except (OSError, ValueError):
            pass
    return max(lecturas) if lecturas else None


def esperar_a_que_enfrie(tope, fin_de_la_pasada):
    """True si se puede medir; False si se acabó el tiempo esperando (el informe sale parcial)."""
    avisado = False
    while True:
        grados = temperatura_maxima()
        if grados is None or grados < tope:
            return True
        if time.time() > fin_de_la_pasada:
            return False
        if not avisado:
            print(f"  {grados:.0f} °C: espero a que baje de {tope:.0f}", flush=True)
            avisado = True
        time.sleep(60)


def rangos_de_las_referencias(genero):
    """(rangos por columna, mínimos y máximos por octava, cuántas referencias) leídos de la caché de ficha.py."""
    from ficha import COLUMNAS, medidas_guardadas
    fichas = [entrada["ficha"] for entrada in medidas_guardadas(genero)["pistas"].values() if "ficha" in entrada]
    if not fichas:
        return None, None, None, 0
    rangos = {clave: (min(f[clave] for f in fichas), max(f[clave] for f in fichas)) for clave, _, _ in COLUMNAS}
    octavas = [f["octavas"] for f in fichas]
    minimos = [min(columna) for columna in zip(*octavas)]
    maximos = [max(columna) for columna in zip(*octavas)]
    return rangos, minimos, maximos, len(fichas)


def comparar(ficha_del_render, rangos, minimos_de_octava, maximos_de_octava):
    """Lista de medidas fuera de rango (misma regla que las ◀ de ficha.py) y cuántas se miraron."""
    from ficha import COLUMNAS, CENTROS_DE_OCTAVA
    fuera = []
    for clave, _, holgura in COLUMNAS:
        minimo, maximo = rangos[clave]
        margen = holgura if holgura >= 1 or clave == "vaivén" else holgura * max(abs(minimo), abs(maximo))
        valor = ficha_del_render[clave]
        if valor < minimo - margen or valor > maximo + margen:
            fuera.append({"medida": clave, "valor": round(float(valor), 1), "minimo": round(float(minimo), 1), "maximo": round(float(maximo), 1)})
    for indice, valor in enumerate(ficha_del_render["octavas"]):
        if valor < minimos_de_octava[indice] - HOLGURA_DE_OCTAVA_DB or valor > maximos_de_octava[indice] + HOLGURA_DE_OCTAVA_DB:
            fuera.append({"medida": f"octava {CENTROS_DE_OCTAVA[indice]} Hz", "valor": round(float(valor), 1),
                          "minimo": round(float(minimos_de_octava[indice]), 1), "maximo": round(float(maximos_de_octava[indice]), 1)})
    return fuera, len(COLUMNAS) + len(ficha_del_render["octavas"])


def generos_del_turno(candidatos, por_noche):
    """Trozos consecutivos de la lista ordenada, uno por noche (día del año): el ciclo entero en len/por_noche noches."""
    if not candidatos:
        return []
    noches_del_ciclo = -(-len(candidatos) // por_noche)
    turno = datetime.now().timetuple().tm_yday % noches_del_ciclo
    return candidatos[turno * por_noche:(turno + 1) * por_noche]


def renderizar(genero, raiz_del_motor, node):
    """Renderiza los primeros 90 s y devuelve (ruta del wav, cara que sonó) o (None, motivo)."""
    orden = [node, "scripts/oido/renderizar.js", f"--generos={genero}", f"--segundos={SEGUNDOS_DE_RENDER}", "--desde=0",
             f"--semilla={SEMILLA}", f"--etiqueta={ETIQUETA_DE_RENDER}"]
    try:
        salida = subprocess.run(orden, cwd=raiz_del_motor, capture_output=True, text=True, timeout=1500)
    except subprocess.TimeoutExpired:
        return None, "el render pasó de 25 minutos"
    wav = raiz_del_motor / "reportes" / "oido" / "wav" / ETIQUETA_DE_RENDER / f"{genero}-s{SEMILLA}.wav"
    # El wav de otra noche sigue ahí con el mismo nombre: solo vale el que se acaba de escribir.
    if salida.returncode != 0 or not wav.exists() or time.time() - wav.stat().st_mtime > 1800:
        return None, (salida.stderr or salida.stdout or "sin salida").strip()[-300:]
    cara = None
    try:
        cara = json.loads(wav.with_suffix(".json").read_text(encoding="utf-8")).get("cara")
    except (OSError, ValueError):
        pass
    return wav, cara


def escribir_informe(carpeta, historial, de_hoy, fecha, commit, cortado):
    medidos = [entrada for entrada in historial.values() if entrada.get("total")]
    con_rango = [entrada for entrada in medidos if entrada.get("referencias", 0) >= REFERENCIAS_MINIMAS]
    dentro = sum(entrada["dentro"] for entrada in con_rango)
    total = sum(entrada["total"] for entrada in con_rango)
    lineas = [f"# Noche contra referencias — {fecha}", ""]
    lineas.append(f"Commit `{commit[:9]}` · géneros de esta noche: {len(de_hoy)}"
                  + (f" · **PARCIAL** — {cortado}" if cortado else "") + ".")
    if total:
        lineas.append(f"**En conjunto: {dentro} de {total} medidas ({round(100 * dentro / total)} %) caen dentro del rango de tus "
                      f"referencias** (géneros con {REFERENCIAS_MINIMAS} referencias o más: {len(con_rango)}; cuenta la última medida de cada uno).")
    lineas += ["", "Qué se compara: los primeros 90 s de una canción del motor (semilla 7, la cara que sortee) con los primeros 90 s "
               "de tus grabaciones de ese género, en 21 medidas de reparto del sonido (bandas, bombo y bajo, ataques, brillo, "
               "dinámica y octavas). Fuera de rango es dónde mirar primero, no un veredicto.", ""]
    lineas += ["## Esta noche", ""]
    if not de_hoy:
        lineas.append("— (nada medido)")
    for genero in sorted(de_hoy, key=lambda g: de_hoy[g].get("dentro", 0) / max(1, de_hoy[g].get("total", 1))):
        entrada = de_hoy[genero]
        if not entrada.get("total"):
            lineas.append(f"- **{genero}** — sin medir: {entrada.get('error', 'sin motivo')}")
            continue
        antes = entrada.get("antes")
        cambio = ""
        if antes and antes.get("total"):
            diferencia = entrada["dentro"] - antes["dentro"]
            cambio = f" · antes {antes['dentro']}/{antes['total']} ({antes['fecha']}): " + ("igual" if diferencia == 0 else f"{'+' if diferencia > 0 else ''}{diferencia}")
        pocas = "" if entrada["referencias"] >= REFERENCIAS_MINIMAS else f" · solo {entrada['referencias']} referencia(s): rango poco fiable"
        lineas.append(f"- **{genero}** ({entrada.get('cara') or 'cara sin dato'}) — {entrada['dentro']} de {entrada['total']} dentro{cambio}{pocas}")
        for medida in entrada["fuera"]:
            lado = "por debajo" if medida["valor"] < medida["minimo"] else "por encima"
            lineas.append(f"  - {medida['medida']}: {medida['valor']} — {lado} de {medida['minimo']} … {medida['maximo']}")
    lineas += ["", "## Lo que más se repite fuera de rango (última medida de cada género)", ""]
    recuento = {}
    for entrada in con_rango:
        for medida in entrada["fuera"]:
            lado = "bajo" if medida["valor"] < medida["minimo"] else "alto"
            recuento[(medida["medida"], lado)] = recuento.get((medida["medida"], lado), 0) + 1
    for (medida, lado), veces in sorted(recuento.items(), key=lambda par: -par[1])[:8]:
        lineas.append(f"- {medida}, {lado}: {veces} géneros")
    if not recuento:
        lineas.append("— (nada)")
    lineas += ["", "## Los más alejados (última medida de cada género)", ""]
    for entrada in sorted(con_rango, key=lambda e: e["dentro"] / e["total"])[:8]:
        lineas.append(f"- {entrada['genero']} ({entrada.get('cara') or '—'}, {entrada['fecha']}): {entrada['dentro']} de {entrada['total']}")
    lineas += ["", f"Géneros con medida: {len(medidos)}. Para oír uno: `reportes/oido/wav/{ETIQUETA_DE_RENDER}/<género>-s{SEMILLA}.wav` "
               "en el árbol que se renderizó, y `npm run oido:ficha -- <género> <wav>` para la tabla entera.", ""]
    texto = "\n".join(lineas)
    (carpeta / "ultimo.md").write_text(texto, encoding="utf-8")
    (carpeta / f"{fecha}.md").write_text(texto, encoding="utf-8")
    resumen = {"fecha": fecha, "commit": commit, "cortado": cortado, "deHoy": de_hoy,
               "conjunto": {"dentro": dentro, "total": total, "generos": len(con_rango)}}
    for nombre in ("ultimo.json", f"{fecha}.json"):
        (carpeta / nombre).write_text(json.dumps(resumen, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    return texto


def main():
    raiz_del_motor = Path(valor_de_argumento("motor", str(RAIZ))).resolve()
    carpeta = Path(valor_de_argumento("salida", str(RAIZ / "reportes" / "oido" / "noche-referencias"))).resolve()
    carpeta.mkdir(parents=True, exist_ok=True)
    por_noche = max(1, int(valor_de_argumento("por-noche", "5")))
    fin_de_la_pasada = time.time() + 60 * float(valor_de_argumento("minutos", "50"))
    # 90 °C y no los 85 del barrido: aquel mide a reloj de pared y el calor le estropea la MEDIDA; esto renderiza fuera de
    # tiempo real y da el mismo wav a cualquier temperatura. El tope solo cuida el portátil (el mismo de ficha.py). El
    # 12-16 a mediodía, con otra sesión midiendo, estaba a 93-94 °C: con 85 no habría corrido nunca.
    tope_de_temperatura = float(valor_de_argumento("temperatura", "90"))
    node = valor_de_argumento("node", "node")
    fecha = datetime.now().strftime("%Y-%m-%d")
    ruta_del_historial = carpeta / "historial.json"
    try:
        historial = json.loads(ruta_del_historial.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        historial = {}
    try:
        commit = subprocess.run(["git", "rev-parse", "HEAD"], cwd=raiz_del_motor, capture_output=True, text=True).stdout.strip() or "sin-git"
    except OSError:
        commit = "sin-git"

    if "--solo-informe" in sys.argv:
        # Rehace el texto con lo que ya había: la lista «de esta noche» y su fecha son las del último informe, no se vacían.
        try:
            ultimo = json.loads((carpeta / "ultimo.json").read_text(encoding="utf-8"))
        except (OSError, ValueError):
            ultimo = {}
        print(escribir_informe(carpeta, historial, ultimo.get("deHoy") or {}, ultimo.get("fecha") or fecha,
                               ultimo.get("commit") or commit, ultimo.get("cortado")))
        return 0

    con_medidas = sorted(ruta.stem for ruta in (RAIZ / "docs" / "referencias-sonido" / "medidas").glob("*.json"))
    a_mano = [g.strip() for g in valor_de_argumento("generos", "").split(",") if g.strip()]
    generos = a_mano or generos_del_turno(con_medidas, por_noche)
    print(f"=== {datetime.now():%F %T} noche contra referencias · {', '.join(generos) or 'nada'} · motor {raiz_del_motor} ({commit[:9]})", flush=True)

    from ficha import ficha
    de_hoy, cortado = {}, None
    for genero in generos:
        rangos, minimos, maximos, cuantas = rangos_de_las_referencias(genero)
        if not cuantas:
            de_hoy[genero] = {"genero": genero, "fecha": fecha, "error": "sin medidas de referencia (npm run oido:medir-referencias)"}
            continue
        if time.time() > fin_de_la_pasada:
            cortado = "se acabó el tiempo de la pasada"
            break
        if not esperar_a_que_enfrie(tope_de_temperatura, fin_de_la_pasada):
            cortado = f"se acabó el tiempo esperando a que enfríe ({temperatura_maxima():.0f} °C)"
            break
        empezo = time.time()
        wav, cara_o_motivo = renderizar(genero, raiz_del_motor, node)
        if wav is None:
            de_hoy[genero] = {"genero": genero, "fecha": fecha, "error": f"no se pudo renderizar: {cara_o_motivo}"}
            print(f"  ✗ {genero}: {cara_o_motivo}", flush=True)
            continue
        try:
            fuera, total = comparar(ficha(wav, SEGUNDOS_DE_RENDER), rangos, minimos, maximos)
        except Exception as error:   # un wav mudo o roto no tumba la noche
            de_hoy[genero] = {"genero": genero, "fecha": fecha, "error": f"no se pudo medir: {error}"}
            print(f"  ✗ {genero}: {error}", flush=True)
            continue
        anterior = historial.get(genero)
        entrada = {"genero": genero, "fecha": fecha, "commit": commit[:9], "cara": cara_o_motivo, "referencias": cuantas,
                   "dentro": total - len(fuera), "total": total, "fuera": fuera}
        if anterior and anterior.get("total"):
            entrada["antes"] = {"fecha": anterior["fecha"], "dentro": anterior["dentro"], "total": anterior["total"]}
        de_hoy[genero] = entrada
        historial[genero] = entrada
        # El historial se guarda género a género: si la noche se corta, lo medido no se pierde.
        ruta_del_historial.write_text(json.dumps(historial, ensure_ascii=False, indent=1, sort_keys=True) + "\n", encoding="utf-8")
        print(f"  ✓ {genero} ({cara_o_motivo}): {entrada['dentro']} de {total} dentro · {time.time() - empezo:.0f} s", flush=True)

    escribir_informe(carpeta, historial, de_hoy, fecha, commit, cortado)
    print(f"=== {datetime.now():%F %T} fin{' (PARCIAL: ' + cortado + ')' if cortado else ''} → {carpeta / 'ultimo.md'}", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
