#!/usr/bin/env python3
"""BANCO DE TIMBRE · análisis: cada variante contra los jurados (2026-11-11). Lo llama banco-de-timbre.js.

Entrada: un manifiesto JSON con, por caso (instrumento × género × pista), las variantes renderizadas: el WAV del bus de
instrumentos (antes del máster: sin limitador ni lazo de sonoridad, que tienen memoria y meten ruido de medida) y el del
máster (para oír). Salida: JSON con, por variante, las bandas, el movimiento del brillo, el nivel y la distancia a cada
jurado; y una tabla legible.

Jurados (assets/training/timbre-referencias.json, scripts/timbre/referencias.py):
  · medley y produccion: perfil por bandas de instrumentos reales; «error» = media de |Ravero − real| en dB.
  · detector: si hay un detector entrenado para la familia (scripts/ia/detector.py, modelos guitarra/guitarra2,
    violin/violin4), el logito medio de la variante (más alto = menos máquina; lo real queda en +6…+10).
  · fiddle: para el violín, la interpretación con scripts/oido/fiddle.py (vibrato, brillo que respira, deslizados).
Regla (11-10): lo que pida UN jurado solo es una pista para el oído; se aplica lo que confirmen dos, o el oído.
"""
import importlib.util
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf

sys.path.insert(0, str(Path(__file__).resolve().parent))
from medidas import BANDAS, movimiento_del_brillo, nivel_db, perfil_de_bandas, salto_del_brillo, vida_de_la_fundamental  # noqa: E402

# Las familias que cantan una línea: a ellas se les mide la vida de la fundamental (pyin, ~1 s por variante).
CON_FUNDAMENTAL = {"violin", "flauta", "clarinete", "saxo-tenor", "trompeta"}

RAIZ = Path(__file__).resolve().parents[2]
MODELOS = Path.home() / ".local/share/mesa-ia/modelos"
PY_IA = Path.home() / ".local/share/mesa-ia/.venv/bin/python"

# Qué referencia y qué detectores corresponden a cada banco (por nombre del banco de muestras).
FAMILIAS = [
    (r"(violin|fiddle)", "violin", ["violin", "violin4"], True),   # violin4 = mixto TU-Note+Medley (11-13): violin2 daba por máquina a un violín real y seco
    (r"(flute|recorder|whistle)", "flauta", [], False),
    (r"^clarinet", "clarinete", [], False),
    (r"^(piano|piano-acoustic)$", "piano", [], False),
    (r"^sax", "saxo-tenor", [], False),
    (r"^trumpet$", "trompeta", [], False),   # la trompeta de sección picada (-stac, -stab) no es un solo: sin jurado
    # Solo la eléctrica que se distorsiona: la limpia y la de jazz no tienen jurado (compararlas con una saturada mentiría).
    (r"^guitar-electric$", "guitarra-distorsionada", ["guitarra", "guitarra2"], False),
]


ALIAS_DE_PRODUCCION = {"violin": "cuerdas"}

GENEROS_DE_CLUB = {"house", "deephouse", "techhouse", "techno", "hardtechno", "minimal", "trance", "psytrance", "goa", "acid"}


def familia_de(banco, genero="", pista=""):
    # El bajo de un género de club se compara con el bajo REAL de ese género (bajos-de-club.sh): el sinte no tiene
    # «instrumento real», pero la producción de club sí tiene bajo.
    if str(genero).lower() in GENEROS_DE_CLUB and "bass" in str(pista).lower():
        return f"bajo-club:{str(genero).lower()}", [], False   # el detector de club se entrenó con MEZCLAS: no juzga un bajo solo
    for patron, referencia, detectores, es_violin in FAMILIAS:
        if re.search(patron, str(banco or "").lower()):
            return referencia, detectores, es_violin
    return None, [], False


def cargar_fiddle():
    ruta = RAIZ / "scripts/oido/fiddle.py"
    espec = importlib.util.spec_from_file_location("oido_fiddle", ruta)
    modulo = importlib.util.module_from_spec(espec)
    espec.loader.exec_module(modulo)
    return modulo


def logito_de_detector(nombre, wav):
    """Recorta el WAV a clips del detector y los puntúa con sus pliegues; None si el modelo no existe."""
    if not (MODELOS / f"detector-{nombre}-p0.pt").exists():
        return None
    with tempfile.TemporaryDirectory() as carpeta:
        subprocess.run([str(PY_IA), str(RAIZ / "scripts/ia/recortar-clips.py"), str(wav), carpeta, "variante__s7"], capture_output=True)
        salida = subprocess.run([str(PY_IA), str(RAIZ / "scripts/ia/detector.py"), "puntuar", "--nombre", nombre, carpeta], capture_output=True, text=True).stdout
    encontrado = re.search(r"([+-]?\d+\.\d+)\s+logito", salida)
    return float(encontrado.group(1)) if encontrado else None


