#!/usr/bin/env python3
"""
OÍDO ARTIFICIAL — paso 2: describir lo que suena.
============================================================================
El asistente no oye; esto convierte un WAV en lo que un oído entrenado diría
de él, en tres capas de fiabilidad decreciente:

  1. SEÑAL Y MÚSICA (librosa, determinista): sonoridad, brillo, reparto de
     graves/medios/agudos, anchura estéreo, densidad de ataques, estabilidad del
     pulso, claridad tonal y REPETICIÓN (lo que el usuario llama "suena a bucle").
  2. CLAP (laion/larger_clap_music_and_speech): el audio y frases de texto en el mismo
     espacio. Cada PAR de frases opuestas ("club serio" vs "juguete de feria")
     da una puntuación en [-1, 1]. Es un juicio aprendido de millones de
     canciones reales, no una regla escrita aquí.
  3. REFERENCIAS: distancia coseno del embedding a centroides de música REAL
     con licencia libre (FMA), si están construidos (referencias.py).

NO SUSTITUYE AL OÍDO DEL USUARIO. Vale solo lo que haya demostrado coincidir con
sus veredictos (ver calibrar). Una sola canción no vale: comparar con semilla fija.

Uso (con el venv del oído, ~/.local/share/mesa-oido/.venv/bin/python):
  analizar.py describir reportes/oido/wav/seria-on
  analizar.py comparar  reportes/oido/wav/seria-off reportes/oido/wav/seria-on
  analizar.py describir archivo.wav --sin-clap
"""
import argparse
import json
import os
import sys
from pathlib import Path

import numpy as np
import librosa

RAIZ = Path(__file__).resolve().parents[2]
CARPETA_INFORMES = RAIZ / "reportes" / "oido"
CENTROIDES_REFERENCIA = Path(os.path.expanduser("~/.local/share/mesa-oido/referencias/centroides.npz"))
# NO "laion/larger_clap_music": su checkpoint en Hugging Face trae la torre de texto SIN
# ENTRENAR (logit_scale ≈ 1, las cuatro frases de prueba con similitud 1,00 entre sí; medido
# 2026-09-10). El de música+voz sí pasa la cordura: "house"~"techno" 0,78, "perro" lejos.
MODELO_CLAP = "laion/larger_clap_music_and_speech"

# Pares opuestos: (polo positivo, polo negativo). En inglés porque CLAP se entrenó
# con descripciones en inglés. Salen del vocabulario REAL de los veredictos del
# usuario: "feria", "juguete", "txabal con caja de ritmos", "sin belleza", "bucle",
# "plano", "mono", "máquina", "viejo y ambient".
PARES_DE_CRITICA = {
    "serio_vs_feria": ("a serious, professionally produced track", "a cheesy funfair tune with cheap toy synths"),
    "club_vs_juguete": ("a powerful club track played on a big sound system", "a toy drum machine demo from a bedroom keyboard"),
    "bello_vs_frio": ("beautiful, emotional, expressive music", "cold, mechanical, emotionless music"),
    "evoluciona_vs_bucle": ("music that develops and evolves with new sections", "a short loop repeating over and over without change"),
    "humano_vs_maquina": ("music played by skilled human musicians", "robotic quantized computer-generated music"),
    "moderno_vs_viejo": ("a modern contemporary production", "an old dated cheap-sounding production from the nineties"),
    "amplio_vs_estrecho": ("a wide, deep, spacious mix", "a narrow, flat, boxy mono mix"),
    "limpio_vs_sucio": ("a clean, clear, balanced mix", "a muddy, harsh, distorted mix"),
    # VIOLÍN DE VERDAD (2026-09-12, usuario en celta: "no se parece mucho a como tocan los violines", "es como que
    # quieren tocar muy rápido"). Sin calibrar contra veredictos: señala, no decide.
    "fiddle_real_vs_midi": ("an Irish fiddler playing a traditional reel on a real violin", "a fake MIDI violin from a cheap sample library"),
    "arco_fluido_vs_picado": ("smooth, flowing, connected bowed violin phrasing", "choppy, stuttering, rushed violin notes"),
    # ¿PASTELERO? (2026-09-14, usuario: "puede que las caras de algunos géneros electrónicos
    # sean como muy pasteleras y happy music; ¿hay caras oscuras, frenéticas, agresivas,
    # duras?"). Dos ejes, porque no son lo mismo: una cara puede ser oscura y lenta (dub
    # techno) o luminosa y frenética (hands-up trance). Sin calibrar contra veredictos del
    # usuario: señalan, no deciden — sirven para COMPARAR dos caras del mismo género.
    "oscuro_vs_alegre": ("dark, menacing, ominous, sinister electronic music",
                          "happy, cheerful, uplifting, feel-good party music"),
    "duro_vs_blando": ("hard, heavy, pounding, relentless, aggressive",
                        "soft, gentle, mellow, smooth, laid-back"),
    # GUITARRA DE VERDAD (2026-09-29, usuario: "las guitarras no tienen mucho sonido de género" en rock,
    # metal, punk y hard rock). Mismo método que el violín: señala, no decide. Se calibra contra las
    # pistas reales de FMA (sus vectores CLAP están en referencias/), no contra un umbral inventado.
    "guitarra_real_vs_falsa": ("a loud distorted electric guitar through a real tube amplifier and speaker cabinet",
                               "a thin fake electric guitar sound from a cheap keyboard"),
    # Calibrado sobre FMA (mediana): metal +0,91 · hardrock +0,81 · punk +0,89 · garage +0,50 · rock +0,09 ·
    # techno −0,02 · jazz −0,49 · clásica −0,31. Separa las guitarras distorsionadas de todo lo demás.
    # ("muro de guitarras vs guitarra delgada" se probó y NO separa: jazz daba +0,93.)
}

