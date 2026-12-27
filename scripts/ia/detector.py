#!/usr/bin/env python3
"""IA · DETECTOR «SUENA A MÁQUINA» — clasificador Ravero frente a grabación real, por instrumento.

F1 de docs/PLAN-IA-2026-11-09.md. Lo que vale no es el acierto (separar Ravero de lo real es
fácil), sino DÓNDE mira: un mapa de activación por banda de frecuencia dice qué delata a la
máquina, y la puntuación por cara dice qué caras suenan más a máquina. Señala; no decide
(memoria «la ficha no manda sobre el oído»): cada pista que dé se comprueba de oído.

Contra los atajos (si el detector acierta por algo que no es el instrumento, no sirve):
  · nivel: cada clip se normaliza a −20 dBFS de rms antes de nada;
  · formato: los dos lados llegan igual (2,97 s, 44,1 kHz, mono; scripts/ia/recortar-clips.py);
  · cadena de grabación: la MISMA aumentación a los dos lados (ganancia, EQ, paso bajo tipo
    mp3, ruido, sala), así una sala o un brillo concreto no basta para acertar;
  · fuga: Ravero se separa por CARA (las de prueba no se han visto al entrenar) y lo real por
    CANCIÓN (los clips de una misma canción no caen a los dos lados).
El informe incluye la prueba de atajos: el acierto con los agudos cortados a 6 kHz. Si se
hunde, la diferencia vive en los agudos (dato útil, no necesariamente trampa).

Uso:
  detector.py entrenar --pistas=guitar_rhythm,guitar_lead --medley-instrumento=1 --nombre=guitarra
  detector.py puntuar --nombre=guitarra <carpeta_de_clips>   (P(real) por clip y media por prefijo)
Datos y modelos en ~/.local/share/mesa-ia/ (fuera del repo).
"""
import argparse
import csv
import json
import random
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np
import soundfile as sf
import torch
import torch.nn as nn
import torchaudio
import torchaudio.functional as funciones_audio

BASE = Path.home() / ".local/share/mesa-ia"
DATOS_RAVERO = BASE / "datos/ravero"
DATOS_MEDLEY = BASE / "datos/medley-solos"
MODELOS = BASE / "modelos"
FRECUENCIA = 44100
MUESTRAS_DE_ENTRADA = 110250  # 2,5 s recortados al azar de los 2,97 s: otra fuente de variedad
BANDAS_MEL = 128
DISPOSITIVO = "cuda" if torch.cuda.is_available() else "cpu"


# ---------------------------------------------------------------- datos

def clips_de_ravero(pistas):
    """(ruta, grupo) con grupo = género__cara: la unidad que no puede caer a los dos lados."""
    clips = []
    for pista in pistas:
        for ruta in sorted((DATOS_RAVERO / pista).glob("*.wav")):
            genero, cara = ruta.stem.split("__")[:2]
            clips.append((ruta, f"{pista}:{genero}__{cara}"))
    return clips


def clips_de_medley(instrumento_id):
    """(ruta, grupo) con grupo = canción de origen."""
    clips = []
    with open(DATOS_MEDLEY / "metadata.csv") as archivo:
        for fila in csv.DictReader(archivo):
            if fila["instrument_id"] != str(instrumento_id):
                continue
            ruta = DATOS_MEDLEY / "clips" / f"Medley-solos-DB_{fila['subset']}-{fila['instrument_id']}_{fila['uuid4']}.wav"
            if ruta.exists():
                clips.append((ruta, f"medley:{fila['song_id']}"))
    return clips


def clips_de_carpeta(carpeta):
    """Lado real desde una carpeta de clips ya recortados (scripts/ia/recortar-clips.py): el grupo es
    el prefijo antes del primer «__», o sea la grabación de origen. Para el detector de CLUB, donde lo
    real no es Medley sino referencias de los géneros electrónicos."""
    clips = []
    for ruta in sorted(Path(carpeta).glob("*.wav")):
        clips.append((ruta, f"real:{ruta.stem.split('__')[0]}"))
    return clips


