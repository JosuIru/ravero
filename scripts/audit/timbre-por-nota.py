#!/usr/bin/env python3
"""
AUDITORÍA DE TIMBRE NOTA A NOTA — "hay trompetas, violines y guitarras que no acaban de
sonar bien del todo".
============================================================================================
Lo que YA estaba cubierto y por qué no bastaba:
  · scripts/audit/sample-quality.py  → afinación (cents), clipping, nivel. Dice si la nota
    correcta está en su sitio y afinada, pero él mismo avisa: "no oye el timbre".
  · scripts/eval/wind-timbre-probe.js → nasalidad, pero por MEDIANA de banco y solo vientos.
    Un banco puede tener una mediana perfecta y tres notas que suenan a otro instrumento.
  · scripts/validate/instrument-realism-audit.js → estiramiento de zona y capas de velocidad.

Lo que falta y mide este script: la COHERENCIA DENTRO DEL BANCO. Un instrumento real recorre
su registro con un timbre que cambia despacio; cuando una muestra concreta rompe esa curva
—una nota mucho más brillante, mucho más áspera o que salta de nivel— el oído no lo lee como
"esa nota está mal", lo lee como "este instrumento no acaba de sonar bien". Ese fue
exactamente el diagnóstico del violín agudo de clásica (07-27): a partir de F5 las capas ff
concentraban 40-70% de su energía en 2-5 kHz mientras el resto del banco iba al 10-20%.

Tres métricas por muestra, todas relativas a sus NOTAS VECINAS del mismo banco (así vale
para cualquier familia, sin tablas por instrumento, y sin marcar como raro el cambio normal
de timbre a lo largo del registro):
  · BRILLO   = centroide espectral / f0 esperada. Normalizar por la fundamental es lo que
               permite comparar un C3 con un A5: mide en qué armónico está la energía, no
               en qué frecuencia. Un salto = la nota suena "de otro instrumento".
  · FILO     = % de energía entre el 2º armónico y 5 kHz — la banda donde el oído más duele
               (Fletcher-Munson), pero SOLO su parte por encima del cuerpo de la nota. Es lo
               que se percibe como "grita / pita / chirría". No aplica a notas tan agudas que
               su fundamental ya vive ahí (un Do7 de clarinete): ahí no hay filo que medir.
  · NIVEL    = RMS de la parte activa (sonoridad, no pico: en cuerda pulsada el pico lo
               manda el ataque). Una nota 3 dB por encima de sus vecinas "salta".

Uso:  python3 scripts/audit/timbre-por-nota.py                    (todos los bancos)
      python3 scripts/audit/timbre-por-nota.py violin trumpet     (bancos concretos)
      python3 scripts/audit/timbre-por-nota.py --detalle violin   (tabla nota a nota)
      python3 scripts/audit/timbre-por-nota.py --nivelar violin   (propone compensar niveles)
      python3 scripts/audit/timbre-por-nota.py --nivelar --escribir violin  (lo aplica)
      python3 scripts/audit/timbre-por-nota.py --comparar=reportes/instrument-timbre-probe.json
                                                  (cruza archivo vs salida real del motor)

Salida != 0 si algún banco tiene muestras marcadas GRAVE. No sustituye al oído: da la lista
corta de sospechosos con archivo y nota para ir a escucharlos uno a uno.
"""
import sys
import os
import json
import glob
import wave
import subprocess
import numpy as np

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DIR_MANIFESTS = os.path.join(RAIZ, 'assets', 'multisamples')

# Percusión e inarmónicos: no tienen f0 ni curva de registro, el brillo relativo no significa
# nada. Misma lista que sample-quality.py (ahí se excluyen del análisis de afinación).
NO_TONALES = {
    'vibraphone', 'tubular-bells', 'marimba', 'glass', 'timpani', 'metal-perc',
    'darbuka', 'conga', 'bongo', 'djembe', 'framedrum', 'drums-acoustic', 'drums-808',
    'finger-cymbals', 'kalimba',
}

