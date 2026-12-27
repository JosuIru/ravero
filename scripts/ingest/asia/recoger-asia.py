#!/usr/bin/env python3
"""Recolecta candidatas CC0 de Freesound (página de búsqueda filtrada por licencia, sin API).
Salida: candidatas-asia.json con id, usuario, título, pack, descargas y previa hq."""
import json, re, sys, time, urllib.request, urllib.parse, html
from pathlib import Path

AQUI = Path.cwd()  # carpeta de trabajo FUERA del repo: ahí quedan candidatas, packs y asia-raw/
CONSULTAS = sys.argv[1:] or [
    "koto", "guzheng", "shakuhachi", "pipa", "gayageum", "kayagum", "gamelan", "bonang", "saron",
    "gender gamelan", "gong ageng", "kempul", "kenong", "taiko", "shamisen", "dizi", "xiao flute",
    "janggu", "buk drum korean", "yangqin", "khong wong", "ranat", "shinobue", "biwa", "dan bau",
    "chinese gong", "opera gong", "chinese cymbals", "temple block", "wood fish", "mokugyo", "kane bell",
    "rin bell", "daegeum", "haegeum", "piri", "suona", "sheng", "chang drum", "kendang", "angklung",
    "slenthem", "gambang", "chinese drum", "bangu",
]
FILTRO = 'license:"Creative Commons 0"'

def bajar(url):
    pet = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(pet, timeout=30) as respuesta:
        return respuesta.read().decode("utf-8", "replace")

def analizar(pagina_html, consulta):
    resultados = []
    # cada resultado es un bloque con data-sound-id; lo partimos por esa marca
    trozos = re.split(r'(?=<div[^>]*data-sound-id=")', pagina_html)
    for trozo in trozos:
        coincidencia_id = re.search(r'data-sound-id="(\d+)"', trozo)
        if not coincidencia_id:
            continue
        id_sonido = coincidencia_id.group(1)
        enlace = re.search(r'href="/people/([^/]+)/sounds/%s/" title="([^"]*)"' % id_sonido, trozo)
        previa = re.search(r'previews/(\d+)/(%s_\d+)-lq\.mp3' % id_sonido, trozo)
        if not enlace or not previa:
            continue
        pack = re.search(r'title="Pack: ([^"]*)"', trozo)
        descargas = re.search(r'title="(\d+) downloads"', trozo)
        duracion = re.search(r'(\d+:\d+(?:\.\d+)?)\s*</', trozo)
        etiquetas = re.findall(r'/browse/tags/([^/"]+)/', trozo)
        resultados.append({
            "id": int(id_sonido), "usuario": enlace.group(1), "titulo": html.unescape(enlace.group(2)),
            "pack": html.unescape(pack.group(1)) if pack else None,
            "descargas": int(descargas.group(1)) if descargas else 0,
            "duracion": duracion.group(1) if duracion else None,
            "etiquetas": sorted(set(etiquetas))[:12],
            "previa": f"https://cdn.freesound.org/previews/{previa.group(1)}/{previa.group(2)}-hq.mp3",
            "consulta": consulta,
        })
    return resultados

destino = AQUI / "candidatas-asia.json"
todas = json.loads(destino.read_text()) if destino.exists() else {}
for consulta in CONSULTAS:
    for numero_pagina in (1, 2):
        url = "https://freesound.org/search/?" + urllib.parse.urlencode({"q": consulta, "f": FILTRO, "page": numero_pagina})
        try:
            encontrados = analizar(bajar(url), consulta)
        except Exception as error:
            print("fallo", consulta, numero_pagina, error); break
        for sonido in encontrados:
            todas.setdefault(str(sonido["id"]), sonido)
        print(f"{consulta!r} p{numero_pagina}: {len(encontrados)}"); time.sleep(5.0)
        if len(encontrados) < 15:
            break
        time.sleep(5.0)
destino.write_text(json.dumps(todas, ensure_ascii=False, indent=1))
print("total", len(todas))