def lado_real(argumentos_o_informe):
    carpeta = getattr(argumentos_o_informe, "reales_carpeta", None) if not isinstance(argumentos_o_informe, dict) else argumentos_o_informe.get("reales_carpeta")
    if carpeta:
        return clips_de_carpeta(carpeta)
    instrumento = getattr(argumentos_o_informe, "medley_instrumento", None) if not isinstance(argumentos_o_informe, dict) else argumentos_o_informe.get("medley_instrumento")
    return clips_de_medley(instrumento)


def separar_por_grupo(clips, pliegue, numero_de_pliegues, semilla):
    """Pliegue k de n: cada grupo cae en la prueba exactamente en UN pliegue, así cada cara y cada
    canción real reciben su puntuación vista desde fuera, y los n pliegues se pueden comparar."""
    grupos = sorted({grupo for _, grupo in clips})
    random.Random(semilla).shuffle(grupos)
    de_prueba = set(grupos[pliegue::numero_de_pliegues])
    entrenamiento = [clip for clip in clips if clip[1] not in de_prueba]
    prueba = [clip for clip in clips if clip[1] in de_prueba]
    return entrenamiento, prueba


def leer_normalizado(ruta):
    audio, frecuencia = sf.read(ruta, dtype="float32", always_2d=True)
    mono = torch.from_numpy(audio.mean(axis=1))
    if frecuencia != FRECUENCIA:
        mono = funciones_audio.resample(mono, frecuencia, FRECUENCIA)
    rms = mono.pow(2).mean().sqrt().clamp_min(1e-6)
    return mono * (10 ** (-20 / 20) / rms)


class Clips(torch.utils.data.Dataset):
    def __init__(self, ejemplos, recorte_al_azar):
        self.ejemplos = ejemplos  # (ruta, grupo, etiqueta: 1 = real, 0 = Ravero)
        self.recorte_al_azar = recorte_al_azar
        self.cache = {}

    def __len__(self):
        return len(self.ejemplos)

    def __getitem__(self, indice):
        ruta, _, etiqueta = self.ejemplos[indice]
        if ruta not in self.cache:
            self.cache[ruta] = leer_normalizado(ruta)
        audio = self.cache[ruta]
        if len(audio) < MUESTRAS_DE_ENTRADA:
            audio = torch.nn.functional.pad(audio, (0, MUESTRAS_DE_ENTRADA - len(audio)))
        inicio = random.randint(0, len(audio) - MUESTRAS_DE_ENTRADA) if self.recorte_al_azar else (len(audio) - MUESTRAS_DE_ENTRADA) // 2
        return audio[inicio:inicio + MUESTRAS_DE_ENTRADA], torch.tensor(float(etiqueta)), indice


# ---------------------------------------------------------------- aumentación (igual a los dos lados)

def sala_sintetica(segundos, dispositivo):
    """Respuesta de una sala corta: ruido con caída exponencial (RT60 entre 0,15 y 0,8 s)."""
    rt60 = random.uniform(0.15, 0.8)
    muestras = int(FRECUENCIA * segundos)
    tiempo = torch.arange(muestras, device=dispositivo) / FRECUENCIA
    respuesta = torch.randn(muestras, device=dispositivo) * torch.exp(-6.9 * tiempo / rt60)
    respuesta[0] = 1.0
    return respuesta / respuesta.norm()


def aumentar(lote):
    salida = []
    for audio in lote:
        if random.random() < 0.5:  # EQ de grabación: graves y agudos ±6 dB
            audio = funciones_audio.bass_biquad(audio, FRECUENCIA, random.uniform(-6, 6), random.uniform(80, 300))
            audio = funciones_audio.treble_biquad(audio, FRECUENCIA, random.uniform(-6, 6), random.uniform(3000, 9000))
        if random.random() < 0.3:  # paso bajo tipo mp3 o micro oscuro
            audio = funciones_audio.lowpass_biquad(audio, FRECUENCIA, random.uniform(5000, 16000))
        if random.random() < 0.3:  # sala
            mojado = funciones_audio.fftconvolve(audio, sala_sintetica(0.6, audio.device))[: len(audio)]
            mezcla = random.uniform(0.1, 0.4)
            audio = (1 - mezcla) * audio + mezcla * mojado / mojado.abs().max().clamp_min(1e-6) * audio.abs().max()
        if random.random() < 0.3:  # ruido de fondo a −50…−30 dB
            audio = audio + torch.randn_like(audio) * 10 ** (random.uniform(-50, -30) / 20)
        audio = audio * 10 ** (random.uniform(-6, 6) / 20)
        salida.append(audio)
    return torch.stack(salida)


