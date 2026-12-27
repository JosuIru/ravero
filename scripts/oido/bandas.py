#!/usr/bin/env python3
"""
OÍDO — reparto de energía por bandas, rama contra rama.

La pregunta que contesta: "de lo que suena en este género, ¿cuánto pesa cada
zona del espectro, y cuánto MUEVE el knob que estoy probando?". Es el análisis
que se hacía a mano con numpy en cada A/B (y que en una de esas tandas se leyó
mal: ver abajo).

Uso — lo normal es no llamarlo a mano, sino dejar que `tanda.js` lo llame:
    scripts/oido/bandas.py --wav reportes/oido/wav --ramas base,apagado --semillas 7,33

CÓDIGO DE SALIDA: 1 significa INCOMPLETO (faltaba algún wav), no roto — el análisis de lo que
sí estaba ya se ha impreso y vale. Quien llame a esto tiene que imprimir su stdout ANTES de
mirar el código; `tanda.js` lo hacía con execFileSync a pelo, que lanza con cualquier código
distinto de cero, y así tiraba media hora de renders ya analizados dejando en pantalla un
volcado de bytes (arreglado 2026-09-15).

DOS LECTURAS QUE ENGAÑAN, y por eso se imprimen las dos columnas:

  · El PORCENTAJE de una banda sube cuando BAJA el total, sin que esa banda
    haya ganado nada. Por eso, además del %, va el dB de la banda contra la
    misma banda de la rama de referencia: eso sí dice si creció o menguó.
  · Mover energía no es quitarla. Plegar un sub a la octava de arriba vació la
    banda de 20-40 Hz y pareció una victoria; el total no se movió ni 0,1 dB
    porque la energía se había mudado a la banda de al lado (2026-09-13). La
    columna `total` es la que distingue quitar de mudar.

La referencia es la PRIMERA rama de --ramas. Todo lo demás se compara con ella.
"""
import argparse
import os
import sys

import numpy as np
import soundfile as sf

# Bandas por papel en la mezcla, no por octavas: lo que se pregunta de un tema
# es si tiene retumbe inaudible, suelo, cuerpo, medios o aire.
BANDAS = [
    (20, 40, "sub inaudible"),
    (40, 80, "suelo"),
    (80, 150, "cuerpo"),
    (150, 800, "medios"),
    (800, 4000, "presencia"),
    (4000, 12000, "aire"),
]
VENTANA = 1 << 16   # ~1,5 s a 44,1 kHz: resolución de sobra en el grave (0,7 Hz)


def espectro(ruta):
    """Energía media por bin (Welch simple) + pico y rms de la señal."""
    señal, frecuencia_muestreo = sf.read(ruta)
    if señal.ndim > 1:
        señal = señal.mean(axis=1)
    if len(señal) < VENTANA:
        return None
    ventana = np.hanning(VENTANA)
    acumulado = np.zeros(VENTANA // 2 + 1)
    # `max(1, …)` para que un wav de exactamente una ventana no deje el rango vacío.
    for inicio in range(0, max(1, len(señal) - VENTANA), VENTANA // 2):
        trozo = señal[inicio:inicio + VENTANA] * ventana
        acumulado = acumulado + np.abs(np.fft.rfft(trozo)) ** 2
    frecuencias = np.fft.rfftfreq(VENTANA, 1 / frecuencia_muestreo)
    energia = {}
    for desde, hasta, nombre in BANDAS:
        dentro = (frecuencias >= desde) & (frecuencias < hasta)
        energia[nombre] = float(acumulado[dentro].sum())
    return {
        "bandas": energia,
        "total": float(acumulado.sum()),
        "pico": float(np.abs(señal).max()),
        "rms": float(np.sqrt((señal ** 2).mean())),
    }


def decibelios(valor, referencia):
    if not referencia or not valor:
        return float("nan")
    return 10 * np.log10(valor / referencia)


def main():
    analizador = argparse.ArgumentParser()
    analizador.add_argument("--wav", default="reportes/oido/wav")
    analizador.add_argument("--ramas", required=True, help="etiquetas separadas por coma; la 1ª es la referencia")
    analizador.add_argument("--semillas", required=True)
    analizador.add_argument("--generos", default="")
    args = analizador.parse_args()

    ramas = [r.strip() for r in args.ramas.split(",") if r.strip()]
    semillas = [s.strip() for s in args.semillas.split(",") if s.strip()]
    generos = [g.strip() for g in args.generos.split(",") if g.strip()]

    if not generos:                      # deducir del contenido de la primera rama
        carpeta = os.path.join(args.wav, ramas[0])
        if os.path.isdir(carpeta):
            generos = sorted({f.rsplit("-s", 1)[0] for f in os.listdir(carpeta) if f.endswith(".wav")})

    faltan = []
    for genero in generos:
        for semilla in semillas:
            print(f"\n=== {genero} · semilla {semilla} ===")
            cabecera = f"  {'rama':14s} {'pico':>6s} {'total':>8s}  " + "  ".join(f"{n:>13s}" for _, _, n in BANDAS)
            print(cabecera)
            referencia = None
            for rama in ramas:
                ruta = os.path.join(args.wav, rama, f"{genero}-s{semilla}.wav")
                if not os.path.isfile(ruta):
                    faltan.append(ruta)
                    print(f"  {rama:14s} (sin wav)")
                    continue
                medida = espectro(ruta)
                if medida is None:
                    print(f"  {rama:14s} (wav demasiado corto)")
                    continue
                if referencia is None:
                    referencia = medida
                total_db = decibelios(medida["total"], referencia["total"])
                celdas = []
                for _, _, nombre in BANDAS:
                    porcentaje = 100 * medida["bandas"][nombre] / medida["total"]
                    delta = decibelios(medida["bandas"][nombre], referencia["bandas"][nombre])
                    # % del tema + cuánto ha crecido/menguado ESA banda contra la referencia
                    celdas.append(f"{porcentaje:5.1f}% {delta:+5.2f}" if rama != ramas[0] else f"{porcentaje:5.1f}%      ")
                marca = "" if rama != ramas[0] else "  ← referencia"
                print(f"  {rama:14s} {medida['pico']:6.3f} {total_db:+7.2f}dB  " + "  ".join(celdas) + marca)
    print("\n  % = parte del tema en esa banda · el dB compara ESA banda con la referencia")
    print("  OJO: un % que sube con el total bajando no es una banda que crece, es el resto que mengua.")
    if faltan:
        print(f"\n  ⚠ faltan {len(faltan)} wav:")
        for ruta in faltan[:8]:
            print(f"      {ruta}")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
