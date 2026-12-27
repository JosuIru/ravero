#!/usr/bin/env python3
"""Dado un id de sonido o un usuario, localiza sus packs y lista los sonidos de cada pack con su licencia.
Uso: packs-asia.py sonido:<id> ... | usuario:<nombre> ... | pack:<usuario>/<id> ..."""
import json, re, sys, time, html, urllib.request
from pathlib import Path

AQUI = Path.cwd()  # carpeta de trabajo FUERA del repo: ahí quedan candidatas, packs y asia-raw/

def bajar(url):
    time.sleep(4.0)
    pet = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(pet, timeout=30) as respuesta:
        return respuesta.read().decode("utf-8", "replace")

def sonidos_de_pagina(pagina_html):
    resultados = []
    for trozo in re.split(r'(?=<div[^>]*data-sound-id=")', pagina_html):
        coincidencia_id = re.search(r'data-sound-id="(\d+)"', trozo)
        if not coincidencia_id:
            continue
        id_sonido = coincidencia_id.group(1)
        enlace = re.search(r'href="/people/([^/]+)/sounds/%s/" title="([^"]*)"' % id_sonido, trozo)
        previa = re.search(r'previews/(\d+)/(%s_\d+)-lq\.mp3' % id_sonido, trozo)
        licencia = re.search(r'title="License: ([^"]*)"', trozo)
        if enlace and previa:
            resultados.append({"id": int(id_sonido), "usuario": enlace.group(1), "titulo": html.unescape(enlace.group(2)),
                               "licencia": licencia.group(1) if licencia else "?",
                               "previa": f"https://cdn.freesound.org/previews/{previa.group(1)}/{previa.group(2)}-hq.mp3"})
    return resultados

def listar_pack(ruta_pack):
    # la página del pack enseña solo 12; el listado completo es la búsqueda por pack_grouping
    portada = bajar(f"https://freesound.org/people/{ruta_pack.split('/')[0]}/packs/{ruta_pack.split('/')[1]}/")
    titulo = re.search(r'<title>([^<]*)</title>', portada)
    titulo = titulo.group(1).strip() if titulo else ruta_pack
    busqueda = re.search(r'href="(/search/\?f=pack_grouping[^"]*)"', portada)
    if not busqueda:
        return titulo, sonidos_de_pagina(portada)
    url_busqueda = "https://freesound.org" + html.unescape(busqueda.group(1)).replace("&g=1", "&g=0")
    todos, vistos, pagina = [], set(), 1
    while pagina <= 10:
        encontrados = [s for s in sonidos_de_pagina(bajar(f"{url_busqueda}&page={pagina}")) if s["id"] not in vistos]
        if not encontrados:
            break
        vistos.update(s["id"] for s in encontrados)
        todos += encontrados
        pagina += 1
    return titulo, todos

salida = AQUI / "packs-asia.json"
memoria = json.loads(salida.read_text()) if salida.exists() else {}
for argumento in sys.argv[1:]:
    tipo, valor = argumento.split(":", 1)
    rutas = []
    if tipo == "sonido":
        candidatas = json.load(open(AQUI / "candidatas-asia.json"))
        usuario = candidatas[valor]["usuario"]
        contenido = bajar(f"https://freesound.org/people/{usuario}/sounds/{valor}/")
        rutas = sorted(set(re.findall(r'/people/([^/"]+/packs/\d+)/', contenido)))
        rutas = [r.replace("/packs/", "/") for r in rutas]
    elif tipo == "usuario":
        contenido = bajar(f"https://freesound.org/people/{valor}/packs/")
        for ruta, nombre in re.findall(r'href="/people/([^/"]+/packs/\d+)/"[^>]*>([^<]+)<', contenido):
            print("  pack de", valor, ":", ruta, html.unescape(nombre).strip())
        continue
    elif tipo == "pack":
        rutas = [valor]
    for ruta in rutas:
        titulo, sonidos = listar_pack(ruta)
        memoria[ruta] = {"titulo": titulo, "sonidos": sonidos}
        licencias = sorted(set(s["licencia"] for s in sonidos))
        print(f"== {ruta} | {titulo} | {len(sonidos)} sonidos | {licencias}")
        print("   " + "; ".join(s["titulo"] for s in sonidos[:60]))
salida.write_text(json.dumps(memoria, ensure_ascii=False, indent=1))