# ---------------------------------------------------------------- modelo

class Detector(nn.Module):
    """CNN pequeña sobre log-mel. Termina en media global + lineal, así el mapa de activación
    de clase (CAM) sale directo: dice qué banda y qué instante empujan hacia «máquina»."""

    def __init__(self):
        super().__init__()
        self.mel = torchaudio.transforms.MelSpectrogram(FRECUENCIA, n_fft=2048, hop_length=512, n_mels=BANDAS_MEL, f_min=40, f_max=20000)
        canales = [1, 32, 64, 128, 128]
        bloques = []
        for entrada, salida in zip(canales[:-1], canales[1:]):
            bloques += [nn.Conv2d(entrada, salida, 3, padding=1), nn.BatchNorm2d(salida), nn.ReLU(),
                        nn.Conv2d(salida, salida, 3, padding=1), nn.BatchNorm2d(salida), nn.ReLU(), nn.MaxPool2d(2)]
        self.cuerpo = nn.Sequential(*bloques)
        self.clasificador = nn.Linear(canales[-1], 1)

    def espectro(self, audio):
        espectro = torch.log(self.mel(audio) + 1e-6)
        return ((espectro - espectro.mean(dim=(1, 2), keepdim=True)) / (espectro.std(dim=(1, 2), keepdim=True) + 1e-5)).unsqueeze(1)

    def forward(self, audio, con_mapa=False):
        rasgos = self.cuerpo(self.espectro(audio))
        logito = self.clasificador(rasgos.mean(dim=(2, 3))).squeeze(1)
        if not con_mapa:
            return logito
        mapa = torch.einsum("bcft,c->bft", rasgos, self.clasificador.weight[0])
        return logito, mapa


# ---------------------------------------------------------------- entrenar y evaluar

def auc(etiquetas, puntuaciones):
    orden = np.argsort(puntuaciones)
    rangos = np.empty(len(orden))
    rangos[orden] = np.arange(1, len(orden) + 1)
    positivos = etiquetas == 1
    numero_positivos, numero_negativos = positivos.sum(), (~positivos).sum()
    if not numero_positivos or not numero_negativos:
        return float("nan")
    return float((rangos[positivos].sum() - numero_positivos * (numero_positivos + 1) / 2) / (numero_positivos * numero_negativos))


@torch.no_grad()
def evaluar(modelo, cargador, filtro=None):
    modelo.eval()
    probabilidades, etiquetas, indices, mapas = [], [], [], []
    for audio, etiqueta, indice in cargador:
        audio = audio.to(DISPOSITIVO)
        if filtro:
            audio = filtro(audio)
        logito, mapa = modelo(audio, con_mapa=True)
        probabilidades.append(torch.sigmoid(logito).cpu())
        etiquetas.append(etiqueta)
        indices.append(indice)
        mapas.append(mapa.mean(dim=2).cpu())  # media en el tiempo → perfil por banda
    return torch.cat(probabilidades).numpy(), torch.cat(etiquetas).numpy(), torch.cat(indices).numpy(), torch.cat(mapas).numpy()


