"""Sigue la altura de cada archivo por tramos (YIN simplificado) y dice cuánto se mantiene una nota."""
import sys, subprocess, math, numpy as np
FS = 22050
def leer(ruta):
    crudo = subprocess.run(["ffmpeg", "-v", "quiet", "-i", ruta, "-ac", "1", "-ar", str(FS), "-f", "f32le", "-"], capture_output=True).stdout
    return np.frombuffer(crudo, dtype=np.float32)
def yin(tramo, minimo=90, maximo=2600):
    tau_min, tau_max = FS // maximo, FS // minimo
    diferencia = np.array([np.sum((tramo[:-tau_max] - tramo[tau:tau + len(tramo) - tau_max]) ** 2) for tau in range(tau_max)])
    acumulada = diferencia[1:] * np.arange(1, tau_max) / np.maximum(np.cumsum(diferencia[1:]), 1e-12)
    for tau in range(tau_min, tau_max - 1):
        if acumulada[tau - 1] < 0.15:
            while tau < tau_max - 2 and acumulada[tau] < acumulada[tau - 1]:
                tau += 1
            return FS / tau, acumulada[tau - 2]
    return None, 1
for ruta in sys.argv[1:]:
    audio = leer(ruta); energia_max = np.max(np.abs(audio)) + 1e-9
    alturas = []
    for inicio in range(0, len(audio) - 2048, 1024):
        tramo = audio[inicio:inicio + 2048]
        if np.max(np.abs(tramo)) < energia_max * 0.1: continue
        frecuencia, _ = yin(tramo)
        if frecuencia: alturas.append(69 + 12 * math.log2(frecuencia / 440))
    if len(alturas) < 5:
        print(f"{ruta.split('/')[-1][:44]:44} sin altura ({len(alturas)} tramos)"); continue
    alturas = np.array(alturas); mediana = np.median(alturas)
    estables = np.mean(np.abs(alturas - mediana) < 0.3)
    nombre = ["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"][int(round(mediana)) % 12] + str(int(round(mediana)) // 12 - 1)
    print(f"{ruta.split('/')[-1][:44]:44} {nombre:4}{(mediana - round(mediana)) * 100:+4.0f}c  estable={estables:.0%} tramos={len(alturas)}")