# La referencia es la VECINDAD (±5 semitonos), no el banco entero: el timbre de un
# instrumento real cambia mucho a lo largo del registro (una cuerda grave siempre tiene el
# centroide más alto respecto a su fundamental que una aguda), así que comparar contra la
# mediana global marcaba como "raros" los extremos normales del banco. Lo que delata una
# muestra mala es romper la curva LOCAL: sonar distinta de sus vecinas inmediatas.
SEMITONOS_VECINDAD = 5
UMBRAL_BRILLO_AVISO, UMBRAL_BRILLO_GRAVE = 2.2, 3.5      # ×mediana de las vecinas
UMBRAL_FILO_AVISO, UMBRAL_FILO_GRAVE = 2.5, 4.0          # ×mediana de las vecinas
UMBRAL_NIVEL_AVISO, UMBRAL_NIVEL_GRAVE = 3.0, 6.0        # dB sobre la mediana de las vecinas
# Mínimos ABSOLUTOS: sin ellos, un banco muy oscuro (mediana de filo del 1%) convierte
# cualquier nota del 9% en un "×9" alarmante que no se oye como problema. Un porcentaje de
# energía en 2-5 kHz por debajo de estos valores no chirría por mucho que destaque.
FILO_MINIMO_AVISO, FILO_MINIMO_GRAVE = 18.0, 30.0        # % de energía en 2-5 kHz


def midi_a_hz(midi):
    return 440.0 * 2 ** ((midi - 69) / 12.0)


def _decodificar_con_ffmpeg(ruta):
    """flac/mp3/ogg → PCM mono 44.1k por stdout. Media biblioteca de muestras no es .wav
    (trumpet y viola son flac, strings-ensemble mp3): sin esto el informe los omitía en
    silencio, justo las familias por las que se pregunta. ffmpeg es opcional — si no está,
    esos bancos salen en la lista de SIN ANALIZAR en vez de desaparecer."""
    try:
        crudo = subprocess.run(
            ['ffmpeg', '-v', 'quiet', '-i', ruta, '-f', 's16le', '-ac', '1', '-ar', '44100', '-'],
            stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=30, check=False).stdout
    except (FileNotFoundError, subprocess.TimeoutExpired):
        return None, 0
    if not crudo or len(crudo) < 4096:
        return None, 0
    return np.frombuffer(crudo, dtype=np.int16).astype(np.float32) / 32768.0, 44100


def leer_wav_mono(ruta):
    """Devuelve (muestras float32 mono, sample rate) o (None, 0)."""
    if not ruta.lower().endswith('.wav'):
        return _decodificar_con_ffmpeg(ruta)
    try:
        with wave.open(ruta, 'rb') as w:
            canales, ancho, sr, n = w.getnchannels(), w.getsampwidth(), w.getframerate(), w.getnframes()
            if ancho != 2 or n <= 0:
                return None, 0
            datos = np.frombuffer(w.readframes(n), dtype=np.int16).astype(np.float32) / 32768.0
    except Exception:
        return None, 0
    if canales > 1:
        datos = datos.reshape(-1, canales).mean(axis=1)
    return datos, sr


