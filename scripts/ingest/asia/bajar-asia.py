#!/usr/bin/env python3
"""Descarga las previas hq (128k mp3) de los grupos elegidos a asia-raw/<grupo>/<id>-<titulo>.mp3
y deja asia-raw/indice.json con la procedencia (id, autor, título, licencia) de cada archivo."""
import json, re, time, urllib.request
from pathlib import Path

AQUI = Path.cwd()  # carpeta de trabajo FUERA del repo: ahí quedan candidatas, packs y asia-raw/
RAIZ = AQUI / "asia-raw"
packs = json.load(open(AQUI / "packs-asia.json"))
candidatas = json.load(open(AQUI / "candidatas-asia.json"))

def de_pack(ruta, filtro=None):
    return [s for s in packs[ruta]["sonidos"] if s["licencia"] == "Creative Commons 0" and (not filtro or re.search(filtro, s["titulo"], re.I))]

def sueltas(ids):
    return [dict(candidatas[str(i)], licencia="Creative Commons 0") for i in ids]

GRUPOS = {
    "dizi": de_pack("Hypnotriod/21613"),
    "gayageum": de_pack("spt3125/1534"),
    "gamelan-bali": de_pack("cpolcyn/12954"),
    "demung": de_pack("tedthetrumpet/14"),
    "saron": de_pack("tedthetrumpet/1797"),
    "gongs": de_pack("Logicogonist/13350", r"gong (basic|2\.|-\d+ sem)|sabi|warm gong|bass gong|magyar|french"),
    "taiko": de_pack("Logicogonist/13344", r"taiko") + sueltas([261468, 486140, 486141, 347126, 330563]),
    "dagu": de_pack("sazanami12/45781"),
    "temple-blocks": de_pack("sazanami12/46039"),
    "shakuhachi": [dict(s, licencia="Creative Commons 0") for s in candidatas.values()
                   if s["usuario"] == "PhonosUPF" and re.search(r"shakuhachi (blow|grave|vibrato|attack)", s["titulo"])],
    "koto": sueltas([223956, 223958, 200423]),
}

indice = {}
for grupo, sonidos in GRUPOS.items():
    carpeta = RAIZ / grupo
    carpeta.mkdir(parents=True, exist_ok=True)
    for sonido in sonidos:
        nombre = re.sub(r"[^A-Za-z0-9#._-]+", "_", sonido["titulo"])[:60]
        destino = carpeta / f"{sonido['id']}-{nombre}.mp3"
        if not destino.exists():
            pet = urllib.request.Request(sonido["previa"], headers={"User-Agent": "Mozilla/5.0"})
            with urllib.request.urlopen(pet, timeout=60) as respuesta:
                destino.write_bytes(respuesta.read())
            time.sleep(0.5)
        indice[str(destino.relative_to(RAIZ))] = {k: sonido[k] for k in ("id", "usuario", "titulo", "licencia")}
    print(grupo, len(sonidos))
(RAIZ / "indice.json").write_text(json.dumps(indice, ensure_ascii=False, indent=1))