GENEROS_CLAP = {
    "house": "house music", "techno": "techno music", "trance": "trance music", "ambient": "ambient music",
    "drumandbass": "drum and bass", "dubstep": "dubstep", "synthwave": "synthwave", "hiphop": "hip hop beat",
    "jazz": "jazz", "rock": "rock music", "pop": "pop music", "salsa": "salsa music", "reggae": "reggae",
    "flamenco": "flamenco guitar", "celtic": "celtic folk music", "arabic": "arabic maqam music",
    "classical": "classical orchestral music", "soul": "soul music", "blues": "blues", "funk": "funk",
    "metal": "heavy metal", "punk": "punk rock", "hardrock": "hard rock", "grunge": "grunge",
}


def decibelios(valor):
    return float(20 * np.log10(max(float(valor), 1e-9)))


NOMBRES_DE_NOTA = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]


def tonalidades_candidatas(croma_medio):
    """Perfiles de Krumhansl contra el croma medio: [(correlación, "A menor"), …] de mejor a peor."""
    perfil_mayor = np.array([6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88])
    perfil_menor = np.array([6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17])
    candidatos = []
    for desplazamiento in range(12):
        for perfil, modo in ((perfil_mayor, "mayor"), (perfil_menor, "menor")):
            correlacion = np.corrcoef(croma_medio, np.roll(perfil, desplazamiento))[0, 1]
            candidatos.append((correlacion, f"{NOMBRES_DE_NOTA[desplazamiento]} {modo}"))
    candidatos.sort(reverse=True)
    return candidatos


