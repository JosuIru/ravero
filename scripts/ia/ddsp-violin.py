#!/usr/bin/env python3
"""IA · DDSP, paso 2: el violín neuronal — de (f0, loudness) al sonido de un violín real.

F3 de docs/PLAN-IA-2026-11-09.md. Síntesis diferenciable (DDSP, Engel et al. 2020) escrita a
mano en PyTorch, sin la librería de Google (TensorFlow, pesada) ni dependencias nuevas:

  decodificador (f0, loudness) ──► amplitud + reparto de 100 armónicos + 65 bandas de ruido
                                       │                      │
                            oscilador armónico aditivo   ruido filtrado por cuadro
                                       └──────────┬───────────┘
                                             reverb aprendida (sala de la grabación)
                                                  ▼
                              pérdida espectral multiescala contra el violín real

Por qué sirve donde el sampler falla: el arco que crece, el vibrato que cambia y el legato son
CURVAS continuas de f0 y nivel; el modelo las sigue cuadro a cuadro, mientras que una muestra
es una foto fija que se estira. Y Ravero ya tiene esas curvas: por eso el modo `transferir`
toma un bounce del violín de Ravero (o cualquier wav monofónico), le saca f0 y loudness con
CREPE y lo vuelve a tocar con este violín. Esa es la prueba de oído del piloto.

Uso:
  ddsp-violin.py entrenar [--sr 16000] [--epocas 30] [--nombre violin]
  ddsp-violin.py transferir <entrada.wav> <salida.wav> [--nombre violin] [--ajustar-nivel]
Modelos en ~/.local/share/mesa-ia/modelos/ddsp-<nombre>.pt; ejemplos en ~/.local/share/mesa-ia/salidas/.
"""
import argparse
import json
import math
import random
from pathlib import Path

import numpy as np
import soundfile as sf
import torch
import torch.nn as nn
import torch.nn.functional as F

BASE = Path.home() / ".local/share/mesa-ia"
MODELOS = BASE / "modelos"
SALIDAS = BASE / "salidas"
DISPOSITIVO = "cuda" if torch.cuda.is_available() else "cpu"
N_ARMONICOS = 100
N_BANDAS_RUIDO = 65
TAMANO_OCULTO = 512
SEGUNDOS_POR_EJEMPLO = 2.9      # los clips de Medley duran 2,97 s


# ---------------------------------------------------------------- datos

class ClipsDDSP(torch.utils.data.Dataset):
    def __init__(self, carpeta, clips, hop, cuadros):
        self.carpeta, self.clips, self.hop, self.cuadros = carpeta, clips, hop, cuadros

    def __len__(self):
        return len(self.clips)

    def __getitem__(self, indice):
        datos = np.load(self.carpeta / self.clips[indice]["archivo"])
        f0, loud = datos["f0"], datos["loudness"]
        audio = datos["audio"].astype(np.float32) / 32767.0
        inicio = random.randint(0, max(0, len(f0) - self.cuadros))
        f0 = f0[inicio:inicio + self.cuadros]
        loud = loud[inicio:inicio + self.cuadros]
        audio = audio[inicio * self.hop:(inicio + self.cuadros) * self.hop]
        if len(f0) < self.cuadros:  # clip corto: se rellena con silencio
            f0 = np.pad(f0, (0, self.cuadros - len(f0)), mode="edge")
            loud = np.pad(loud, (0, self.cuadros - len(loud)), constant_values=-120.0)
            audio = np.pad(audio, (0, self.cuadros * self.hop - len(audio)))
        return torch.from_numpy(f0), torch.from_numpy(loud), torch.from_numpy(audio)


# ---------------------------------------------------------------- sintetizadores

def sigmoide_exponencial(x):
    """Escala de DDSP: positiva, con mucho recorrido abajo (−100 dB) y techo suave en 2."""
    return 2.0 * torch.sigmoid(x) ** math.log(10.0) + 1e-7