def medir_muestra(ruta, midi):
    """Brillo relativo a la fundamental, % de energía en 2-5 kHz y pico en dBFS."""
    datos, sr = leer_wav_mono(ruta)
    if datos is None or len(datos) < 2048:
        return None
    # Ventana desde el primer sonido: los silencios de cabecera sesgan el espectro hacia
    # el ruido de sala. 1.2 s cubre ataque + cuerpo sin arrastrar la cola de reverb.
    umbral = np.abs(datos).max() * 0.02
    inicio = int(np.argmax(np.abs(datos) > umbral)) if umbral > 0 else 0
    segmento = datos[inicio:inicio + int(sr * 1.2)]
    if len(segmento) < 2048:
        return None
    pico = float(np.abs(segmento).max())
    if pico <= 1e-6:
        return None
    # El nivel se juzga por RMS de la parte ACTIVA, no por pico: en instrumentos pulsados
    # (guitarra, arpa, pizzicato) el pico lo domina el transitorio del ataque, y dos muestras
    # igual de sonoras pueden diferir 6 dB de pico solo porque una se pulsó más cerca del
    # puente. Atenuar por pico habría "corregido" muestras que no suenan más fuertes.
    # Mismo criterio de parte activa que sample-quality.py (umbral al 5% del pico).
    activo = segmento[np.abs(segmento) > pico * 0.05]
    rms = float(np.sqrt((activo ** 2).mean())) if activo.size else 0.0
    if rms <= 1e-6:
        return None
    espectro = np.abs(np.fft.rfft(segmento * np.hanning(len(segmento)))) ** 2
    frecuencias = np.fft.rfftfreq(len(segmento), 1 / sr)
    total = float(espectro.sum()) + 1e-12
    centroide = float((frecuencias * espectro).sum() / total)
    f0 = midi_a_hz(midi)
    # FILO = energía en 2-5 kHz que está POR ENCIMA del 2º armónico. El suelo de la banda tiene
    # que subir con la nota: medir 2-5 kHz en absoluto marcaba como "100% de filo" un Do7 de
    # clarinete, un Re7 de arpa o un piano en 102 — notas cuya FUNDAMENTAL (2093, 2349, 2960 Hz)
    # ya cae dentro de la banda. Ese 100% no es aspereza, es la nota. Lo que se oye como chirrido
    # es que los armónicos ALTOS pesen más que el cuerpo, y eso solo tiene sentido medirlo por
    # encima de f0. Si ni siquiera el 2º armónico llega a 5 kHz de margen, la métrica no aplica
    # (None) en vez de inventarse un veredicto: el instrumento vive ahí arriba.
    suelo_de_filo = max(2000.0, f0 * 2.5)
    filo = (float(espectro[(frecuencias >= suelo_de_filo) & (frecuencias < 5000)].sum() / total) * 100
            if suelo_de_filo < 5000 else None)
    return {
        'brillo': centroide / f0 if f0 > 0 else 0.0,   # ~"en qué armónico vive la energía"
        'filo': filo,
        'nivel_db': 20 * np.log10(rms),   # sonoridad (RMS activo), el criterio de nivel
        'pico_db': 20 * np.log10(pico),   # informativo: clipping/transitorio
    }