def describir_senal(ruta_wav):
    """Capa 1: medidas deterministas sobre el audio renderizado."""
    estereo, frecuencia_muestreo = librosa.load(ruta_wav, sr=None, mono=False)
    if estereo.ndim == 1:
        estereo = np.stack([estereo, estereo])
    mono = estereo.mean(axis=0)
    # Los 2 primeros segundos son arranque del render (bancos, fades): fuera.
    mono = mono[int(2 * frecuencia_muestreo):]
    estereo = estereo[:, int(2 * frecuencia_muestreo):]

    rms_global = float(np.sqrt(np.mean(mono ** 2)))
    pico = float(np.max(np.abs(mono)))

    # Dinámica macro: nivel en ventanas de 2 s. Una canción que no respira tiene esto plano.
    muestras_ventana = int(2 * frecuencia_muestreo)
    niveles_ventana = [decibelios(np.sqrt(np.mean(mono[i:i + muestras_ventana] ** 2)))
                       for i in range(0, len(mono) - muestras_ventana, muestras_ventana)]

    espectro = np.abs(librosa.stft(mono, n_fft=4096, hop_length=1024)) ** 2
    frecuencias = librosa.fft_frequencies(sr=frecuencia_muestreo, n_fft=4096)
    energia_por_bin = espectro.mean(axis=1)
    energia_total = energia_por_bin.sum() + 1e-12

    def fraccion_de_banda(desde_hz, hasta_hz):
        mascara = (frecuencias >= desde_hz) & (frecuencias < hasta_hz)
        return float(10 * np.log10(energia_por_bin[mascara].sum() / energia_total + 1e-12))

    # Centroide y planitud sobre MAGNITUD: con potencia el bombo se come la media y todo
    # "brilla" a 90 Hz (medido en el primer house de prueba).
    magnitud = np.sqrt(espectro)
    centroide = librosa.feature.spectral_centroid(S=magnitud, sr=frecuencia_muestreo)[0]
    planitud = librosa.feature.spectral_flatness(S=magnitud, power=1.0)[0]

    izquierda, derecha = estereo[0], estereo[1]
    correlacion_lr = float(np.corrcoef(izquierda, derecha)[0, 1]) if np.std(izquierda) > 0 and np.std(derecha) > 0 else 1.0
    medio, lateral = (izquierda + derecha) / 2, (izquierda - derecha) / 2
    lateral_sobre_medio_db = decibelios(np.sqrt(np.mean(lateral ** 2))) - decibelios(np.sqrt(np.mean(medio ** 2)))

    envolvente_ataques = librosa.onset.onset_strength(y=mono, sr=frecuencia_muestreo)
    ataques = librosa.onset.onset_detect(onset_envelope=envolvente_ataques, sr=frecuencia_muestreo)
    duracion_segundos = len(mono) / frecuencia_muestreo
    tempo, golpes = librosa.beat.beat_track(onset_envelope=envolvente_ataques, sr=frecuencia_muestreo)
    tiempos_golpe = librosa.frames_to_time(golpes, sr=frecuencia_muestreo)
    intervalos = np.diff(tiempos_golpe)
    irregularidad_pulso = float(np.std(intervalos) / np.mean(intervalos)) if len(intervalos) > 3 else None

    # ¿MÚSICO O METRÓNOMO? (2026-09-15, usuario: "¿no hay ninguna forma de que sepas si el
    # shuffle suena a blues o a metrónomo?"). CLAP puede opinar (humano_vs_maquina), pero para
    # una pregunta RÍTMICA concreta una medida determinista es más precisa y no tiene el ruido
    # del render. Tres números, los tres sobre los ataques ya detectados arriba:
    #
    #  · SWING: la proporción entre la subdivisión larga y la corta. Se parten los intervalos
    #    entre ataques en dos grupos alternos (posición par / impar dentro del pulso) y se
    #    divide. 1,0 = recto de máquina · 1,5 = tresillo (el shuffle de libro) · 1,8 = muy
    #    arrastrado. Un blues con swing 1,0 es exactamente lo que el usuario llama metrónomo.
    #  · EMPUJE: dispersión, en milisegundos, de las subdivisiones que deberían durar lo mismo.
    #    ~5 ms es el suelo del detector (cuantizado); un músico vive por encima de 15.
    #
    # Los dos son None si no hay ataques suficientes: el silencio no se juzga. VALIDADOS con
    # señales sintéticas de respuesta conocida (recto/shuffle/tresillo, cuantizado y a 15 ms de
    # jitter): swing 1,048 · 1,529 · 2,071 para 1,0 · 1,5 · 2,0, y empuje 4-6 ms para cualquier
    # swing cuantizado contra 25 ms para el humanizado — o sea que separa las dos cosas, que es
    # lo que hay que pedirle: un shuffle puede estar tan cuantizado como un metrónomo.
    swing_ratio = None
    empuje_ms = None
    if len(ataques) > 8 and len(intervalos) > 3:
        tiempos_ataque = librosa.frames_to_time(ataques, sr=frecuencia_muestreo)
        intervalos_ataque = np.diff(tiempos_ataque)
        # Solo intervalos dentro de lo que puede ser una subdivisión del pulso: por encima del
        # pulso entero son huecos de frase y falsean la proporción.
        periodo = float(np.median(intervalos)) if len(intervalos) else 0.0
        if periodo > 0:
            utiles = intervalos_ataque[(intervalos_ataque > periodo * 0.15) & (intervalos_ataque < periodo * 1.1)]
            if len(utiles) >= 6:
                largos, cortos = utiles[0::2], utiles[1::2]
                n = min(len(largos), len(cortos))
                if n >= 3:
                    media_larga = float(np.median(np.maximum(largos[:n], cortos[:n])))
                    media_corta = float(np.median(np.minimum(largos[:n], cortos[:n])))
                    if media_corta > 1e-4:
                        swing_ratio = round(media_larga / media_corta, 3)
            # EMPUJE, SEGUNDA VERSIÓN. La primera medía el desfase contra una rejilla RECTA
            # (periodo/4) y por eso acusaba de "empujado" a cualquier cosa con swing: un
            # tresillo perfectamente cuantizado, que no cae en esa rejilla, daba 23 ms y un
            # recto cuantizado 10. Medía swing, no humanización, y las dos cosas hay que
            # poder separarlas — un shuffle puede estar tan cuantizado como un metrónomo.
            #   Ahora se mide lo que de verdad delata la mano: los intervalos que DEBERÍAN
            # ser iguales entre sí. En un patrón regular todas las subdivisiones largas duran
            # lo mismo y todas las cortas también, tenga swing o no; si hay humanización, cada
            # una cae donde cae. Se toma la dispersión DENTRO de cada grupo, no entre grupos.
            if len(utiles) >= 6:
                largos_g, cortos_g = utiles[0::2], utiles[1::2]
                dispersiones = [float(np.std(g)) for g in (largos_g, cortos_g) if len(g) >= 3]
                if dispersiones:
                    empuje_ms = round(float(np.mean(dispersiones)) * 1000, 2)
        # (Hubo una tercera medida, "dinámica de ataque": cuánto varía la fuerza de un golpe
        # a otro. Se quitó el 2026-09-15 porque NO PASÓ SU PROPIO CONTROL — con envolvente de
        # onset daba 0,316 para un patrón plano y 0,357 para uno con dinámica, y con amplitud
        # de pico 1,557 contra 1,397, o sea al revés. Antes que publicar un número que no mide
        # lo que promete, no publicarlo: es el fallo que esta sesión cometió tres veces.)

    # Tonalidad: perfiles de Krumhansl sobre el croma medio. La CLARIDAD es la
    # diferencia entre la mejor tonalidad y la segunda: baja = armonía turbia o atonal.
    croma = librosa.feature.chroma_cqt(y=mono, sr=frecuencia_muestreo, hop_length=2048)
    candidatos = tonalidades_candidatas(croma.mean(axis=1))

    # REPETICIÓN ("suena a bucle"): similitud entre bloques de ~2 compases de croma+timbre.
    # Mide cuánto se parece cada bloque al MÁS parecido de los demás (no al vecino): un bucle
    # da ~1 en todos; una canción con secciones da valores repartidos.
    segundos_por_golpe = 60.0 / float(np.atleast_1d(tempo)[0] or 120)
    muestras_bloque = max(1, int(8 * segundos_por_golpe * frecuencia_muestreo / 2048))
    timbre = librosa.feature.mfcc(y=mono, sr=frecuencia_muestreo, hop_length=2048, n_mfcc=13)
    columnas = min(croma.shape[1], timbre.shape[1])
    rasgos = np.vstack([croma[:, :columnas], timbre[1:, :columnas] / 50.0])
    bloques = [rasgos[:, i:i + muestras_bloque].mean(axis=1) for i in range(0, columnas - muestras_bloque + 1, muestras_bloque)]
    repeticion = None
    novedad = None
    if len(bloques) >= 3:
        matriz = np.array(bloques)
        matriz = matriz / (np.linalg.norm(matriz, axis=1, keepdims=True) + 1e-9)
        similitudes = matriz @ matriz.T
        np.fill_diagonal(similitudes, -1)
        repeticion = float(np.mean(similitudes.max(axis=1)))
        vecinos = [float(similitudes[i, i + 1]) for i in range(len(bloques) - 1)]
        novedad = float(1 - np.min(vecinos))

    return {
        "duracion_s": round(duracion_segundos, 1),
        "nivel_rms_db": round(decibelios(rms_global), 2),
        "pico_db": round(decibelios(pico), 2),
        "crest_db": round(decibelios(pico) - decibelios(rms_global), 2),
        "respiracion_macro_db": round(float(np.std(niveles_ventana)), 2) if niveles_ventana else None,
        "graves_20_150_db": round(fraccion_de_banda(20, 150), 2),
        "medios_150_2k_db": round(fraccion_de_banda(150, 2000), 2),
        "presencia_2k_6k_db": round(fraccion_de_banda(2000, 6000), 2),
        "aire_6k_16k_db": round(fraccion_de_banda(6000, 16000), 2),
        "centroide_hz": round(float(np.median(centroide))),
        "planitud_espectral": round(float(np.median(planitud)), 4),
        "correlacion_lr": round(correlacion_lr, 3),
        "lateral_sobre_medio_db": round(lateral_sobre_medio_db, 2),
        "ataques_por_segundo": round(len(ataques) / duracion_segundos, 2),
        "tempo_detectado": round(float(np.atleast_1d(tempo)[0]), 1),
        "irregularidad_pulso": round(irregularidad_pulso, 4) if irregularidad_pulso is not None else None,
        # Gesto rítmico (ver "¿músico o metrónomo?" arriba): 1,0 recto · ~1,5 shuffle de libro.
        "swing_ratio": swing_ratio,
        "empuje_ms": empuje_ms,
        "tonalidad": candidatos[0][1],
        "claridad_tonal": round(float(candidatos[0][0] - candidatos[1][0]), 3),
        "repeticion_bloques": round(repeticion, 3) if repeticion is not None else None,
        "novedad_maxima": round(novedad, 3) if novedad is not None else None,
    }


