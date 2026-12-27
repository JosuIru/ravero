#!/usr/bin/env python3
"""
PODAR DEL PAQUETE LO QUE NADIE PIDE (2026-09-16).

Medido el 2026-09-16: **471 MB de los 1.188 del paquete** eran carpetas de samples que
ningún manifest publicado nombra — el 40 %. Dos familias, las dos generadas por el propio
flujo de trabajo:

  · Las carpetas PRE-BUCLE. `hornear-loops.py` escribe `<banco>-loop/` y reapunta el
    manifest ahí; la carpeta original se queda en disco como material de reconstrucción.
    Es correcto que siga en `assets/`, pero no pinta nada en el hosting.
  · Los bancos SUSTITUIDOS. Al cambiar un banco por otro mejor, el viejo deja de estar en
    ningún manifest pero nadie lo borra: pasó con los cuatro de VSCO-2 que reemplazó U Iowa.

La lista de exclusión a mano (`assets-excluidos-deploy.txt`) no sirve para esto: hay que
acordarse de escribir en ella cada vez, y la historia del repo dice que no nos acordamos —
tres tandas de "falsas huérfanas" y 482 MB no redistribuibles publicados durante meses.
Esto lo CALCULA: cruza los `files` de todos los manifests del paquete contra las carpetas
que hay, y borra las que nadie nombra.

NO BASTA CON MIRAR LOS MANIFESTS, y esto casi cuesta las baterías (2026-09-16, cazado en
revisión el mismo día): el motor carga los KITS por ruta LITERAL desde el código
(`real-drum-samples.js`: KIT_DIR = "…/ready-lite/drumkit"), sin manifest ninguno, y
construye el nombre del fichero con una plantilla — así que ni el manifest los nombra ni
`deploy-samples-presentes` los ve (su informe lo dice: "1 ruta con plantilla ${…} no
verificable"). La primera versión de esto borró los diez kits del paquete y el guardián dio
el visto bueno. Es la misma trampa de las "falsas huérfanas" que ya mordió tres veces a este
repo: **"no lo cita un manifest" NO significa "nadie lo usa"**.

Así que el conjunto protegido son DOS cosas: lo que nombran los manifests Y lo que el código
cita literalmente. Es seguro por construcción: solo mira el árbol de despliegue, nunca
`assets/`, y lo que borra se regenera con un rsync. Vive DENTRO de `deploy:preparar`.

Uso:  python3 scripts/deploy/podar-carpetas-huerfanas.py [--arbol web-deploy] [--dry-run]
"""
import argparse, json, os, re, shutil, subprocess, sys

RAIZ = os.path.join(os.path.dirname(__file__), "..", "..")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--arbol", default="web-deploy")
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    base = os.path.join(RAIZ, args.arbol, "assets", "multisamples")
    ready = os.path.join(base, "ready-lite")
    if not os.path.isdir(ready):
        print(f"(sin {args.arbol}: nada que podar)")
        return

    nombradas = set()
    for fichero in os.listdir(base):
        if not fichero.endswith("-manifest.json"):
            continue
        try:
            manifest = json.load(open(os.path.join(base, fichero), encoding="utf8"))
        except Exception as error:
            print(f"  ⚠ {fichero} ilegible ({error}): se PARA por precaución")
            sys.exit(1)
        for entrada in manifest.get("files", []):
            partes = str(entrada.get("file", "")).split("/")
            if len(partes) > 3:
                nombradas.add(partes[3])

    if not nombradas:
        print("  ⚠ ningún manifest nombra carpetas: se para (algo va mal)")
        sys.exit(1)

    # …y las que el CÓDIGO cita por ruta literal (los kits de batería y las texturas no
    # tienen manifest: se cargan con el nombre del fichero construido a mano).
    citadas = set()
    try:
        salida = subprocess.run(
            ["grep", "-rhoE", "ready-lite/[A-Za-z0-9_-]+", "src", "app.js", "index.html", "scripts"],
            cwd=RAIZ, capture_output=True, text=True).stdout
        for linea in salida.splitlines():
            trozo = linea.strip().split("/", 1)
            if len(trozo) == 2 and trozo[1]:
                citadas.add(trozo[1])
    except Exception as error:
        print(f"  ⚠ no se pudo leer el código ({error}): se PARA por precaución")
        sys.exit(1)
    if not citadas:
        print("  ⚠ el código no cita ninguna carpeta: se para (el grep no funcionó)")
        sys.exit(1)
    protegidas = nombradas | citadas

    borradas, megas = [], 0
    for carpeta in sorted(os.listdir(ready)):
        ruta = os.path.join(ready, carpeta)
        if not os.path.isdir(ruta) or carpeta in protegidas:
            continue
        tam = sum(os.path.getsize(os.path.join(raiz, f))
                  for raiz, _, ficheros in os.walk(ruta) for f in ficheros)
        megas += tam / 1e6
        borradas.append((carpeta, tam / 1e6))
        if not args.dry_run:
            shutil.rmtree(ruta)

    # VERIFICACIÓN FINAL, la que faltaba: que todas las carpetas que el código cita sigan
    # en el paquete y con ficheros dentro. `deploy-samples-presentes` no las ve porque su
    # nombre de fichero se construye con plantilla; sin esto, un fallo aquí se publica.
    vacias = []
    for carpeta in sorted(citadas):
        ruta = os.path.join(ready, carpeta)
        if not os.path.isdir(ruta):
            continue                      # el código la cita pero no existe ni en assets/: no es cosa de la poda
        if not any(ficheros for _, _, ficheros in os.walk(ruta)):
            vacias.append(carpeta)
    if vacias:
        print("  ✗ CARPETAS CITADAS POR EL CÓDIGO QUE QUEDARON VACÍAS:")
        for carpeta in vacias:
            print(f"      {carpeta}")
        sys.exit(1)

    if not borradas:
        print(f"DEPLOY · poda de huérfanas — nada que podar "
              f"({len(nombradas)} en manifests + {len(citadas)} citadas por el código).")
        return
    print(f"DEPLOY · poda de huérfanas — {len(borradas)} carpeta(s), {megas:.0f} MB"
          f"{' (simulación)' if args.dry_run else ' fuera del paquete'}")
    for carpeta, mb in sorted(borradas, key=lambda x: -x[1])[:10]:
        print(f"    {mb:7.1f} MB  {carpeta}")


main()
