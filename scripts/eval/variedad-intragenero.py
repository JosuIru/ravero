#!/usr/bin/env python3
"""
VARIEDAD REAL DENTRO DE UN GÉNERO — ¿son canciones distintas o la misma con otra ropa?
============================================================================
La pregunta que esto contesta no es "¿suena bien?" ni "¿suena a su género?" (de eso van
`oido` y las referencias), sino: **cinco canciones seguidas de nuestro house, ¿se
distinguen entre sí como se distinguen cinco canciones de house de verdad?**

Cómo: embedding CLAP de cada canción (el mismo de `analizar.py`) y matriz de similitud
coseno entre ellas. Una similitud media ALTA = todas las canciones son la misma.

LA DIANA NO ME LA INVENTO (y esto es lo que hace la vara honesta): se calcula la misma
similitud media entre pistas REALES del mismo género, tomadas de los vectores de la Free
Music Archive que ya construyó `referencias.py`. Así el veredicto no es "0,87 me parece
mucho" sino "0,87 cuando el house real está en 0,71: nos falta variedad". Sin referencia
para ese género, se informa el número a secas y se dice que no hay diana.

OJO (2026-09-13, lección cara): un render puede caer en un estado anómalo con firma fija
—moderno/viejo −1,0, fiddle_real −0,7, disco +0,2— que lo aleja de todo. Aquí eso INFLA
la variedad y la haría parecer mejor de lo que es, así que se marca como sospechosa toda
canción que se aleje del resto del grupo mucho más que las demás.

CÓMO GENERAR LAS CANCIONES QUE SE COMPARAN (importa más que la medida). La CARA de cada
canción la sortea `sembrarAzarDeReceta` con (género, **songCounter**) — NO con la semilla del
render. Un render aislado es siempre "la canción nº 0" del género: cinco semillas distintas dan
cinco veces la MISMA cara, y toda la variedad por canción del motor queda invisible. Para medir
lo que de verdad oye alguien con la radio puesta hay que avanzar el contador:

  node scripts/oido/renderizar.js --generos=house --etiqueta=radio-house \
    --antes-de-componer='(function(){ window.state.autoComposerSongCounter = N; })()'

con N = 0,1,2,3,4. Comparar renders que solo cambian de semilla mide la variedad DENTRO de una
cara (3-5 % medido el 09-14), no la del género.

Uso:
  variedad-intragenero.py reportes/oido/wav/variedad-house [más carpetas...]
  variedad-intragenero.py --referencia house reportes/oido/wav/variedad-house
Cada carpeta se trata como UN grupo (un género): sus wavs son las canciones a comparar.
"""
import argparse
import json
import re
import os
import sys
from itertools import combinations
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "oido"))

VECTORES_REFERENCIA = Path(os.path.expanduser("~/.local/share/mesa-oido/referencias/vectores.jsonl"))

# Cuántos puntos por debajo de la diana ya es un aviso. Con 5 canciones la media tiene
# ruido, así que el margen es ancho a propósito: esto señala géneros para mirar, no
# sentencia. Calibrado a ojo sobre la primera tanda; ajústese cuando haya más datos.
MARGEN_DE_AVISO = 0.06

# Nuestros nombres de género → el nombre con que ese género está etiquetado en la FMA.
ALIAS_DE_REFERENCIA = {"celta": "celtic", "acustico": "folk", "deephouse": "house", "techhouse": "house"}


def similitud_media(vectores):
    """Media de la similitud coseno entre todos los pares distintos del grupo."""
    if len(vectores) < 2:
        return None, []
    pares = [(a, b, float(np.dot(vectores[a], vectores[b]))) for a, b in combinations(range(len(vectores)), 2)]
    return float(np.mean([valor for _, _, valor in pares])), pares


def diana_de_musica_real(nombre_referencia, canciones_por_grupo, repeticiones=200):
    """
    Similitud media entre pistas REALES del mismo género. Se remuestrean grupos del mismo
    tamaño que el nuestro porque la media de similitud depende del número de canciones.
    """
    if not VECTORES_REFERENCIA.exists() or not nombre_referencia:
        return None, 0
    vectores = []
    with open(VECTORES_REFERENCIA) as fichero:
        for linea in fichero:
            try:
                fila = json.loads(linea)
            except json.JSONDecodeError:
                continue
            if fila.get("referencia") == nombre_referencia:
                vector = np.array(fila["vector"], dtype=np.float32)
                norma = np.linalg.norm(vector)
                if norma > 0:
                    vectores.append(vector / norma)
    if len(vectores) < canciones_por_grupo:
        return None, len(vectores)
    generador = np.random.default_rng(20260913)
    medias = []
    for _ in range(repeticiones):
        elegidas = generador.choice(len(vectores), size=canciones_por_grupo, replace=False)
        media, _ = similitud_media([vectores[i] for i in elegidas])
        medias.append(media)
    return float(np.mean(medias)), len(vectores)