def main():
    manifiesto = json.loads(Path(sys.argv[1]).read_text())
    referencias = json.loads((RAIZ / "assets/training/timbre-referencias.json").read_text())
    fiddle = None
    resultado = {"casos": []}
    for caso in manifiesto["casos"]:
        referencia, detectores, es_violin = familia_de(caso.get("referencia") or caso["instrumento"], caso.get("genero", ""), caso.get("pista", ""))
        jurados = {}
        for jurado in ("medley", "produccion"):
            # El jurado de producción del violín son las CUERDAS separadas con demucs (detector-violin.sh): demucs no
            # separa el violín solo, su pista «other» de orquesta, balcánica o celta es cuerda con algo de madera.
            clave = ALIAS_DE_PRODUCCION.get(referencia, referencia) if jurado == "produccion" else referencia
            if clave and clave in referencias.get(jurado, {}):
                jurados[jurado] = referencias[jurado][clave]
        filas = []
        for variante in caso["variantes"]:
            audio, sr = sf.read(variante["wav_medida"], always_2d=True)
            mono = audio.mean(axis=1)
            bandas = perfil_de_bandas(mono, sr)
            fila = {"nombre": variante["nombre"], "knobs": variante.get("knobs", {}), "nivel_db": round(nivel_db(mono) - float(variante.get("ajuste_db", 0) or 0), 2),  # deshace el anti-recorte del export
                    "bandas": [round(float(x), 2) for x in bandas] if bandas is not None else None,
                    "movimiento": {k: round(v, 2) for k, v in (movimiento_del_brillo(mono, sr) or {}).items()}, "jurados": {}}
            salto = salto_del_brillo(mono, sr)
            if salto is not None:
                fila["movimiento"]["salto_del_brillo"] = round(salto, 3)
            if referencia in CON_FUNDAMENTAL:
                fila["movimiento"].update({k: round(v, 2) for k, v in (vida_de_la_fundamental(mono, sr) or {}).items()})
            if bandas is not None:
                for nombre_jurado, perfil in jurados.items():
                    # Las bandas donde la referencia no tiene nada (por debajo de −30 dB: el sub de un violín) no se
                    # juzgan, y además se sacan del TOTAL: con las bandas de sub (11-12), lo poco que un violín de
                    # Ravero tiene bajo 100 Hz desplazaba todas las demás y el error saltaba de 2,8 a 6,3 dB.
                    referencia_db = np.array(perfil["bandas"])
                    juzgable = referencia_db > -30
                    # Y el SUB (30-100 Hz) solo se juzga en los bajos: en un violín de Medley esas bandas son el ruido de
                    # la sala (pasaban el umbral y daban −31 dB de «diferencia» en un instrumento que no toca ahí).
                    if not str(referencia).startswith("bajo"):
                        juzgable[[i for i, (baja, _) in enumerate(BANDAS) if baja < 100]] = False
                    renormalizar = lambda db: db - 10 * np.log10(np.sum(10 ** (db[juzgable] / 10)))
                    diferencia = np.full(len(referencia_db), np.nan)
                    diferencia[juzgable] = renormalizar(np.array(bandas))[juzgable] - renormalizar(referencia_db)[juzgable]
                    fila["jurados"][nombre_jurado] = {"diferencia": [None if np.isnan(x) else round(float(x), 2) for x in diferencia],
                                                      "error": round(float(np.abs(diferencia[juzgable]).mean()), 2)}
            for detector in detectores:
                logito = logito_de_detector(detector, variante["wav_medida"])
                if logito is not None:
                    fila["jurados"][f"detector:{detector}"] = {"logito": logito}
                # LA VOZ SECA (--voz-seca): el mismo detector antes del canal, la reverb y el bus. Si aquí sale real y en
                # el bus no, lo que delata a la máquina lo pone el camino, no la voz.
                if variante.get("wav_voz"):
                    logito_seco = logito_de_detector(detector, variante["wav_voz"])
                    if logito_seco is not None:
                        fila.setdefault("voz_seca", {})[f"detector:{detector}"] = logito_seco
            if es_violin:
                fiddle = fiddle or cargar_fiddle()
                try:
                    medida = fiddle.medir(variante["wav_medida"])
                    fila["fiddle"] = {k: (round(float(v), 2) if isinstance(v, (int, float, np.floating)) else v) for k, v in medida.items() if k in ("vibrato", "respira", "desliza", "ataque", "notas_s")}
                except Exception as error:  # la vara del fiddle es de solista: con dobles cuerdas puede no medir
                    fila["fiddle"] = {"error": str(error)[:80]}
            filas.append(fila)
        resultado["casos"].append({"caso": caso["caso"], "referencia": referencia, "jurados": sorted(jurados), "variantes": filas})
        imprimir(caso["caso"], referencia, filas, jurados)
        imprimir_ranking(filas)
    Path(manifiesto["salida"]).write_text(json.dumps(resultado, ensure_ascii=False, indent=1))


