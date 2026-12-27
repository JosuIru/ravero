#!/usr/bin/env python3
"""
LEE LAS ZONAS REALES DE UN PRESET GM DE UN SOUNDFONT (.sf2).

Por qué existe: al importar instrumentos de FluidR3 me apoyé primero en el nombre
del archivo y luego en `byOriginalPitch` del chunk shdr. Las dos fuentes MIENTEN:
FluidR3 deja byOriginalPitch a 60 en las 1419 muestras, y los nombres siguen
convenciones distintas según el instrumento (unas veces altura científica, otras
"C3=60", y en el bajo directamente cuerda+traste).

La verdad está en los GENERADORES del propio soundfont, que es lo que lee un
sampler de verdad: cada zona de instrumento declara su rango de teclas (gen 43),
su muestra (gen 53), su tono raíz efectivo (gen 58 overridingRootKey) y su
afinación fina (gen 51/52). Este script recorre la jerarquía completa
phdr → pbag → pgen → inst → ibag → igen → shdr y saca esas zonas.

Uso:
  python3 scripts/audit/sf2-preset-zones.py <archivo.sf2> --programa 104
  python3 scripts/audit/sf2-preset-zones.py <archivo.sf2> --listar
"""
import argparse
import struct
from pathlib import Path

GEN_RANGO_TECLAS = 43
GEN_MUESTRA = 53
GEN_RAIZ = 58
GEN_AFINACION_GRUESA = 51
GEN_AFINACION_FINA = 52
GEN_INSTRUMENTO = 41


def leer_chunks(datos):
    """Devuelve {nombre: bytes} de los sub-chunks del pdta/sdta."""
    chunks = {}
    for nombre in (b"phdr", b"pbag", b"pgen", b"inst", b"ibag", b"igen", b"shdr", b"smpl"):
        i = datos.find(nombre)
        if i < 0:
            continue
        tam = struct.unpack("<I", datos[i + 4:i + 8])[0]
        chunks[nombre.decode()] = datos[i + 8:i + 8 + tam]
    return chunks


def zonas_del_programa(ruta, programa, banco=0):
    datos = Path(ruta).read_bytes()
    c = leer_chunks(datos)

    presets = []
    for k in range(len(c["phdr"]) // 38):
        r = c["phdr"][k * 38:(k + 1) * 38]
        nombre = r[:20].split(b"\0")[0].decode("latin-1")
        prog, bank, bag = struct.unpack("<HHH", r[20:26])
        presets.append((nombre, prog, bank, bag))

    muestras = []
    for k in range(len(c["shdr"]) // 46):
        r = c["shdr"][k * 46:(k + 1) * 46]
        nombre = r[:20].split(b"\0")[0].decode("latin-1")
        ini, fin, _bucle_ini, _bucle_fin, rate, raiz, cents, _enlace, tipo = struct.unpack("<IIIIIBbHH", r[20:46])
        muestras.append({"nombre": nombre, "ini": ini, "fin": fin, "rate": rate,
                         "raiz": raiz, "cents": cents, "tipo": tipo})

    def generadores(chunk, desde, hasta):
        salida = {}
        for k in range(desde, hasta):
            op, valor = struct.unpack("<HH", chunk[k * 4:(k + 1) * 4])
            salida[op] = valor
        return salida

    def bolsas(chunk, desde, hasta):
        return [struct.unpack("<HH", chunk[k * 4:(k + 1) * 4]) for k in range(desde, hasta + 1)]

    objetivo = [p for p in presets if p[1] == programa and p[2] == banco]
    if not objetivo:
        return None, []
    nombre_preset, _, _, bag_ini = objetivo[0]
    idx = presets.index(objetivo[0])
    bag_fin = presets[idx + 1][3] if idx + 1 < len(presets) else len(c["pbag"]) // 4

    instrumentos = []
    for gen_ini, gen_fin in [(bolsas(c["pbag"], b, b)[0][0], bolsas(c["pbag"], b + 1, b + 1)[0][0])
                             for b in range(bag_ini, bag_fin)]:
        g = generadores(c["pgen"], gen_ini, gen_fin)
        if GEN_INSTRUMENTO in g:
            instrumentos.append(g[GEN_INSTRUMENTO])

    cabeceras_inst = []
    for k in range(len(c["inst"]) // 22):
        r = c["inst"][k * 22:(k + 1) * 22]
        cabeceras_inst.append((r[:20].split(b"\0")[0].decode("latin-1"),
                               struct.unpack("<H", r[20:22])[0]))

    zonas = []
    for indice in instrumentos:
        ibag_ini = cabeceras_inst[indice][1]
        ibag_fin = cabeceras_inst[indice + 1][1] if indice + 1 < len(cabeceras_inst) else len(c["ibag"]) // 4
        globales = {}
        for b in range(ibag_ini, ibag_fin):
            gi = struct.unpack("<HH", c["ibag"][b * 4:(b + 1) * 4])[0]
            gf = struct.unpack("<HH", c["ibag"][(b + 1) * 4:(b + 2) * 4])[0] \
                if (b + 1) * 4 + 4 <= len(c["ibag"]) else len(c["igen"]) // 4
            g = generadores(c["igen"], gi, gf)
            if GEN_MUESTRA not in g:          # zona GLOBAL del instrumento
                globales = g
                continue
            efectivo = {**globales, **g}
            muestra = muestras[g[GEN_MUESTRA]]
            rango = efectivo.get(GEN_RANGO_TECLAS)
            grave, agudo = (rango & 0xFF, rango >> 8) if rango is not None else (0, 127)
            raiz = efectivo.get(GEN_RAIZ)
            if raiz is None or raiz == 0xFFFF or raiz > 127:
                raiz = muestra["raiz"]
            gruesa = efectivo.get(GEN_AFINACION_GRUESA, 0)
            fina = efectivo.get(GEN_AFINACION_FINA, 0)
            if gruesa > 32767:
                gruesa -= 65536
            if fina > 32767:
                fina -= 65536
            zonas.append({**muestra, "raizEfectiva": raiz, "grave": grave, "agudo": agudo,
                          "centsTotal": muestra["cents"] + fina + gruesa * 100})
    return nombre_preset, zonas


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("soundfont")
    parser.add_argument("--programa", type=int)
    parser.add_argument("--listar", action="store_true")
    args = parser.parse_args()

    if args.listar:
        datos = Path(args.soundfont).read_bytes()
        c = leer_chunks(datos)
        for k in range(len(c["phdr"]) // 38):
            r = c["phdr"][k * 38:(k + 1) * 38]
            nombre = r[:20].split(b"\0")[0].decode("latin-1")
            prog, banco = struct.unpack("<HH", r[20:24])
            if banco == 0 and prog < 128:
                print(f"  GM {prog:3}  {nombre}")
        return 0

    nombre, zonas = zonas_del_programa(args.soundfont, args.programa)
    if not zonas:
        print("preset sin zonas")
        return 1
    print(f"{nombre} (GM {args.programa}) — {len(zonas)} zonas\n")
    print(f"{'muestra':22} {'teclas':>9} {'raiz':>5} {'cents':>6} {'rate':>7} {'tipo':>5}")
    for z in sorted(zonas, key=lambda z: z["raizEfectiva"]):
        print(f"  {z['nombre']:20} {z['grave']:3}-{z['agudo']:<4} {z['raizEfectiva']:5} "
              f"{z['centsTotal']:+6} {z['rate']:7} {z['tipo']:5}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