def auditar_banco(ruta_manifest, detalle=False):
    banco = os.path.basename(ruta_manifest).replace('-manifest.json', '')
    if banco in NO_TONALES:
        return None
    try:
        with open(ruta_manifest, encoding='utf-8') as fh:
            manifest = json.load(fh)
    except Exception:
        return None

    medidas = []
    for entrada in manifest.get('files', []):
        midi = entrada.get('midi')
        rel = entrada.get('file')
        if not isinstance(midi, (int, float)) or not rel:
            continue
        ruta = os.path.join(RAIZ, rel)
        if not os.path.exists(ruta):
            continue
        medida = medir_muestra(ruta, midi)
        if medida:
            # El nivel que se OYE es el del archivo por su compensación ya declarada en el
            # manifest. Sumarla aquí hace que el informe sea idempotente: tras nivelar, esas
            # muestras dejan de salir marcadas en vez de reaparecer y pedir otra corrección.
            trim = entrada.get('gainMul')
            trim = float(trim) if isinstance(trim, (int, float)) and trim > 0 else 1.0
            medida['nivel_orig'] = medida['nivel_db']   # el archivo tal cual, sin compensar
            medida['nivel_db'] += 20 * np.log10(trim)
            medida['pico_db'] += 20 * np.log10(trim)
            medida.update(midi=int(midi), archivo=os.path.basename(rel),
                          vel=f"{entrada.get('velLow', 0)}-{entrada.get('velHigh', 127)}",
                          entrada=entrada, trim_actual=trim)
            medidas.append(medida)

    if len(medidas) < 4:
        # Sin muestras medibles no hay curva contra la que comparar. Casi siempre es un banco
        # en .flac (el lector wav nativo no lo abre, igual que en sample-quality.py). Se
        # REPORTA en vez de callarse: un banco ausente del informe no es un banco sano.
        total_declaradas = sum(1 for e in manifest.get('files', []) if e.get('file'))
        return {'banco': banco, 'saltado': f"{len(medidas)}/{total_declaradas} muestras legibles "
                f"(¿.flac? este auditor solo lee .wav)"}

    med_brillo = float(np.median([m['brillo'] for m in medidas]))
    filos_medibles = [m['filo'] for m in medidas if m['filo'] is not None]
    med_filo = float(np.median(filos_medibles)) if filos_medibles else 0.0
    med_pico = float(np.median([m['nivel_db'] for m in medidas]))

    def referencia_local(muestra, campo):
        """Mediana del campo entre las muestras vecinas en el registro Y DE LA MISMA CAPA de
        velocidad (excluida ella misma). Lo de la capa no es un detalle: un banco con pp/mf/ff
        tiene, por diseño, capas más flojas y más oscuras que otras, así que mezclarlas hacía
        que un pp normal apareciera como '+10 dB sobre sus vecinas'. Solo se comparan cosas
        comparables. None si no hay vecinas suficientes: sin referencia no se acusa."""
        vecinas = [otra[campo] for otra in medidas
                   if otra is not muestra
                   and otra['vel'] == muestra['vel']
                   and abs(otra['midi'] - muestra['midi']) <= SEMITONOS_VECINDAD
                   and otra[campo] is not None]
        return float(np.median(vecinas)) if len(vecinas) >= 2 else None

    hallazgos = []
    propuestas = []
    for m in medidas:
        motivos = []
        gravedad = 0
        ref_brillo = referencia_local(m, 'brillo')
        ref_filo = referencia_local(m, 'filo')
        ref_pico = referencia_local(m, 'nivel_db')

        if ref_brillo and ref_brillo > 0:
            razon_brillo = m['brillo'] / ref_brillo
            if razon_brillo >= UMBRAL_BRILLO_AVISO:
                motivos.append(f"brillo ×{razon_brillo:.1f} vs vecinas")
                gravedad = max(gravedad, 2 if razon_brillo >= UMBRAL_BRILLO_GRAVE else 1)
        if ref_filo is not None and m['filo'] is not None and m['filo'] >= FILO_MINIMO_AVISO:
            razon_filo = m['filo'] / ref_filo if ref_filo > 0.5 else float('inf')
            if razon_filo >= UMBRAL_FILO_AVISO:
                grave = razon_filo >= UMBRAL_FILO_GRAVE and m['filo'] >= FILO_MINIMO_GRAVE
                motivos.append(f"filo 2-5k {m['filo']:.0f}% (vecinas {ref_filo:.0f}%)")
                gravedad = max(gravedad, 2 if grave else 1)
        if ref_pico is not None:
            exceso_db = m['nivel_db'] - ref_pico
            if exceso_db >= UMBRAL_NIVEL_AVISO:
                motivos.append(f"nivel +{exceso_db:.1f} dB vs vecinas")
                gravedad = max(gravedad, 2 if exceso_db >= UMBRAL_NIVEL_GRAVE else 1)
                # Propuesta de compensación para --nivelar. SOLO se bajan las muestras que
                # sobresalen: atenuar es inocuo, mientras que subir una muestra floja sube
                # también su ruido de fondo y puede empeorar lo que pretende arreglar.
                # Corrección topada a 6 dB — más que eso deja de ser nivelar y pasa a ser
                # reescribir la dinámica del banco, y eso es decisión de oído, no de script.
                # La propuesta se calcula SIEMPRE sobre los niveles SIN compensar, nunca sobre
                # los ya corregidos. Si se midiera sobre el resultado, bajar una muestra movería
                # la mediana de la vecindad y haría destacar a la siguiente: una carrera hacia
                # abajo que en dos o tres pasadas dejaría el banco hundido. Así la corrección es
                # absoluta y determinista — ejecutarlo diez veces da exactamente lo mismo.
                ref_orig = referencia_local(m, 'nivel_orig')
                if ref_orig is None:
                    continue
                exceso_original = m['nivel_orig'] - ref_orig
                if exceso_original < UMBRAL_NIVEL_AVISO:
                    continue
                # Tope de 6 dB: por debajo de eso la muestra está mal grabada y lo que toca es
                # sustituirla, no seguir bajándole el volumen hasta que desaparezca.
                correccion_db = min(exceso_original, 6.0)
                gain_nuevo = round(10 ** (-correccion_db / 20), 3)
                if abs(gain_nuevo - m['trim_actual']) < 0.005:
                    continue   # ya está compensada con ese mismo valor
                propuestas.append({
                    'entrada': m['entrada'],
                    'archivo': m['archivo'],
                    'midi': m['midi'],
                    'gain_nuevo': gain_nuevo,
                    'correccion_db': correccion_db,
                })
        if motivos:
            hallazgos.append({'midi': m['midi'], 'archivo': m['archivo'], 'vel': m['vel'],
                              'motivos': motivos, 'gravedad': gravedad})

    hallazgos.sort(key=lambda h: (-h['gravedad'], -h['midi']))
    return {'banco': banco, 'n': len(medidas), 'hallazgos': hallazgos, 'medidas': medidas,
            'medianas': (med_brillo, med_filo, med_pico), 'detalle': detalle,
            'propuestas': propuestas, 'manifest': manifest, 'ruta_manifest': ruta_manifest}