def sintetizar_armonicos(f0_hz, amplitud, reparto, sr, hop):
    """Suma de senos con frecuencias k·f0. Controles a 250 Hz → audio por interpolación lineal.
    Los armónicos por encima de Nyquist se anulan ANTES de normalizar el reparto: si no, una nota
    aguda perdería nivel al perder armónicos."""
    lote, cuadros, _ = reparto.shape
    indices = torch.arange(1, N_ARMONICOS + 1, device=f0_hz.device).view(1, 1, -1)
    frecuencias = f0_hz.unsqueeze(-1) * indices                                  # (B, T, H)
    reparto = reparto * (frecuencias < sr / 2).float()
    reparto = reparto / (reparto.sum(dim=-1, keepdim=True) + 1e-7)
    muestras = cuadros * hop
    subir = lambda x: F.interpolate(x.transpose(1, 2), size=muestras, mode="linear", align_corners=False).transpose(1, 2)
    frecuencias_audio = subir(frecuencias)
    amplitudes_audio = subir(amplitud.unsqueeze(-1) * reparto)
    fase = torch.cumsum(2 * math.pi * frecuencias_audio / sr, dim=1)
    return (amplitudes_audio * torch.sin(fase)).sum(dim=-1)                       # (B, N)


def sintetizar_ruido(magnitudes, hop, largo_fir=128):
    """Ruido blanco filtrado por cuadro: de cada cuadro salen 65 magnitudes → FIR de fase lineal
    (ventana Hann) → se filtra un trozo de ruido de `hop` muestras → overlap-add."""
    lote, cuadros, _ = magnitudes.shape
    respuesta = torch.fft.irfft(magnitudes, n=largo_fir)                          # (B, T, L) fase cero
    respuesta = torch.roll(respuesta, largo_fir // 2, dims=-1) * torch.hann_window(largo_fir, device=magnitudes.device)
    ruido = torch.rand(lote, cuadros, hop, device=magnitudes.device) * 2 - 1
    largo_conv = hop + largo_fir - 1
    n_fft = 1 << (largo_conv - 1).bit_length()
    filtrado = torch.fft.irfft(torch.fft.rfft(ruido, n=n_fft) * torch.fft.rfft(respuesta, n=n_fft), n=n_fft)[..., :largo_conv]
    # Overlap-add con fold: cada cuadro aporta `largo_conv` muestras desplazadas `hop`.
    salida = F.fold(filtrado.transpose(1, 2), output_size=(1, (cuadros - 1) * hop + largo_conv), kernel_size=(1, largo_conv), stride=(1, hop))
    return salida.view(lote, -1)[:, :cuadros * hop]


class ReverbAprendida(nn.Module):
    """La sala de la grabación: respuesta al impulso de 1 s aprendida, con la muestra 0 fija (seco)."""

    def __init__(self, sr):
        super().__init__()
        largo = sr
        decaimiento = torch.exp(-torch.arange(largo).float() / (sr * 0.25))
        self.respuesta = nn.Parameter(torch.randn(largo - 1) * 1e-3 * decaimiento[1:])

    def forward(self, seco):
        respuesta = torch.cat([torch.ones(1, device=seco.device), self.respuesta])
        n_fft = 1 << (seco.shape[-1] + len(respuesta) - 2).bit_length()
        mojado = torch.fft.irfft(torch.fft.rfft(seco, n=n_fft) * torch.fft.rfft(respuesta, n=n_fft), n=n_fft)
        return mojado[..., : seco.shape[-1]]


# ---------------------------------------------------------------- modelo

def bloque_mlp(entrada, salida=TAMANO_OCULTO):
    return nn.Sequential(nn.Linear(entrada, salida), nn.LayerNorm(salida), nn.LeakyReLU(),
                         nn.Linear(salida, salida), nn.LayerNorm(salida), nn.LeakyReLU(),
                         nn.Linear(salida, salida), nn.LayerNorm(salida), nn.LeakyReLU())


class ViolinDDSP(nn.Module):
    def __init__(self, sr, hop, loudness_media, loudness_desviacion):
        super().__init__()
        self.sr, self.hop = sr, hop
        self.register_buffer("loudness_media", torch.tensor(float(loudness_media)))
        self.register_buffer("loudness_desviacion", torch.tensor(float(loudness_desviacion)))
        self.mlp_f0 = bloque_mlp(1)
        self.mlp_loud = bloque_mlp(1)
        self.gru = nn.GRU(2 * TAMANO_OCULTO, TAMANO_OCULTO, batch_first=True)
        self.mlp_salida = bloque_mlp(TAMANO_OCULTO + 2)
        self.cabeza = nn.Linear(TAMANO_OCULTO, 1 + N_ARMONICOS + N_BANDAS_RUIDO)
        self.reverb = ReverbAprendida(sr)

    def controles(self, f0_hz, loudness_db):
        # f0 en semitonos normalizados (la red razona por intervalos, no por hercios) y loudness tipificada.
        f0_norm = (12 * torch.log2(f0_hz.clamp_min(1.0) / 440.0) + 69) / 127.0
        loud_norm = (loudness_db - self.loudness_media) / (self.loudness_desviacion + 1e-6)
        return f0_norm.unsqueeze(-1), loud_norm.unsqueeze(-1)

    def forward(self, f0_hz, loudness_db, con_reverb=True):
        f0_norm, loud_norm = self.controles(f0_hz, loudness_db)
        oculto = torch.cat([self.mlp_f0(f0_norm), self.mlp_loud(loud_norm)], dim=-1)
        oculto, _ = self.gru(oculto)
        oculto = self.mlp_salida(torch.cat([oculto, f0_norm, loud_norm], dim=-1))
        salida = self.cabeza(oculto)
        amplitud = sigmoide_exponencial(salida[..., 0])
        reparto = sigmoide_exponencial(salida[..., 1:1 + N_ARMONICOS])
        ruido = sigmoide_exponencial(salida[..., 1 + N_ARMONICOS:] - 5.0)   # el ruido arranca bajo
        audio = sintetizar_armonicos(f0_hz, amplitud, reparto, self.sr, self.hop) + sintetizar_ruido(ruido, self.hop)
        return self.reverb(audio) if con_reverb else audio


def perdida_espectral(generado, real, tamanos=(2048, 1024, 512, 256, 128, 64)):
    """Multiescala: las ventanas grandes juzgan la afinación y el reparto de armónicos; las pequeñas,
    los ataques del arco. Lineal + logarítmica para que importen tanto el cuerpo como las colas."""
    total = torch.zeros((), device=generado.device)
    for n_fft in tamanos:
        ventana = torch.hann_window(n_fft, device=generado.device)
        mag = lambda x: torch.stft(x, n_fft, hop_length=n_fft // 4, window=ventana, return_complex=True).abs()
        mag_generado, mag_real = mag(generado), mag(real)
        total = total + (mag_generado - mag_real).abs().mean() + (torch.log(mag_generado + 1e-7) - torch.log(mag_real + 1e-7)).abs().mean()
    return total


# ---------------------------------------------------------------- entrenar

def entrenar(argumentos):
    random.seed(argumentos.semilla)
    torch.manual_seed(argumentos.semilla)
    carpeta = BASE / f"datos/ddsp-violin/{argumentos.sr}"
    indice = json.loads((carpeta / "indice.json").read_text())
    hop = indice["hop"]
    cuadros = int(SEGUNDOS_POR_EJEMPLO * argumentos.sr / hop)
    canciones = sorted({clip["cancion"] for clip in indice["clips"]})
    random.Random(argumentos.semilla).shuffle(canciones)
    de_validacion = set(canciones[: max(1, len(canciones) // 9)])
    entrena = [clip for clip in indice["clips"] if clip["cancion"] not in de_validacion]
    valida = [clip for clip in indice["clips"] if clip["cancion"] in de_validacion]
    print(f"{len(entrena)} clips para entrenar · {len(valida)} de validación ({len(de_validacion)} canciones apartadas) · {cuadros} cuadros × hop {hop}")
    cargador = torch.utils.data.DataLoader(ClipsDDSP(carpeta, entrena, hop, cuadros), batch_size=argumentos.lote, shuffle=True, num_workers=4, drop_last=True, persistent_workers=True)
    cargador_valida = torch.utils.data.DataLoader(ClipsDDSP(carpeta, valida, hop, cuadros), batch_size=argumentos.lote, num_workers=2)

    modelo = ViolinDDSP(argumentos.sr, hop, indice["loudness_media"], indice["loudness_desviacion"]).to(DISPOSITIVO)
    optimizador = torch.optim.Adam(modelo.parameters(), lr=1e-3)
    planificador = torch.optim.lr_scheduler.ExponentialLR(optimizador, gamma=0.98)
    MODELOS.mkdir(parents=True, exist_ok=True)
    # --continuar: retoma el punto guardado (modelo, optimizador y época). El entrenamiento largo se para y
    # se reanuda según el calor del portátil (2026-11-09: 95 °C con la fábrica de renders a la vez).
    ruta_punto = MODELOS / f"ddsp-{argumentos.nombre}.pt"
    epoca_inicial = 0
    if argumentos.continuar and ruta_punto.exists():
        punto = torch.load(ruta_punto, map_location=DISPOSITIVO)
        modelo.load_state_dict(punto["estado"])
        if "optimizador" in punto:
            optimizador.load_state_dict(punto["optimizador"])
            planificador.load_state_dict(punto["planificador"])
        epoca_inicial = int(punto.get("epoca", argumentos.desde_epoca))  # puntos viejos sin época: la da el usuario
        print(f"reanudando desde la época {epoca_inicial}")
    for epoca in range(epoca_inicial, argumentos.epocas):
        modelo.train()
        suma = 0.0
        for f0, loud, audio in cargador:
            f0, loud, audio = f0.to(DISPOSITIVO), loud.to(DISPOSITIVO), audio.to(DISPOSITIVO)
            optimizador.zero_grad()
            valor = perdida_espectral(modelo(f0, loud), audio)
            valor.backward()
            nn.utils.clip_grad_norm_(modelo.parameters(), 3.0)
            optimizador.step()
            suma += valor.item()
        planificador.step()
        modelo.eval()
        with torch.no_grad():
            suma_valida = sum(perdida_espectral(modelo(f0.to(DISPOSITIVO), loud.to(DISPOSITIVO)), audio.to(DISPOSITIVO)).item() for f0, loud, audio in cargador_valida)
        print(f"época {epoca + 1:2d}/{argumentos.epocas} · pérdida {suma / len(cargador):.3f} · validación {suma_valida / max(1, len(cargador_valida)):.3f}", flush=True)
        torch.save({"estado": modelo.state_dict(), "optimizador": optimizador.state_dict(), "planificador": planificador.state_dict(),
                    "epoca": epoca + 1, "sr": argumentos.sr, "hop": hop, "loudness_media": indice["loudness_media"],
                    "loudness_desviacion": indice["loudness_desviacion"]}, ruta_punto)
    # Cuatro ejemplos de validación: original y resíntesis, para oír si el método aguanta.
    salidas = SALIDAS / f"ddsp-{argumentos.nombre}"
    salidas.mkdir(parents=True, exist_ok=True)
    conjunto = ClipsDDSP(carpeta, valida, hop, cuadros)
    with torch.no_grad():
        for numero in range(min(4, len(conjunto))):
            f0, loud, audio = conjunto[numero * (len(conjunto) // 4)]
            resintesis = modelo(f0[None].to(DISPOSITIVO), loud[None].to(DISPOSITIVO))[0].cpu().numpy()
            sf.write(salidas / f"ejemplo{numero}-real.wav", audio.numpy(), argumentos.sr)
            sf.write(salidas / f"ejemplo{numero}-ddsp.wav", np.clip(resintesis, -1, 1), argumentos.sr)
    print(f"modelo en {MODELOS / f'ddsp-{argumentos.nombre}.pt'} · ejemplos en {salidas}")


# ---------------------------------------------------------------- transferir

def cargar_modelo(nombre):
    punto = torch.load(MODELOS / f"ddsp-{nombre}.pt", map_location=DISPOSITIVO)
    modelo = ViolinDDSP(punto["sr"], punto["hop"], punto["loudness_media"], punto["loudness_desviacion"]).to(DISPOSITIVO)
    modelo.load_state_dict(punto["estado"])
    modelo.eval()
    return modelo, punto


def transferir(argumentos):
    """Cualquier wav monofónico (el violín de Ravero a solas) → sus curvas → este violín."""
    import torchaudio.functional as funciones_audio
    import torchcrepe
    import importlib.util
    espec = importlib.util.spec_from_file_location("ddsp_preparar", Path(__file__).with_name("ddsp-preparar.py"))
    assert espec and espec.loader, "falta scripts/ia/ddsp-preparar.py junto a este script"
    preparar = importlib.util.module_from_spec(espec)
    espec.loader.exec_module(preparar)
    modelo, punto = cargar_modelo(argumentos.nombre)
    sr, hop = punto["sr"], punto["hop"]
    audio, sr_origen = sf.read(argumentos.entrada, dtype="float32", always_2d=True)
    mono = torch.from_numpy(audio.mean(axis=1)).to(DISPOSITIVO)
    if sr_origen != sr:
        mono = funciones_audio.resample(mono, sr_origen, sr)
    mono = mono[: (len(mono) // hop) * hop]
    with torch.no_grad():
        # Lote de 512 cuadros: un bounce de 45 s son 11 000 cuadros y con 2048 CREPE pedía 2 GB de golpe (OOM en 6 GB).
        f0, periodicidad = torchcrepe.predict(mono.unsqueeze(0), sr, hop, preparar.F0_MIN, preparar.F0_MAX, model="full", batch_size=512, device=DISPOSITIVO, return_periodicity=True)
        f0 = torchcrepe.filter.median(f0, 3)
        loud = preparar.loudness_por_cuadro(mono, sr, hop)
        cuadros = min(f0.shape[-1], loud.shape[-1])
        f0, loud = f0[:, :cuadros], loud[:cuadros].unsqueeze(0)
        if argumentos.ajustar_nivel:
            # El bounce de Ravero puede venir más bajo o más alto que las grabaciones: se centra en la
            # media de entrenamiento mirando solo los cuadros que suenan (los de silencio no cuentan).
            suenan = loud > -80
            if suenan.any():
                loud = loud + (modelo.loudness_media - loud[suenan].mean())
        salida = modelo(f0, loud)[0].cpu().numpy()
    salida = salida / (np.abs(salida).max() + 1e-7) * 0.9
    sf.write(argumentos.salida, salida, sr)
    print(f"{argumentos.salida}: {cuadros * hop / sr:.1f} s · f0 mediana {float(f0.median()):.0f} Hz · periodicidad media {float(periodicidad.mean()):.2f}")


if __name__ == "__main__":
    analizador = argparse.ArgumentParser()
    ordenes = analizador.add_subparsers(dest="orden", required=True)
    orden_entrenar = ordenes.add_parser("entrenar")
    orden_entrenar.add_argument("--sr", type=int, default=16000)
    orden_entrenar.add_argument("--epocas", type=int, default=30)
    orden_entrenar.add_argument("--lote", type=int, default=16)
    orden_entrenar.add_argument("--semilla", type=int, default=7)
    orden_entrenar.add_argument("--nombre", default="violin")
    orden_entrenar.add_argument("--continuar", action="store_true")
    orden_entrenar.add_argument("--desde-epoca", type=int, default=0)
    orden_transferir = ordenes.add_parser("transferir")
    orden_transferir.add_argument("entrada")
    orden_transferir.add_argument("salida")
    orden_transferir.add_argument("--nombre", default="violin")
    orden_transferir.add_argument("--ajustar-nivel", action="store_true")
    argumentos = analizador.parse_args()
    {"entrenar": entrenar, "transferir": transferir}[argumentos.orden](argumentos)
