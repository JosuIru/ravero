#!/usr/bin/env python3
"""
TOMAS DE KARORYFER — las guitarras eléctricas con todas sus grabaciones por nota.
================================================================================
Los bancos de Karoryfer entraron con una sola toma por nota y capa («solo RR1, el motor tiene su
propio anti-metralleta», a6dec0ade). Ese anti-metralleta no tenía otra toma que dar: alternaba con la
nota VECINA re-afinada. En un chug de rock cada golpe era la MISMA grabación —el «efecto ametralladora»
que delata una guitarra muestreada («las guitarras de rock suenan cutres», queja repetida desde el
10-20)— y el doble de la rítmica, el mismo buffer desafinado.

El cargador ya sabe qué hacer con varias tomas: las agrupa como `layers` de la zona, el cursor las
rota POR NOTA (así que los acordes también rotan) y el doble toma la siguiente (otraTomaDeLaZona).
Faltaba el material. Este script añade al manifest una zona por toma de la fuente —mismo midi, mismo
rango de velocidad— con la MISMA ganancia que se le dio a su toma 1 (la variación entre tomas es la
del guitarrista y se conserva hasta ±1,5 dB; ver --igualar).

Dos formatos de fuente:
  green  data-raw/guitarras-cc0/bg/Samples/green/ord/twang_<nota>_<din>_rr<n>.wav (FLAC 16 bits, tal cual)
  emily  assets/multisamples/raw/emilyguitar/notes/<nota>_<din>_rr<n>.wav, servida como
         guitar-kar-emily_<midi>_v<capa>_rr<n>.flac (24 bits, normalizada al trocear)
  (black, la Höfner, usa el formato de green, pero desde el 10-20 solo suena con un knob:
   no se le añaden tomas para no engordar el deploy.)

Uso (en este orden):
  python3 scripts/muestras/tomas-de-karoryfer.py guitar-kar-emily emily           # informe
  python3 scripts/muestras/tomas-de-karoryfer.py guitar-kar-emily emily --apply   # escribe
  python3 scripts/audit/afinacion-fina.py guitar-kar-emily --apply                # cents por toma
  python3 scripts/muestras/tomas-de-karoryfer.py guitar-kar-emily emily --igualar # gainMul por toma
  python3 scripts/muestras/tomas-de-karoryfer.py guitar-kar-emily emily --sueltas # ruidos de soltar (solo emily)
"""
import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np

REPO = Path(__file__).resolve().parents[2]
# data-raw y raw/ son gitignorados y viven solo en el árbol principal: en un worktree se buscan allí.
RAICES = [REPO, REPO.parent / 'mesa-mezclas']
DESVIO_TOLERADO_DB = 1.5
PICO_MAXIMO = 0.995
NOMBRES_DE_NOTA = ['c', 'db', 'd', 'eb', 'e', 'f', 'gb', 'g', 'ab', 'a', 'bb', 'b']
DINAMICAS_DE_EMILY = ['p', 'mp', 'mf', 'f']   # v0..v3 del manifest


def buscar_carpeta(relativa):
    for raiz in RAICES:
        if (raiz / relativa).is_dir():
            return raiz / relativa
    sys.exit(f'No encuentro {relativa}')


def nombre_de_nota(midi):
    return f'{NOMBRES_DE_NOTA[midi % 12]}{midi // 12 - 1}'