def imprimir(resultado):
    banco, hallazgos = resultado['banco'], resultado['hallazgos']
    med_brillo, med_filo, med_pico = resultado['medianas']
    graves = [h for h in hallazgos if h['gravedad'] == 2]
    marca = '✗' if graves else ('⚠' if hallazgos else '✓')
    print(f"\n{marca} {banco}  ({resultado['n']} muestras · brillo mediano ×{med_brillo:.1f} f0 · "
          f"filo mediano {med_filo:.0f}% · nivel mediano {med_pico:.1f} dBFS RMS)")
    for h in hallazgos[:12]:
        etiqueta = 'GRAVE' if h['gravedad'] == 2 else 'aviso'
        print(f"    [{etiqueta}] midi {h['midi']:>3} vel {h['vel']:<7} {h['archivo']:<34} {' · '.join(h['motivos'])}")
    if len(hallazgos) > 12:
        print(f"    … y {len(hallazgos) - 12} más")
    if resultado['detalle']:
        print(f"\n    {'midi':>4} {'vel':>8} {'brillo(×f0)':>12} {'filo2-5k%':>10} {'nivel RMS':>10} {'pico':>7}")
        for m in sorted(resultado['medidas'], key=lambda x: x['midi']):
            filo_txt = f"{m['filo']:.1f}" if m['filo'] is not None else "n/a"
            print(f"    {m['midi']:>4} {m['vel']:>8} {m['brillo']:>12.1f} {filo_txt:>10} "
                  f"{m['nivel_db']:>10.1f} {m['pico_db']:>7.1f}")