def entrenar(argumentos):
    random.seed(argumentos.semilla)
    torch.manual_seed(argumentos.semilla)
    ravero = clips_de_ravero(argumentos.pistas.split(","))
    reales = lado_real(argumentos)
    print(f"Ravero: {len(ravero)} clips en {len({g for _, g in ravero})} caras · real: {len(reales)} clips en {len({g for _, g in reales})} canciones")
    if not ravero or not reales:
        sys.exit("faltan datos de uno de los dos lados")
    ravero_entrena, ravero_prueba = separar_por_grupo(ravero, argumentos.pliegue, argumentos.pliegues, argumentos.semilla)
    reales_entrena, reales_prueba = separar_por_grupo(reales, argumentos.pliegue, argumentos.pliegues, argumentos.semilla)
    entrena = [(r, g, 0) for r, g in ravero_entrena] + [(r, g, 1) for r, g in reales_entrena]
    prueba = [(r, g, 0) for r, g in ravero_prueba] + [(r, g, 1) for r, g in reales_prueba]
    # Clases equilibradas: si un lado tiene el doble, el detector aprendería a decir siempre ese.
    peso_por_etiqueta = {etiqueta: 1 / sum(1 for e in entrena if e[2] == etiqueta) for etiqueta in (0, 1)}
    muestreador = torch.utils.data.WeightedRandomSampler([peso_por_etiqueta[e[2]] for e in entrena], len(entrena), replacement=True)
    cargador_entrena = torch.utils.data.DataLoader(Clips(entrena, True), batch_size=32, sampler=muestreador, num_workers=4, persistent_workers=True)
    cargador_prueba = torch.utils.data.DataLoader(Clips(prueba, False), batch_size=64, num_workers=4)

    modelo = Detector().to(DISPOSITIVO)
    optimizador = torch.optim.AdamW(modelo.parameters(), lr=1e-3, weight_decay=1e-3)
    planificador = torch.optim.lr_scheduler.CosineAnnealingLR(optimizador, argumentos.epocas)
    perdida = nn.BCEWithLogitsLoss()
    for epoca in range(argumentos.epocas):
        modelo.train()
        suma_perdida = 0.0
        for audio, etiqueta, _ in cargador_entrena:
            audio, etiqueta = aumentar(audio.to(DISPOSITIVO)), etiqueta.to(DISPOSITIVO)
            optimizador.zero_grad()
            valor = perdida(modelo(audio), etiqueta)
            valor.backward()
            optimizador.step()
            suma_perdida += valor.item() * len(audio)
        planificador.step()
        probabilidades, etiquetas, _, _ = evaluar(modelo, cargador_prueba)
        acierto = float(((probabilidades > 0.5) == etiquetas).mean())
        print(f"época {epoca + 1:2d}/{argumentos.epocas} · pérdida {suma_perdida / len(entrena):.3f} · prueba: acierto {acierto:.3f} AUC {auc(etiquetas, probabilidades):.3f}", flush=True)

    MODELOS.mkdir(parents=True, exist_ok=True)
    torch.save(modelo.state_dict(), MODELOS / f"detector-{argumentos.nombre}.pt")
    informe = informar(modelo, cargador_prueba, prueba)
    informe.update({"pliegue": argumentos.pliegue, "pliegues": argumentos.pliegues, "pistas": argumentos.pistas, "medley_instrumento": argumentos.medley_instrumento, "reales_carpeta": argumentos.reales_carpeta, "epocas": argumentos.epocas,
                    "clips": {"ravero_entrena": len(ravero_entrena), "ravero_prueba": len(ravero_prueba),
                              "real_entrena": len(reales_entrena), "real_prueba": len(reales_prueba)}})
    destino = MODELOS / f"detector-{argumentos.nombre}.json"
    destino.write_text(json.dumps(informe, ensure_ascii=False, indent=1))
    print(f"modelo e informe en {MODELOS}")


def frecuencias_de_bandas(numero):
    """Frecuencia central aproximada de cada fila del mapa (las bandas mel se reducen por el pooling)."""
    mel = torchaudio.functional.melscale_fbanks(1025, 40, 20000, BANDAS_MEL, FRECUENCIA)
    centros = (mel * torch.linspace(0, FRECUENCIA / 2, 1025).unsqueeze(1)).sum(0) / mel.sum(0).clamp_min(1e-9)
    return [float(centros[int((indice + 0.5) * BANDAS_MEL / numero)]) for indice in range(numero)]