def leer_pcm(ruta, frecuencia=None):
    orden = ['ffmpeg', '-v', 'quiet', '-i', str(ruta), '-ac', '1']
    if frecuencia:
        orden += ['-ar', str(frecuencia)]
    crudo = subprocess.run(orden + ['-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(crudo, dtype=np.float32)


def nivel_del_ataque_db(ruta):
    """RMS de los primeros 300 ms: en un chug o un rasgueo es lo único que llega a oírse."""
    muestras = leer_pcm(ruta, 22050)[:int(0.3 * 22050)]
    return 20 * np.log10(np.sqrt(np.mean(muestras ** 2)) + 1e-9)


class FormatoGreen:
    """El servido es el WAV de la fuente pasado a FLAC de 16 bits, con el mismo nombre."""
    bits = 16
    tomas = 4   # la capa p solo trae 2: las que faltan salen como «sin fuente»

    def __init__(self):
        self.fuente = buscar_carpeta('data-raw/guitarras-cc0/bg/Samples/green/ord')

    def toma_de(self, nombre_servido, numero_de_toma):
        coincidencia = re.match(r'^(.+)_rr1\.flac$', nombre_servido)
        if not coincidencia:
            return None
        return f'{coincidencia.group(1)}_rr{numero_de_toma}.flac'

    def crudo_de(self, nombre_servido):
        return self.fuente / nombre_servido.replace('.flac', '.wav')


class FormatoEmily:
    bits = 24
    tomas = 3

    def __init__(self):
        self.fuente = buscar_carpeta('assets/multisamples/raw/emilyguitar/notes')

    def toma_de(self, nombre_servido, numero_de_toma):
        coincidencia = re.match(r'^(.+)_rr1\.flac$', nombre_servido)
        if not coincidencia:
            return None
        return f'{coincidencia.group(1)}_rr{numero_de_toma}.flac'

    def crudo_de(self, nombre_servido):
        coincidencia = re.match(r'^.+_(\d+)_v(\d)_rr(\d)\.flac$', nombre_servido)
        if not coincidencia:
            sys.exit(f'Nombre de Emily inesperado: {nombre_servido}')
        midi, capa, toma = (int(grupo) for grupo in coincidencia.groups())
        return self.fuente / f'{nombre_de_nota(midi)}_{DINAMICAS_DE_EMILY[capa]}_rr{toma}.wav'


FORMATOS = {'green': FormatoGreen, 'emily': FormatoEmily}


def escribir_toma(formato, zona_rr1, wav_de_la_toma, destino):
    """La toma nueva con la ganancia que se le dio a la toma 1 al trocear. Si así pasara de 0 dBFS,
    se escribe más baja y el resto se devuelve en `gainMul` (el cargador lo aplica por capa)."""
    pico_servido = float(np.max(np.abs(leer_pcm(REPO / zona_rr1['file']))))
    pico_crudo_rr1 = float(np.max(np.abs(leer_pcm(formato.crudo_de(Path(zona_rr1['file']).name)))))
    ganancia_de_la_rr1 = pico_servido / max(pico_crudo_rr1, 1e-9)
    pico_de_la_toma = float(np.max(np.abs(leer_pcm(wav_de_la_toma)))) * ganancia_de_la_rr1
    ganancia_escrita = ganancia_de_la_rr1 * min(1.0, PICO_MAXIMO / max(pico_de_la_toma, 1e-9))
    formato_de_muestra = ['-sample_fmt', 's16'] if formato.bits == 16 else ['-sample_fmt', 's32', '-bits_per_raw_sample', '24']
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(wav_de_la_toma), '-af', f'volume={ganancia_escrita:.6f}',
                    '-c:a', 'flac', *formato_de_muestra, str(destino)], check=True)
    return ganancia_de_la_rr1 / ganancia_escrita


def igualar_tomas(manifest):
    """Las tomas de una misma nota y capa se grabaron con hasta 8,6 dB de diferencia. Un guitarrista
    varía ±1-2 dB golpe a golpe: eso se respeta. Más allá, al rotar suena a nota fallada en mitad del
    chug, así que se acerca cada toma a ±1,5 dB de la mediana de su zona con `gainMul`.
    La toma 1 —la que sonaba hasta ahora— no se toca: se mueven las demás hacia ella si hace falta."""
    zonas = {}
    for zona in manifest['files']:
        if '_release_' in zona['file']:
            continue
        zonas.setdefault(re.sub(r'_rr\d', '', zona['file']), []).append(zona)
    igualadas = 0
    for tomas in zonas.values():
        if len(tomas) < 2:
            continue
        compensacion_de_escritura = [toma.get('__gainMulDeEscritura', 1.0) for toma in tomas]
        niveles = [nivel_del_ataque_db(REPO / toma['file']) + 20 * np.log10(compensacion)
                   for toma, compensacion in zip(tomas, compensacion_de_escritura)]
        mediana = float(np.median(niveles))
        for toma, nivel, compensacion in zip(tomas, niveles, compensacion_de_escritura):
            desvio = nivel - mediana
            exceso = desvio - np.sign(desvio) * DESVIO_TOLERADO_DB if abs(desvio) > DESVIO_TOLERADO_DB else 0.0
            if '_rr1.' in toma['file']:
                continue
            ganancia = compensacion * 10 ** (-exceso / 20)
            if abs(ganancia - 1) > 0.005:
                toma['gainMul'] = round(float(ganancia), 3)
            else:
                toma.pop('gainMul', None)
            igualadas += exceso != 0.0
    return igualadas