def _outliers_por_vecindad(puntos, campo, umbral, minimo_absoluto=None):
    """Índices de los puntos que se salen de la curva de sus vecinos en un campo dado.
    Misma idea que el análisis del banco, pero sobre una lista genérica {midi, <campo>}:
    sirve igual para las muestras de un manifest que para las notas medidas a la salida."""
    fuera = {}
    for punto in puntos:
        valor = punto.get(campo)
        if valor is None:
            continue
        vecinos = [p[campo] for p in puntos
                   if p is not punto and p.get(campo) is not None
                   and abs(p['midi'] - punto['midi']) <= SEMITONOS_VECINDAD]
        if len(vecinos) < 2:
            continue
        referencia = float(np.median(vecinos))
        if campo == 'nivel_db':
            if valor - referencia >= umbral:
                fuera[punto['midi']] = f"+{valor - referencia:.1f} dB"
        else:
            if minimo_absoluto is not None and valor < minimo_absoluto:
                continue
            if referencia > 0.5 and valor / referencia >= umbral:
                fuera[punto['midi']] = f"{valor:.0f}% (vecinas {referencia:.0f}%)"
    return fuera


def comparar_con_sonda(ruta_probe):
    """Cruza la medida de los ARCHIVOS con la de la SALIDA del motor (instrument-timbre-probe).
    La combinación de las dos es lo que dice DÓNDE está el problema, que es lo único que
    permite arreglar sin depender del oído:
        material → la muestra ya viene mal y la cadena no lo tapa
        cadena   → el archivo está bien y algo del género lo estropea
        corregido→ el archivo está mal pero la cadena ya lo doma (no tocar)
    """
    with open(ruta_probe, encoding='utf-8') as fh:
        datos = json.load(fh)
    pares = datos.get('pares') or []
    if not pares:
        print(f"✗ {ruta_probe} no contiene pares medidos")
        return 1

    problemas = 0
    for par in pares:
        instrumento, genero = par.get('instrumento'), par.get('genero')
        notas = par.get('notas') or []
        print(f"\n══ {instrumento} en {genero} ── {len(notas)} notas medidas a la salida")

        resultado = auditar_banco(os.path.join(DIR_MANIFESTS, f'{instrumento}-manifest.json'))
        if not resultado or resultado.get('saltado'):
            print("   (sin medida de archivos con la que cruzar)")
            continue

        # La sonda toca a una velocity fija, así que se compara contra la capa que de verdad
        # sonaría a esa velocity — no contra todas las capas mezcladas.
        vel_sonda = round(float(datos.get('velocity', 0.95)) * 127)
        muestras = []
        for m in resultado['medidas']:
            try:
                low, high = (int(x) for x in str(m['vel']).split('-'))
            except ValueError:
                low, high = 0, 127
            if low <= vel_sonda <= high:
                muestras.append(m)
        if not muestras:
            muestras = resultado['medidas']

        filo_archivo = _outliers_por_vecindad(muestras, 'filo', UMBRAL_FILO_AVISO, FILO_MINIMO_AVISO)
        nivel_archivo = _outliers_por_vecindad(muestras, 'nivel_db', UMBRAL_NIVEL_AVISO)
        filo_salida = _outliers_por_vecindad(notas, 'filo', UMBRAL_FILO_AVISO, FILO_MINIMO_AVISO)
        nivel_salida = _outliers_por_vecindad(notas, 'nivel_db', UMBRAL_NIVEL_AVISO)

        for etiqueta, en_archivo, en_salida in (('filo', filo_archivo, filo_salida),
                                                ('nivel', nivel_archivo, nivel_salida)):
            for midi in sorted(set(en_archivo) | set(en_salida), reverse=True):
                dentro, fuera = en_archivo.get(midi), en_salida.get(midi)
                if dentro and fuera:
                    veredicto, accion = 'MATERIAL', 'compensar la muestra (--nivelar) o sustituirla'
                elif fuera:
                    veredicto, accion = 'CADENA', f'algo de la cadena de {genero} lo genera; el archivo está sano'
                else:
                    veredicto, accion = 'corregido', 'la cadena ya lo doma — no tocar'
                if veredicto == 'corregido':
                    continue
                problemas += 1
                print(f"   [{veredicto}] midi {midi:>3} {etiqueta}: "
                      f"archivo {dentro or 'ok'} · salida {fuera or 'ok'}  → {accion}")
        if not problemas:
            print("   ✓ nada fuera de la curva ni en el archivo ni a la salida")
    return 1 if problemas else 0