def informar(modelo, cargador_prueba, prueba):
    probabilidades, etiquetas, indices, mapas = evaluar(modelo, cargador_prueba)
    sin_agudos = lambda audio: funciones_audio.lowpass_biquad(audio, FRECUENCIA, 6000)
    probabilidades_sin_agudos, _, _, _ = evaluar(modelo, cargador_prueba, sin_agudos)
    # Perfil por banda: CAM medio de Ravero menos el de lo real. Negativo = esa banda empuja a «máquina»
    # más que la media.
    frecuencias = frecuencias_de_bandas(mapas.shape[1])
    # Se resta la media de todas las bandas: lo que interesa es qué banda delata MÁS que las otras.
    perfil = mapas[etiquetas == 0].mean(0) - mapas[etiquetas == 1].mean(0)
    perfil = perfil - perfil.mean()
    por_cara = defaultdict(list)
    for probabilidad, etiqueta, indice in zip(probabilidades, etiquetas, indices):
        if etiqueta == 0:
            por_cara[prueba[indice][1]].append(float(probabilidad))
    informe = {
        "acierto": float(((probabilidades > 0.5) == etiquetas).mean()),
        "auc": auc(etiquetas, probabilidades),
        "acierto_sin_agudos_6k": float(((probabilidades_sin_agudos > 0.5) == etiquetas).mean()),
        "auc_sin_agudos_6k": auc(etiquetas, probabilidades_sin_agudos),
        "perfil_por_banda": [{"hz": round(hz), "ravero_menos_real": round(float(valor), 3)} for hz, valor in zip(frecuencias, perfil)],
        "realismo_por_cara_de_prueba": dict(sorted(((cara, round(float(np.mean(valores)), 3)) for cara, valores in por_cara.items()), key=lambda par: par[1])),
    }
    print(json.dumps({clave: valor for clave, valor in informe.items() if clave != "perfil_por_banda"}, ensure_ascii=False, indent=1))
    print("perfil por banda (negativo = delata a la máquina más que la media):", ", ".join(f"{b['hz']} Hz {b['ravero_menos_real']:+.2f}" for b in informe["perfil_por_banda"]))
    return informe