def anadir_sueltas(manifest):
    """LA MANO QUE APAGA LAS CUERDAS (2026-11-06). La Emily trae, por nota, 4 tomas del ruido de soltar
    —la mano izquierda levantando el dedo y apagando la cuerda—, que su SFZ dispara al soltar la tecla
    (`trigger=release`, volume −6, amp_random 3, rt_decay 7). Sin él, cada nota de la banda se corta
    con un fundido limpio de sinte: lo que más delata un chug muestreado después de la toma clónica.
    Se escriben con la ganancia de la toma f/rr1 de su nota (la relación nota↔suelta de la grabación)
    y se declaran UNA VEZ POR CAPA con la misma zona que la nota: el cargador las cuelga en
    `zone.releaseBuffers` por clave de zona (los 4 archivos se decodifican una sola vez, por URL) y el
    reductor del móvil las tira antes que nada. El nivel, el azar y el decaimiento viven en
    src/instruments/suelta-de-cuerda.js."""
    fuente = buscar_carpeta('assets/multisamples/raw/emilyguitar/release')
    manifest['files'] = [zona for zona in manifest['files'] if '_release_' not in zona['file']]
    capas_por_nota = {}
    for zona in manifest['files']:
        if '_rr1.' in zona['file']:
            capas_por_nota.setdefault(zona['midi'], []).append(zona)
    sueltas = []
    for midi, capas in sorted(capas_por_nota.items()):
        capa_fuerte = next((z for z in capas if '_v3_' in z['file']), None)
        crudo_fuerte = FormatoEmily().crudo_de(Path(capa_fuerte['file']).name)
        ganancia = (float(np.max(np.abs(leer_pcm(REPO / capa_fuerte['file']))))
                    / max(float(np.max(np.abs(leer_pcm(crudo_fuerte)))), 1e-9))
        for numero_de_toma in range(1, 5):
            crudo = fuente / f'{nombre_de_nota(midi)}_release_rr{numero_de_toma}.wav'
            if not crudo.exists():
                continue
            destino = Path(capa_fuerte['file']).with_name(f'guitar-kar-emily_{midi}_release_rr{numero_de_toma}.flac')
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(crudo), '-af', f'volume={ganancia:.6f}',
                            '-c:a', 'flac', '-sample_fmt', 's32', '-bits_per_raw_sample', '24', str(REPO / destino)], check=True)
            for capa in capas:
                sueltas.append({'file': str(destino), 'midi': capa['midi'], 'midiHigh': capa['midiHigh'],
                                'velLow': capa['velLow'], 'velHigh': capa['velHigh']})
    manifest['files'].extend(sueltas)
    return len({z['file'] for z in sueltas}), len(sueltas)


def main():
    argumentos = [a for a in sys.argv[1:] if not a.startswith('--')]
    if len(argumentos) != 2 or argumentos[1] not in FORMATOS:
        sys.exit(__doc__)
    nombre_banco, nombre_formato = argumentos
    ruta_manifest = REPO / 'assets' / 'multisamples' / f'{nombre_banco}-manifest.json'
    manifest = json.loads(ruta_manifest.read_text())
    if '--sueltas' in sys.argv:
        archivos, entradas = anadir_sueltas(manifest)
        ruta_manifest.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + '\n')
        print(f'{nombre_banco}: {archivos} sueltas en {entradas} entradas (una por capa)')
        return
    if '--igualar' in sys.argv:
        igualadas = igualar_tomas(manifest)
        ruta_manifest.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + '\n')
        print(f'{nombre_banco}: {igualadas} tomas acercadas a ±{DESVIO_TOLERADO_DB} dB de su zona')
        return
    formato = FORMATOS[nombre_formato]()

    archivos_presentes = {Path(zona['file']).name for zona in manifest['files']}
    zonas_nuevas = []
    sin_fuente = []
    for zona in manifest['files']:
        if '_release_' in zona['file']:
            continue
        for numero_de_toma in range(2, formato.tomas + 1):
            nombre_toma = formato.toma_de(Path(zona['file']).name, numero_de_toma)
            if not nombre_toma or nombre_toma in archivos_presentes:
                continue
            wav_de_la_toma = formato.crudo_de(nombre_toma)
            if not wav_de_la_toma.exists():
                sin_fuente.append(nombre_toma)
                continue
            # Copia de la zona sin su afinación ni su igualación: son de la toma 1. gainMulCapa sí
            # se hereda: es de la CAPA (la dinámica en orden), no de la grabación.
            zona_de_la_toma = {clave: valor for clave, valor in zona.items()
                               if clave not in ('centsDeAfinacion', 'gainMul', '__gainMulDeEscritura')}
            zona_de_la_toma['file'] = str(Path(zona['file']).with_name(nombre_toma))
            zonas_nuevas.append((zona, zona_de_la_toma, wav_de_la_toma))

    print(f'{nombre_banco}: {len(manifest["files"])} zonas, {len(zonas_nuevas)} tomas nuevas, '
          f'{len(sin_fuente)} sin fuente {sin_fuente[:4]}')
    if '--apply' not in sys.argv:
        return
    for zona_rr1, zona_de_la_toma, wav_de_la_toma in zonas_nuevas:
        compensacion = escribir_toma(formato, zona_rr1, wav_de_la_toma, REPO / zona_de_la_toma['file'])
        if compensacion > 1.0005:
            # Se guarda aparte para que --igualar sea idempotente: gainMul = escritura × igualación.
            zona_de_la_toma['gainMul'] = zona_de_la_toma['__gainMulDeEscritura'] = round(compensacion, 3)
    # Tomas juntas tras su toma 1: el orden del manifest es el de la precarga por cobertura.
    manifest['files'].extend(zona for _, zona, _ in zonas_nuevas)

    def sin_toma(zona):
        return re.sub(r'_rr\d', '', Path(zona['file']).name)
    orden_original = {sin_toma(z): i for i, z in enumerate(manifest['files']) if '_rr1' in z['file']}
    manifest['files'].sort(key=lambda z: (orden_original.get(sin_toma(z), 1e9), z['file']))
    ruta_manifest.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + '\n')
    print(f'escrito: {len(manifest["files"])} zonas')


if __name__ == '__main__':
    main()
