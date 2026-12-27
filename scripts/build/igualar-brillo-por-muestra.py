#!/usr/bin/env python3
"""IGUALAR EL BRILLO POR MUESTRA (2026-11-12, el usuario: el violín «suena a gaita, muy chillón», y con el cuerpo
corregido «igual de mal»). Responde a: ¿por qué unas notas del banco suenan mucho más chillonas que sus vecinas?

Medido en el violín de U Iowa: la energía sobre 1,8 kHz salta de 0,29 (Si4) a 0,80 (Do5 ff), de 0,06 a 0,74 entre la
pp y la mf de Do#5, y Re5-Fa#5 (donde vive un reel en Re) quedan en 0,65-0,86 frente al 0,28 de Sol5. Cada toma se
grabó por separado (cuerda, arco, micro) y cada pocas notas el violín se vuelve otro instrumento, más ácido: en una
canción, el brillo de Ravero varía 3× más que el de un violín real (Medley) y 8× más que las cuerdas de producción.
Ecualizar el violín entero no lo arregla (el usuario lo oyó: «igual de mal») porque el problema son NOTAS.

Qué hace: mide el brillo de cada archivo del manifiesto (0,05-1,0 s: ataque y primer sostenido, lo que suena en una
nota de reel), ajusta una curva SUAVE por altura (mediana móvil ±3 semitonos + suavizado) y un desvío medio por capa
(la ff sigue siendo más brillante que la pp), y escribe en cada archivo `brilloDb`: la ganancia de un estante de
agudos a 1,8 kHz (el `highshelf` de WebAudio, pendiente 1) que lleva la muestra a su curva. Comprueba el resultado
filtrando el audio con ese mismo estante. Lo lee sampler-bank-loading.js y lo aplica trigger-one-shot.js.

Uso: ~/.local/share/mesa-ia/.venv/bin/python scripts/build/igualar-brillo-por-muestra.py assets/multisamples/violin-manifest.json [--escribir]
"""
import json
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import lfilter

RAIZ = Path(__file__).resolve().parents[2]
FRECUENCIA_DEL_ESTANTE = 1800.0
TOPE_DB = 6.0   # suave: con 9 dB la mitad de las agudas se iban al tope
# Por encima de Mi6 la fundamental pasa de 1,3 kHz y la energía sobre 1,8 kHz deja de medir el color (es la nota
# misma): esas no se tocan.
NOTA_MAS_ALTA = 88
VECINOS_SEMITONOS = 3


def brillo(audio, sr):
    tramo = audio[int(0.05 * sr):int(1.0 * sr)]
    if len(tramo) < 2048:
        tramo = audio
    potencia = np.abs(np.fft.rfft(tramo * np.hanning(len(tramo)))) ** 2
    frecuencias = np.fft.rfftfreq(len(tramo), 1 / sr)
    util = (frecuencias > 30) & (frecuencias < 10000)
    return float(potencia[util & (frecuencias > FRECUENCIA_DEL_ESTANTE)].sum() / (potencia[util].sum() + 1e-20))


def estante(audio, sr, ganancia_db):
    """El highshelf de WebAudio (Audio EQ Cookbook, S = 1)."""
    amplitud = 10 ** (ganancia_db / 40)
    omega = 2 * np.pi * FRECUENCIA_DEL_ESTANTE / sr
    alfa = np.sin(omega) / 2 * np.sqrt(2)   # pendiente S = 1
    coseno, raiz = np.cos(omega), 2 * np.sqrt(amplitud) * alfa
    b = [amplitud * ((amplitud + 1) + (amplitud - 1) * coseno + raiz), -2 * amplitud * ((amplitud - 1) + (amplitud + 1) * coseno),
         amplitud * ((amplitud + 1) + (amplitud - 1) * coseno - raiz)]
    a = [(amplitud + 1) - (amplitud - 1) * coseno + raiz, 2 * ((amplitud - 1) - (amplitud + 1) * coseno), (amplitud + 1) - (amplitud - 1) * coseno - raiz]
    return lfilter(np.array(b) / a[0], np.array(a) / a[0], audio)


def logito(p):
    p = np.clip(p, 0.005, 0.995)
    return np.log(p / (1 - p))


def capas_del_banco(entradas):
    """La capa de cada archivo = el puesto de su velHigh entre los del banco. Con umbrales fijos (42/84) el trombón
    (42/85/127) y la flauta travesera (85/127) juntaban dos capas en una, y la ff de un metal ES más brillante."""
    altas = sorted({entrada.get("velHigh", 127) for entrada in entradas})
    return lambda entrada: altas.index(entrada.get("velHigh", 127))


def capa_de(entrada):   # para quien mida un solo archivo sin el banco (umbrales del violín de Iowa)
    alta = entrada.get("velHigh", 127)
    return 0 if alta <= 42 else (1 if alta <= 84 else 2)