def puntuar(argumentos):
    """Puntúa una carpeta de clips (<prefijo>__NNN.wav) con los n pliegues del detector y da el
    LOGITO medio por prefijo, la misma escala que `resumir` (la probabilidad satura en 0 para todo
    Ravero y no ordena). Sirve para medir un arreglo del motor: renderizar las mismas caras después
    y comparar con `caras_por_logito` del resumen."""
    rutas = sorted(Path(argumentos.carpeta).glob("*.wav"))
    ejemplos = [(ruta, ruta.stem.rsplit("__", 1)[0], 0) for ruta in rutas]
    cargador = torch.utils.data.DataLoader(Clips(ejemplos, False), batch_size=64)
    logitos_por_prefijo = defaultdict(list)
    # --perfil: además del logito, el mapa de activación por banda de cada cara frente a la media de lo
    # REAL (el mismo lado real con el que se entrenó, leído del informe del pliegue; ≤400 clips al azar):
    # dice EN QUÉ BANDA sigue delatándose cada cara después de un arreglo, no solo cuánto.
    mapas_por_prefijo = defaultdict(list)
    mapas_reales = []
    informe_0 = json.loads((MODELOS / f"detector-{argumentos.nombre}-p0.json").read_text())
    reales = lado_real(informe_0) if argumentos.perfil else []
    if reales:
        random.Random(7).shuffle(reales)
        reales = [(ruta, grupo, 1) for ruta, grupo in reales[:400]]
    for pliegue in range(argumentos.pliegues):
        modelo = Detector().to(DISPOSITIVO)
        modelo.load_state_dict(torch.load(MODELOS / f"detector-{argumentos.nombre}-p{pliegue}.pt", map_location=DISPOSITIVO))
        probabilidades, _, indices, mapas = evaluar(modelo, cargador)
        for probabilidad, indice, mapa in zip(probabilidades, indices, mapas):
            p = min(max(float(probabilidad), 1e-7), 1 - 1e-7)
            logitos_por_prefijo[ejemplos[indice][1]].append(np.log(p / (1 - p)))
            mapas_por_prefijo[ejemplos[indice][1]].append(mapa)
        if reales:
            _, _, _, mapas_de_lo_real = evaluar(modelo, torch.utils.data.DataLoader(Clips(reales, False), batch_size=64, num_workers=2))
            mapas_reales.append(mapas_de_lo_real.mean(0))
    if reales:
        media_real = np.mean(mapas_reales, axis=0)
        frecuencias = frecuencias_de_bandas(len(media_real))
        print("perfil por banda, cara menos lo real (negativo = esa banda delata a la máquina):")
        print("  " + "".join(f"{round(hz):>8}" for hz in frecuencias) + "   Hz")
        for prefijo, lista in sorted(mapas_por_prefijo.items(), key=lambda par: np.mean(logitos_por_prefijo[par[0]])):
            delta = np.mean(lista, axis=0) - media_real
            print("  " + "".join(f"{valor:+8.2f}" for valor in delta) + f"   {prefijo}")
    resumen = MODELOS / f"detector-{argumentos.nombre}-resumen.json"
    antes = json.loads(resumen.read_text()).get("caras_por_logito", {}) if resumen.exists() else {}
    for prefijo, valores in sorted(logitos_por_prefijo.items(), key=lambda par: np.mean(par[1])):
        previo = antes.get(f"{argumentos.pista}:{prefijo.rsplit('__s', 1)[0]}")
        cambio = f"  (antes {previo:+.2f}, cambio {np.mean(valores) - previo:+.2f})" if previo is not None else ""
        print(f"{np.mean(valores):+.2f}  logito  {prefijo}  ({len(valores) // argumentos.pliegues} clips × {argumentos.pliegues} pliegues){cambio}")