def fiabilidad_de_los_jurados():
    """Cuántas veces acertó cada jurado con el oído del usuario (scripts/timbre/veredictos.jsonl, veredicto.js)."""
    ruta = RAIZ / "scripts/timbre/veredictos.jsonl"
    cuentas = {}
    if ruta.exists():
        for linea in ruta.read_text().splitlines():
            if not linea.strip():
                continue
            for jurado, preferencia in json.loads(linea).get("jurados", {}).items():
                aciertos, decididos = cuentas.get(jurado, (0, 0))
                if preferencia in ("gana", "pierde"):
                    cuentas[jurado] = (aciertos + (preferencia == "gana"), decididos + 1)
    return cuentas


def imprimir_ranking(filas):
    """Con varias variantes: cuál acerca más a cada jurado de bandas, y si los dos jurados coinciden en la misma."""
    if len(filas) < 2:
        return
    jurados = sorted({nombre for fila in filas for nombre, datos in fila["jurados"].items() if "error" in datos or "logito" in datos})
    lineas = []
    for jurado in jurados:
        con_dato = [f for f in filas if jurado in f["jurados"]]
        if not con_dato:
            continue
        mejor = (min(con_dato, key=lambda f: f["jurados"][jurado]["error"]) if "error" in con_dato[0]["jurados"][jurado]
                 else max(con_dato, key=lambda f: f["jurados"][jurado]["logito"]))
        base = next((f for f in con_dato if f["nombre"] == "base"), None)
        if "error" in mejor["jurados"][jurado]:
            delta = f"{mejor['jurados'][jurado]['error']:.2f} dB" + (f" (base {base['jurados'][jurado]['error']:.2f})" if base else "")
        else:
            delta = f"{mejor['jurados'][jurado]['logito']:+.1f}" + (f" (base {base['jurados'][jurado]['logito']:+.1f})" if base else "")
        lineas.append((jurado, mejor["nombre"], delta))
    fiabilidad = fiabilidad_de_los_jurados()
    for jurado, nombre, delta in lineas:
        aciertos, decididos = fiabilidad.get(jurado, (0, 0))
        con_el_oido = f"  [acierta con el oído {round(100 * aciertos / decididos)} % de {decididos}]" if decididos else "  [aún sin veredictos del oído]"
        print(f"  ▸ más cerca según {jurado}: {nombre} · {delta}{con_el_oido}")
    elegidas = {nombre for _, nombre, _ in lineas}
    if len(lineas) >= 2:
        print("  ⇒ " + ("los jurados COINCIDEN: candidata para el oído" if len(elegidas) == 1 else "los jurados NO coinciden: no se aplica sin el oído"))


def imprimir(caso, referencia, filas, referencias_del_caso=None):
    referencias_del_caso = referencias_del_caso or {}
    corto = lambda hz: f"{hz / 1000:g}k" if hz >= 1000 else str(hz)
    etiquetas = [f"{corto(baja)}-{corto(alta)}" for baja, alta in BANDAS]
    print(f"\n━━ {caso} · referencia: {referencia or '— (sin jurado de bandas para este banco)'}")
    for fila in filas:
        jurados = "  ".join(f"{nombre} {datos['error']:.2f} dB" if "error" in datos else f"{nombre} {datos['logito']:+.1f}" for nombre, datos in fila["jurados"].items())
        movimiento = fila["movimiento"]
        print(f"  {fila['nombre']:22s} nivel {fila['nivel_db']:6.1f} dB · brillo ±{movimiento.get('desviacion', 0):4.1f} % (vibrato {movimiento.get('vibrato_4_8hz', 0):4.1f} % · aleteo {movimiento.get('aleteo_8_16hz', 0):4.1f} %)  {jurados}")
        if "medley" in fila["jurados"] or "produccion" in fila["jurados"]:
            clave = "medley" if "medley" in fila["jurados"] else "produccion"
            print("      " + " ".join(f"{e}:{d:+.1f}" for e, d in zip(etiquetas, fila["jurados"][clave]["diferencia"]) if d is not None) + f"   (Ravero − {clave})")
        real = next((perfil.get("movimiento", {}) for perfil in referencias_del_caso.values() if "salto_del_brillo" in perfil.get("movimiento", {})), {})
        vida = [(clave, nombre) for clave, nombre in (("salto_del_brillo", "salto de brillo"), ("temblor_cents", "temblor c"), ("cuadro_a_cuadro_cents", "cuadro a cuadro c"), ("parpadeo_db", "parpadeo dB")) if clave in movimiento]
        if vida:
            print("      vida: " + " · ".join(f"{nombre} {movimiento[clave]:g}" + (f" (real {real[clave]:g})" if clave in real else "") for clave, nombre in vida))
        if "voz_seca" in fila:
            print("      voz seca (antes del canal y la reverb): " + "  ".join(f"{nombre} {logito:+.1f}" for nombre, logito in fila["voz_seca"].items()))
        if "fiddle" in fila:
            print("      fiddle: " + " · ".join(f"{k} {v}" for k, v in fila["fiddle"].items()))


if __name__ == "__main__":
    main()