def main():
    ruta = RAIZ / sys.argv[1]
    escribir = "--escribir" in sys.argv
    texto = ruta.read_text()
    manifiesto = json.loads(texto)
    # El sangrado del manifest tal cual estaba: cada banco lo escribió su script, y reescribirlo con otro hace un diff
    # de miles de líneas donde solo cambia brilloDb.
    segunda_linea = texto.split("\n")[1] if "\n" in texto else ""
    sangrado = len(segunda_linea) - len(segunda_linea.lstrip(" ")) or None
    filas = []
    capa_de_esta = capas_del_banco([e for e in manifiesto["files"] if isinstance(e, dict) and "midi" in e])
    for entrada in manifiesto["files"]:
        if not isinstance(entrada, dict) or "midi" not in entrada or not (RAIZ / entrada["file"]).exists():
            continue
        audio, sr = sf.read(RAIZ / entrada["file"], always_2d=True)
        mono = audio.mean(axis=1)
        filas.append({"entrada": entrada, "mono": mono, "sr": sr, "midi": entrada["midi"], "capa": capa_de_esta(entrada), "brillo": brillo(mono, sr)})
    midis = np.array([f["midi"] for f in filas], dtype=float)
    valores = logito(np.array([f["brillo"] for f in filas]))
    capas = np.array([f["capa"] for f in filas])
    # Curva por altura: mediana de los vecinos (todas las capas), y después media móvil para que no tenga escalones.
    rejilla = np.arange(midis.min(), midis.max() + 1)
    mediana = np.array([np.median(valores[np.abs(midis - nota) <= VECINOS_SEMITONOS]) for nota in rejilla])
    suave = np.convolve(np.pad(mediana, 2, mode="edge"), np.ones(5) / 5, mode="valid")
    curva = np.interp(midis, rejilla, suave)
    desvio_por_capa = {capa: float(np.median((valores - curva)[capas == capa])) for capa in set(capas)}
    print(f"desvío medio por capa (logito): {desvio_por_capa}")
    cambios = []
    for fila, objetivo_logito in zip(filas, curva + np.array([desvio_por_capa[c] for c in capas])):
        if fila["midi"] > NOTA_MAS_ALTA:
            fila["entrada"].pop("brilloDb", None)
            continue
        objetivo = 1 / (1 + np.exp(-objetivo_logito))
        # La ganancia que llevaría la energía sobre 1,8 kHz al objetivo si el estante fuese un escalón; se corrige
        # midiendo con el estante de verdad (es suave: en 1,8 kHz solo da la mitad de la ganancia).
        ganancia = 10 * np.log10(objetivo * (1 - fila["brillo"]) / (max(fila["brillo"], 1e-4) * (1 - objetivo)))
        for _ in range(4):
            ganancia = float(np.clip(ganancia, -TOPE_DB, TOPE_DB))
            obtenido = brillo(estante(fila["mono"], fila["sr"], ganancia), fila["sr"])
            error = logito(objetivo) - logito(obtenido)
            if abs(error) < 0.05:
                break
            ganancia += 10 * np.log10(np.e) * error
        ganancia = round(float(np.clip(ganancia, -TOPE_DB, TOPE_DB)), 1)
        obtenido = brillo(estante(fila["mono"], fila["sr"], ganancia), fila["sr"])
        cambios.append((fila["midi"], fila["capa"], fila["brillo"], objetivo, obtenido, ganancia))
        if escribir:
            if abs(ganancia) >= 0.5:
                fila["entrada"]["brilloDb"] = ganancia
            else:
                fila["entrada"].pop("brilloDb", None)
    for midi, capa, antes, objetivo, despues, ganancia in sorted(cambios):
        print(f"MIDI {midi:3d} v{capa}  brillo {antes:.2f} → {despues:.2f} (objetivo {objetivo:.2f})  estante {ganancia:+5.1f} dB")
    def saltos(indice):
        """Mediana del salto de brillo entre notas vecinas (≤2 semitonos) DE LA MISMA CAPA."""
        diferencias = []
        for capa in {fila[1] for fila in cambios}:
            de_la_capa = sorted(fila for fila in cambios if fila[1] == capa)
            diferencias += [abs(logito(a[indice]) - logito(b[indice])) for a, b in zip(de_la_capa, de_la_capa[1:]) if b[0] - a[0] <= 2]
        return float(np.median(diferencias))
    print(f"salto mediano de brillo entre notas vecinas de la misma capa (logito): antes {saltos(2):.2f} · después {saltos(4):.2f}")
    if escribir:
        manifiesto["__brillo"] = "brilloDb por archivo: scripts/build/igualar-brillo-por-muestra.py (2026-11-12)"
        ruta.write_text(json.dumps(manifiesto, ensure_ascii=False, indent=sangrado) + "\n")
        print(f"→ {ruta.relative_to(RAIZ)}")


if __name__ == "__main__":
    main()