def canciones_sospechosas(nombres, pares, numero_de_canciones):
    """
    Canción cuya distancia MEDIA al resto se dispara respecto a las demás: o es la joya
    del grupo o es un render del estado anómalo. Marcarla evita cantar victoria por un
    artefacto (ver la cabecera).
    """
    if numero_de_canciones < 4:
        return []
    medias = []
    for indice in range(numero_de_canciones):
        suyos = [valor for a, b, valor in pares if indice in (a, b)]
        medias.append(float(np.mean(suyos)))
    mediana = float(np.median(medias))
    desviacion = float(np.median([abs(m - mediana) for m in medias])) or 1e-6
    return [nombres[i] for i, m in enumerate(medias) if (mediana - m) > 4 * desviacion]


def main():
    analizador = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    analizador.add_argument("carpetas", nargs="+", help="una carpeta por género; sus wavs son las canciones")
    analizador.add_argument("--referencia", default="", help="género FMA para la diana (por defecto, el nombre de la carpeta tras 'variedad-')")
    argumentos = analizador.parse_args()

    from analizar import OidoClap, listar_wavs

    oido = OidoClap()
    grupos_medidos = {}
    print()
    for carpeta in argumentos.carpetas:
        rutas = sorted(listar_wavs(carpeta))
        nombre_grupo = Path(carpeta).name
        if len(rutas) < 2:
            print(f"  {nombre_grupo}: hacen falta al menos 2 canciones (hay {len(rutas)})")
            continue
        vectores, nombres = [], []
        for ruta in rutas:
            _, vector = oido.describir(str(ruta))
            vectores.append(vector / np.linalg.norm(vector))
            nombres.append(Path(ruta).stem)
        media, pares = similitud_media(vectores)
        if media is None:
            print(f"  {nombre_grupo}: no hay pares que comparar")
            continue
        pares_ordenados = sorted(pares, key=lambda par: -par[2])

        clave = argumentos.referencia or re.sub(r"^(variedad|caras|radio)-", "", nombre_grupo)
        referencia = ALIAS_DE_REFERENCIA.get(clave, clave)
        diana, cuantas_reales = diana_de_musica_real(referencia, len(vectores))

        print(f"  ── {nombre_grupo} · {len(vectores)} canciones ──")
        print(f"     se parecen entre sí: {media:.3f}   (1 = la misma canción)")
        if diana is not None:
            distancia_a_diana = media - diana
            veredicto = ("MENOS VARIADO que la música real" if distancia_a_diana > MARGEN_DE_AVISO
                         else "más variado que la música real" if distancia_a_diana < -MARGEN_DE_AVISO
                         else "a la altura de la música real")
            print(f"     diana ({referencia} real, {cuantas_reales} pistas FMA): {diana:.3f}"
                  f"  →  {distancia_a_diana:+.3f}  {veredicto}")
        else:
            print(f"     sin diana: no hay suficientes pistas de '{referencia}' en las referencias FMA"
                  f" ({cuantas_reales} encontradas) — el número de arriba no se puede juzgar solo")
        a, b, valor = pares_ordenados[0]
        print(f"     las dos más iguales:   {nombres[a]} ≈ {nombres[b]}  ({valor:.3f})")
        a, b, valor = pares_ordenados[-1]
        print(f"     las dos más distintas: {nombres[a]} ↔ {nombres[b]}  ({valor:.3f})")
        sospechosas = canciones_sospechosas(nombres, pares, len(vectores))
        if sospechosas:
            print(f"     ⚠ se salen del grupo (¿joya o render anómalo? escuchar antes de contarlas): {', '.join(sospechosas)}")
        print()
        grupos_medidos[nombre_grupo] = (vectores, media)

    if len(grupos_medidos) >= 2:
        print("  ── el control: canciones de géneros DISTINTOS ──")
        print("     (sin esto un 0,98 no se puede leer: podría ser la firma del motor, no falta de variedad)")
        nombres_grupo = list(grupos_medidos)
        peor = None
        for uno, otro in combinations(nombres_grupo, 2):
            vectores_uno, _ = grupos_medidos[uno]
            vectores_otro, _ = grupos_medidos[otro]
            entre = float(np.mean([np.dot(x, y) for x in vectores_uno for y in vectores_otro]))
            print(f"     {uno} ↔ {otro}: {entre:.3f}")
            peor = entre if peor is None else min(peor, entre)
        if peor is not None and peor < 1:
            print()
            print("     CUÁNTA VARIEDAD USAMOS: qué parte de la distancia que el motor SÍ sabe recorrer")
            print("     (la que hay hasta otro género) se recorre dentro de un mismo género.")
            for nombre_grupo, (_, media) in grupos_medidos.items():
                aprovechado = (1 - media) / (1 - peor) if peor < 1 else 0
                print(f"       {nombre_grupo:24s} {aprovechado * 100:5.1f} %")
            print("     En música real (FMA) esa cifra ronda el 70 %: dos canciones del mismo género")
            print("     son casi tan distintas entre sí como lo son dos géneros diferentes.")
        print()


if __name__ == "__main__":
    main()