def nivelar(resultado, escribir):
    """Escribe (o simula) el gainMul por muestra en el manifest del banco. Devuelve el nº de
    muestras compensadas. El campo lo lee sampler-bank-loading.js al cargar el banco: corrige
    la nota concreta sin tocar el archivo ni el nivel del resto, y se revierte borrándolo."""
    propuestas = resultado.get('propuestas') or []
    if not propuestas:
        return 0
    print(f"\n  Nivelado de {resultado['banco']} ({'ESCRIBIENDO' if escribir else 'simulación'}):")
    for p in propuestas:
        print(f"    midi {p['midi']:>3}  {p['archivo']:<34} −{p['correccion_db']:.1f} dB  → gainMul {p['gain_nuevo']}")
        if escribir:
            p['entrada']['gainMul'] = p['gain_nuevo']
    if escribir:
        with open(resultado['ruta_manifest'], 'w', encoding='utf-8') as fh:
            json.dump(resultado['manifest'], fh, ensure_ascii=False, indent=1)
            fh.write('\n')
    return len(propuestas)


def main():
    argumentos = [a for a in sys.argv[1:] if not a.startswith('--')]
    # --comparar cruza los archivos con lo que MIDE la sonda a la salida del motor
    # (scripts/eval/instrument-timbre-probe.js). Es un modo aparte: no audita bancos sueltos.
    ruta_probe = next((a.split('=', 1)[1] for a in sys.argv[1:] if a.startswith('--comparar=')), None)
    if ruta_probe:
        return comparar_con_sonda(ruta_probe)
    detalle = '--detalle' in sys.argv
    # --nivelar simula; --nivelar --escribir toca el manifest. Nunca se escribe sin pedirlo:
    # es una corrección de material y merece que se vea antes el diff propuesto.
    modo_nivelar = '--nivelar' in sys.argv
    escribir = '--escribir' in sys.argv
    manifests = sorted(glob.glob(os.path.join(DIR_MANIFESTS, '*-manifest.json')))
    if argumentos:
        manifests = [m for m in manifests
                     if os.path.basename(m).replace('-manifest.json', '') in argumentos]
        if not manifests:
            print(f"No hay manifest para: {', '.join(argumentos)}")
            return 1

    bancos_graves, bancos_con_avisos, analizados = [], 0, 0
    saltados = []
    nivelados = 0
    for ruta in manifests:
        resultado = auditar_banco(ruta, detalle)
        if not resultado:
            continue
        if resultado.get('saltado'):
            saltados.append(f"{resultado['banco']} — {resultado['saltado']}")
            continue
        analizados += 1
        if resultado['hallazgos']:
            imprimir(resultado)
            bancos_con_avisos += 1
            if any(h['gravedad'] == 2 for h in resultado['hallazgos']):
                bancos_graves.append(resultado['banco'])
            if modo_nivelar:
                nivelados += nivelar(resultado, escribir)
        elif argumentos:
            imprimir(resultado)

    print(f"\n=== RESUMEN ===\n  Bancos analizados: {analizados}")
    print(f"  Con muestras fuera de la curva de su banco: {bancos_con_avisos}")
    if modo_nivelar:
        verbo = 'compensadas en el manifest' if escribir else 'compensables (simulación, usa --escribir)'
        print(f"  Muestras {verbo}: {nivelados}")
    if saltados:
        print(f"  SIN ANALIZAR ({len(saltados)}) — no se puede afirmar que estén sanos:")
        for linea in saltados:
            print(f"    · {linea}")
    if bancos_graves:
        print(f"  GRAVES: {', '.join(bancos_graves)}")
        print("\n  Siguiente paso: escuchar esas notas concretas. Si el .wav crudo ya suena mal,\n"
              "  el arreglo es de material (recortar/sustituir la muestra o excluirla del manifest).\n"
              "  Si el crudo suena bien, es la cadena de reproducción (ver trigger-one-shot.js).")
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