def tensor_de_rasgos(salida):
    """transformers 5 devuelve un objeto con pooler_output donde la 4 devolvía el tensor."""
    return getattr(salida, "pooler_output", None) if not hasattr(salida, "norm") else salida


class OidoClap:
    """Capa 2 y 3. Carga perezosa: el modelo pesa ~800 MB."""

    def __init__(self):
        import torch
        from transformers import ClapModel, ClapProcessor
        self.torch = torch
        torch.set_num_threads(max(1, (os.cpu_count() or 4) // 2))
        self.procesador = ClapProcessor.from_pretrained(MODELO_CLAP)
        self.modelo = ClapModel.from_pretrained(MODELO_CLAP).eval()
        frases = [frase for par in PARES_DE_CRITICA.values() for frase in par] + list(GENEROS_CLAP.values())
        self.frases = frases
        self.escala_logits = float(self.modelo.logit_scale_t.exp())
        with torch.no_grad():
            entrada_texto = self.procesador(text=frases, return_tensors="pt", padding=True)
            texto = tensor_de_rasgos(self.modelo.get_text_features(**entrada_texto))
        self.embeddings_texto = torch.nn.functional.normalize(texto, dim=-1)

    def embedding_audio(self, ruta_wav, segundos_por_trozo=10):
        """Media de embeddings de trozos de 10 s (CLAP ve 10 s): la canción entera, no su comienzo."""
        audio, _ = librosa.load(ruta_wav, sr=48000, mono=True)
        audio = audio[2 * 48000:]
        muestras_trozo = segundos_por_trozo * 48000
        trozos = [audio[i:i + muestras_trozo] for i in range(0, max(1, len(audio) - muestras_trozo + 1), muestras_trozo)]
        trozos = [trozo for trozo in trozos if len(trozo) >= 48000 * 3] or [audio]
        return self.embedding_de_trozos(trozos)

    def embedding_de_trozos(self, trozos):
        """Trozos mono a 48 kHz (≤10 s cada uno) → un vector normalizado. Lo usa también
        suena-como.py, que elige él los trozos repartidos por un tema entero."""
        with self.torch.no_grad():
            entrada = self.procesador(audio=trozos, sampling_rate=48000, return_tensors="pt")
            vectores = tensor_de_rasgos(self.modelo.get_audio_features(**entrada))
        vectores = self.torch.nn.functional.normalize(vectores, dim=-1)
        return self.torch.nn.functional.normalize(vectores.mean(dim=0), dim=-1)

    def describir(self, ruta_wav):
        vector_audio = self.embedding_audio(ruta_wav)
        similitudes = (self.embeddings_texto @ vector_audio).detach().numpy()
        por_frase = dict(zip(self.frases, similitudes))
        criticas = {}
        for nombre, (positivo, negativo) in PARES_DE_CRITICA.items():
            # Softmax de dos con la escala de logits del propio modelo (≈14): p(pos) − p(neg) en [-1, 1].
            diferencia = float(por_frase[positivo] - por_frase[negativo]) * self.escala_logits
            criticas[nombre] = round(float(np.tanh(diferencia / 2)), 3)
        generos = sorted(((float(por_frase[texto]), clave) for clave, texto in GENEROS_CLAP.items()), reverse=True)
        resultado = {"criticas": criticas, "genero_percibido": [clave for _, clave in generos[:3]]}
        if CENTROIDES_REFERENCIA.exists():
            centroides = np.load(CENTROIDES_REFERENCIA)
            vector = vector_audio.detach().numpy()
            resultado["parecido_a_referencias"] = {
                nombre: round(float(centroides[nombre] @ vector), 3) for nombre in centroides.files
            }
        return resultado, vector_audio.detach().numpy()


def listar_wavs(ruta):
    ruta = Path(ruta)
    return sorted(ruta.glob("*.wav")) if ruta.is_dir() else [ruta]


def describir_carpeta(ruta, oido_clap):
    informe = {}
    for wav in listar_wavs(ruta):
        entrada = {"senal": describir_senal(str(wav))}
        if oido_clap:
            entrada["clap"], _ = oido_clap.describir(str(wav))
        informe[wav.name] = entrada
        print(f"  · {wav.name}", file=sys.stderr)
    return informe


def aplanar(entrada):
    plano = dict(entrada["senal"])
    if "clap" in entrada:
        plano.update({f"clap:{clave}": valor for clave, valor in entrada["clap"]["criticas"].items()})
        plano.update({f"ref:{clave}": valor for clave, valor in entrada["clap"].get("parecido_a_referencias", {}).items()})
    return plano


def suelo_de_ruido(informe_a, informe_control):
    """Cuánto se mueve cada número SIN cambiar nada.

    Dos renders del mismo código y la misma semilla no dan el mismo WAV (el arranque del
    motor no es determinista), así que toda métrica tiene un suelo de ruido propio. Sin
    medirlo, un Δ de +0,02 se lee igual que uno de +0,40 — y así se han dado por buenas
    diferencias que eran la máquina respirando. Devuelve, por métrica, el mayor |Δ| observado
    entre la rama de referencia y su propio clon.
    """
    comunes = sorted(set(informe_a) & set(informe_control))
    suelo = {}
    for archivo in comunes:
        plano_a, plano_c = aplanar(informe_a[archivo]), aplanar(informe_control[archivo])
        for clave, valor_a in plano_a.items():
            valor_c = plano_c.get(clave)
            if isinstance(valor_a, (int, float)) and isinstance(valor_c, (int, float)):
                suelo[clave] = max(suelo.get(clave, 0.0), abs(valor_c - valor_a))
    return suelo


def imprimir_comparacion(informe_a, informe_b, nombre_a, nombre_b, informe_control=None):
    comunes = sorted(set(informe_a) & set(informe_b))
    if not comunes:
        print("Sin archivos con el mismo nombre en las dos carpetas (misma semilla y género).")
        return
    for archivo in comunes:
        plano_a, plano_b = aplanar(informe_a[archivo]), aplanar(informe_b[archivo])
        print(f"\n{archivo}   {nombre_a}  →  {nombre_b}")
        for clave in plano_a:
            valor_a, valor_b = plano_a[clave], plano_b.get(clave)
            if isinstance(valor_a, (int, float)) and isinstance(valor_b, (int, float)):
                print(f"  {clave:28s} {valor_a:>10.3f} → {valor_b:>10.3f}   Δ {valor_b - valor_a:+.3f}")
            else:
                print(f"  {clave:28s} {str(valor_a):>10s} → {str(valor_b):>10s}")
        genero_a = informe_a[archivo].get("clap", {}).get("genero_percibido")
        genero_b = informe_b[archivo].get("clap", {}).get("genero_percibido")
        if genero_a:
            print(f"  {'género percibido':28s} {genero_a} → {genero_b}")
    # Resumen: el signo MEDIO de cada crítica CLAP a través de todos los archivos.
    suelo = suelo_de_ruido(informe_a, informe_control) if informe_control else {}
    claves_clap = [clave for clave in aplanar(informe_a[comunes[0]]) if clave.startswith("clap:")]
    if claves_clap:
        print(f"\nRESUMEN CLAP ({len(comunes)} archivos) — positivo = {nombre_b} gana en el polo bueno")
        if suelo:
            print("  (el suelo es cuánto se mueve el número SIN cambiar nada: dos renders del mismo")
            print("   código. Un Δ por debajo de su suelo NO dice nada, por bonito que sea el signo.)")
        veredictos = []
        for clave in claves_clap:
            deltas = [aplanar(informe_b[a])[clave] - aplanar(informe_a[a])[clave] for a in comunes]
            coinciden = sum(1 for delta in deltas if delta > 0)
            media = float(np.mean(deltas))
            linea = f"  {clave:28s} Δ medio {media:+.3f}   ({coinciden}/{len(deltas)} a favor)"
            if clave in suelo:
                ruido = suelo[clave]
                # Unánime Y por encima del ruido: es lo único que se puede defender.
                unanime = coinciden == len(deltas) or coinciden == 0
                pasa = abs(media) > ruido and unanime
                linea += f"   suelo ±{ruido:.3f}  {'SIGNIFICATIVO' if pasa else 'dentro del ruido'}"
                if pasa:
                    veredictos.append((clave, media))
            print(linea)
        if suelo:
            if veredictos:
                print("\n  VEREDICTO: solo estas superan su propio ruido —")
                for clave, media in sorted(veredictos, key=lambda par: -abs(par[1])):
                    lado = nombre_b if media > 0 else nombre_a
                    print(f"    · {clave}: gana {lado} ({media:+.3f})")
            else:
                print(f"\n  VEREDICTO: NINGUNA diferencia supera el ruido de la propia medición.")
                print(f"    Con estos datos no se puede decir que {nombre_b} suene distinto de {nombre_a}.")


ARCHIVO_VEREDICTOS = RAIZ / "scripts" / "oido" / "veredictos-del-usuario.json"


def cargar_veredictos():
    if not ARCHIVO_VEREDICTOS.exists():
        return []
    try:
        return json.loads(ARCHIVO_VEREDICTOS.read_text(encoding="utf-8"))
    except Exception as error:
        sys.exit(f"veredictos-del-usuario.json ilegible: {error}")


def guardar_veredictos(veredictos):
    ARCHIVO_VEREDICTOS.write_text(
        json.dumps(veredictos, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def calibrar(oido_clap, etiquetar=None):
    """¿Cuál de estos pares CLAP coincide de verdad con el oído del usuario?

    La cabecera de este archivo lleva meses diciendo que el oído artificial "vale solo lo que
    haya demostrado coincidir con sus veredictos (ver calibrar)" — y `calibrar` no existía.
    Los ocho pares llevan desde el principio pesando igual sin que nadie haya comprobado si
    aciertan; alguno puede estar midiendo humo.
    Esto lo comprueba: con renders que el usuario YA juzgó ("suena guay", "esto es de 10",
    "densos, sin nitidez"), mira qué par separa los buenos de los malos. El que no separe, no
    sirve para decidir — y es mejor saberlo que seguir citándolo.

    Medida: d de Cohen (diferencia de medias partida por la desviación conjunta). |d| < 0,5 es
    no separar; > 0,8 es separar de verdad. Con pocos veredictos NADA de esto es concluyente,
    y el informe lo dice en vez de disimularlo.
    """
    veredictos = cargar_veredictos()
    if etiquetar:
        carpeta, valor = etiquetar
        if valor not in ("bueno", "malo"):
            sys.exit("la etiqueta ha de ser 'bueno' o 'malo'")
        veredictos = [v for v in veredictos if v.get("carpeta") != carpeta]
        veredictos.append({"carpeta": carpeta, "veredicto": valor})
        guardar_veredictos(veredictos)
        print(f"anotado: {carpeta} → {valor}  ({len(veredictos)} veredicto(s) en total)")
        return
    if not veredictos:
        guardar_veredictos([])
        print(f"No hay veredictos todavía. El archivo está en:\n  {ARCHIVO_VEREDICTOS}\n")
        print("Se etiqueta un render que el usuario ya juzgó, con SU palabra:")
        print("  analizar.py calibrar --etiquetar reportes/oido/wav/synthwave-lead=bueno")
        print("  analizar.py calibrar --etiquetar reportes/oido/wav/duros-base=malo")
        print("\nCon ~6 de cada lado ya se ve qué pares aciertan. Hasta entonces, los pares")
        print("CLAP señalan pero no deciden — que es justo lo que dice la cabecera.")
        return

    buenos, malos = [], []
    for veredicto in veredictos:
        carpeta = RAIZ / veredicto["carpeta"] if not os.path.isabs(veredicto["carpeta"]) else Path(veredicto["carpeta"])
        if not carpeta.exists():
            print(f"  (falta, se salta: {veredicto['carpeta']})", file=sys.stderr)
            continue
        informe = describir_carpeta(str(carpeta), oido_clap)
        for entrada in informe.values():
            plano = aplanar(entrada)
            (buenos if veredicto["veredicto"] == "bueno" else malos).append(plano)

    if len(buenos) < 2 or len(malos) < 2:
        print(f"Hacen falta al menos 2 renders de cada lado (hay {len(buenos)} buenos, {len(malos)} malos).")
        return

    claves = [c for c in buenos[0] if c.startswith("clap:")]
    print(f"\nCALIBRACIÓN — {len(buenos)} render(s) que gustaron contra {len(malos)} que no\n")
    print(f"  {'par':30s} {'gustaron':>10s} {'no':>10s} {'separa (d)':>12s}")
    filas = []
    for clave in claves:
        valores_buenos = np.array([p[clave] for p in buenos if clave in p], dtype=float)
        valores_malos = np.array([p[clave] for p in malos if clave in p], dtype=float)
        if len(valores_buenos) < 2 or len(valores_malos) < 2:
            continue
        varianza = (valores_buenos.var(ddof=1) + valores_malos.var(ddof=1)) / 2
        d = float((valores_buenos.mean() - valores_malos.mean()) / np.sqrt(varianza)) if varianza > 1e-12 else 0.0
        filas.append((abs(d), clave, valores_buenos.mean(), valores_malos.mean(), d))
    for _, clave, media_b, media_m, d in sorted(filas, reverse=True):
        juicio = "SEPARA" if abs(d) > 0.8 else ("flojo" if abs(d) > 0.5 else "NO separa")
        print(f"  {clave:30s} {media_b:>10.3f} {media_m:>10.3f} {d:>+12.2f}  {juicio}")
    print("\n  d de Cohen: >0,8 separa · 0,5-0,8 flojo · <0,5 no sirve para decidir.")
    print("  Un par con d NEGATIVO grande está midiendo al revés de lo que dice su nombre.")
    if len(buenos) + len(malos) < 12:
        print(f"  OJO: solo {len(buenos) + len(malos)} renders. Orientativo, no concluyente.")


def main():
    analizador = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    analizador.add_argument("modo", choices=["describir", "comparar", "calibrar"])
    analizador.add_argument("rutas", nargs="*")
    analizador.add_argument("--etiquetar", default=None, metavar="CARPETA=bueno|malo")
    analizador.add_argument("--sin-clap", action="store_true")
    # Carpeta con un render CLON de la referencia (mismo código, misma semilla): da el suelo
    # de ruido de cada métrica en ESTA tanda, que es lo único contra lo que un Δ significa algo.
    analizador.add_argument("--ruido", default=None, metavar="CARPETA")
    argumentos = analizador.parse_args()

    oido_clap = None if argumentos.sin_clap else OidoClap()
    CARPETA_INFORMES.mkdir(parents=True, exist_ok=True)

    if argumentos.modo == "calibrar":
        etiquetar = None
        if argumentos.etiquetar:
            if "=" not in argumentos.etiquetar:
                sys.exit("--etiquetar necesita CARPETA=bueno|malo")
            carpeta, _, valor = argumentos.etiquetar.rpartition("=")
            etiquetar = (carpeta, valor)
        calibrar(oido_clap, etiquetar)
        return

    if argumentos.modo == "describir":
        for ruta in argumentos.rutas:
            informe = describir_carpeta(ruta, oido_clap)
            print(json.dumps(informe, indent=2, ensure_ascii=False))
            destino = CARPETA_INFORMES / f"informe-{Path(ruta).stem}.json"
            destino.write_text(json.dumps(informe, indent=2, ensure_ascii=False))
    else:
        if len(argumentos.rutas) != 2:
            sys.exit("comparar necesita dos carpetas: ANTES DESPUÉS")
        informe_a = describir_carpeta(argumentos.rutas[0], oido_clap)
        informe_b = describir_carpeta(argumentos.rutas[1], oido_clap)
        informe_control = describir_carpeta(argumentos.ruido, oido_clap) if argumentos.ruido else None
        imprimir_comparacion(informe_a, informe_b, Path(argumentos.rutas[0]).name, Path(argumentos.rutas[1]).name,
                             informe_control)


if __name__ == "__main__":
    main()