def resumir(argumentos):
    """Junta los n pliegues: perfil por banda (media y en cuántos pliegues coincide el signo) y el
    orden de las caras por LOGITO medio. La probabilidad se satura en 0 para todo Ravero (medido
    11-09: 36 de 36 caras por debajo de 0,01) y no ordena; el logito conserva el orden."""
    informes = [json.loads((MODELOS / f"detector-{argumentos.nombre}-p{k}.json").read_text()) for k in range(argumentos.pliegues)]
    pistas = informes[0]["pistas"].split(",")
    ravero = clips_de_ravero(pistas)
    reales = lado_real(informes[0])
    logito_por_cara, logito_por_cancion = {}, {}
    for pliegue in range(argumentos.pliegues):
        modelo = Detector().to(DISPOSITIVO)
        modelo.load_state_dict(torch.load(MODELOS / f"detector-{argumentos.nombre}-p{pliegue}.pt", map_location=DISPOSITIVO))
        _, ravero_prueba = separar_por_grupo(ravero, pliegue, argumentos.pliegues, argumentos.semilla)
        _, reales_prueba = separar_por_grupo(reales, pliegue, argumentos.pliegues, argumentos.semilla)
        for clips, destino in ((ravero_prueba, logito_por_cara), (reales_prueba, logito_por_cancion)):
            ejemplos = [(ruta, grupo, 0) for ruta, grupo in clips]
            modelo.eval()
            por_grupo = defaultdict(list)
            with torch.no_grad():
                for audio, _, indice in torch.utils.data.DataLoader(Clips(ejemplos, False), batch_size=64, num_workers=2):
                    for logito, posicion in zip(modelo(audio.to(DISPOSITIVO)).cpu().numpy(), indice.numpy()):
                        por_grupo[ejemplos[posicion][1]].append(float(logito))
            destino.update({grupo: float(np.mean(valores)) for grupo, valores in por_grupo.items()})
    numero_de_bandas = len(informes[0]["perfil_por_banda"])
    bandas = []
    for indice in range(numero_de_bandas):
        valores = [informe["perfil_por_banda"][indice]["ravero_menos_real"] for informe in informes]
        delatan = sum(valor < 0 for valor in valores)
        bandas.append({"hz": informes[0]["perfil_por_banda"][indice]["hz"], "media": round(float(np.mean(valores)), 2),
                       "pliegues_que_delatan": delatan, "valores": valores})
    resumen = {
        "auc_por_pliegue": [round(informe["auc"], 4) for informe in informes],
        "auc_sin_agudos_por_pliegue": [round(informe["auc_sin_agudos_6k"], 4) for informe in informes],
        "bandas": bandas,
        "caras_por_logito": dict(sorted(((cara, round(valor, 2)) for cara, valor in logito_por_cara.items()), key=lambda par: -par[1])),
        "canciones_reales_por_logito": dict(sorted(((cancion, round(valor, 2)) for cancion, valor in logito_por_cancion.items()), key=lambda par: -par[1])),
    }
    (MODELOS / f"detector-{argumentos.nombre}-resumen.json").write_text(json.dumps(resumen, ensure_ascii=False, indent=1))
    print("AUC por pliegue:", resumen["auc_por_pliegue"], "· sin agudos:", resumen["auc_sin_agudos_por_pliegue"])
    print("bandas (negativo = delata a la máquina más que la media; n/4 = pliegues que coinciden):")
    for banda in bandas:
        print(f"  {banda['hz']:>6} Hz  media {banda['media']:+6.2f}  delata en {banda['pliegues_que_delatan']}/{argumentos.pliegues}  {banda['valores']}")
    caras = list(resumen["caras_por_logito"].items())
    reales_ordenadas = list(resumen["canciones_reales_por_logito"].values())
    print(f"logito de lo real: de {min(reales_ordenadas):+.1f} a {max(reales_ordenadas):+.1f} (mediana {np.median(reales_ordenadas):+.1f})")
    print("caras MENOS máquina:"); [print(f"  {valor:+7.2f}  {cara}") for cara, valor in caras[:10]]
    print("caras MÁS máquina:"); [print(f"  {valor:+7.2f}  {cara}") for cara, valor in caras[-10:]]


if __name__ == "__main__":
    analizador = argparse.ArgumentParser()
    subcomandos = analizador.add_subparsers(dest="orden", required=True)
    orden_entrenar = subcomandos.add_parser("entrenar")
    orden_entrenar.add_argument("--pistas", default="guitar_rhythm,guitar_lead")
    orden_entrenar.add_argument("--medley-instrumento", type=int, default=1)  # 1 = guitarra eléctrica distorsionada
    orden_entrenar.add_argument("--nombre", default="guitarra")
    orden_entrenar.add_argument("--reales-carpeta", default=None)  # lado real desde una carpeta de clips (club)
    orden_entrenar.add_argument("--epocas", type=int, default=20)
    orden_entrenar.add_argument("--semilla", type=int, default=7)
    orden_entrenar.add_argument("--pliegue", type=int, default=0)
    orden_entrenar.add_argument("--pliegues", type=int, default=4)
    orden_resumir = subcomandos.add_parser("resumir")
    orden_resumir.add_argument("--nombre", default="guitarra")
    orden_resumir.add_argument("--pliegues", type=int, default=4)
    orden_resumir.add_argument("--semilla", type=int, default=7)
    orden_puntuar = subcomandos.add_parser("puntuar")
    orden_puntuar.add_argument("--nombre", default="guitarra")
    orden_puntuar.add_argument("--pliegues", type=int, default=4)
    orden_puntuar.add_argument("--pista", default="guitar_rhythm", help="pista con la que se compara en caras_por_logito del resumen")
    orden_puntuar.add_argument("--perfil", action="store_true", help="además, el perfil por banda de cada cara frente a lo real")
    orden_puntuar.add_argument("carpeta")
    argumentos = analizador.parse_args()
    {"entrenar": entrenar, "resumir": resumir, "puntuar": puntuar}[argumentos.orden](argumentos)
