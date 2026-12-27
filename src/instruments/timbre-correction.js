/**
 * CORRECCIÓN DE TIMBRE POR BANCO — "los vientos suenan nasales, nunca cálidos con brillo".
 * ============================================================================
 * Queja de oído repetida durante meses y nunca medida. Medida por fin con
 * scripts/eval/wind-timbre-probe.js (nasalidad = energía 800-2000 Hz sobre
 * presencia 2-5k + aire 5-12k), y resultó que NO era un problema, sino DOS,
 * que piden correcciones opuestas:
 *
 *   · TROMPETA y FLAUTAS: exceso real en 800-2000 Hz — el 46-63% de toda su
 *     energía vive ahí (trumpet-uiowa 53%, flute 63%). Eso es literalmente la
 *     banda de la voz "de nariz". Piden un DIP ahí.
 *   · TROMBÓN y TROMPA: al revés — 800-2000 normal, pero presencia y aire a
 *     CERO (1% y 0%). No suenan nasales: suenan APAGADOS, sin metal. Y ahí un
 *     shelf no sirve de nada: amplificar silencio da silencio (medido — el
 *     trombón pasó de 11.92 a 11.61 con +5 dB de shelf). Lo que necesitan es
 *     GENERAR armónicos que no existen, que es lo que hace un excitador: una
 *     saturación suave sobre los medios crea el 2º y 3er armónico en 2-6 kHz,
 *     justo el metal que le falta al bronce grabado de lejos.
 *
 * Referencia para calibrar: los bancos que ya suenan bien en el sistema —
 * sax-phil 1.46, trumpet-stac 1.83, guitar-electric 1.15, cello-phil 2.0.
 * El objetivo no es aplanar a todos, es acercar los descarriados a esa zona.
 *
 * DÓNDE se aplica: UNA vez por muestra, al cargar el banco (offline, sobre el
 * AudioBuffer decodificado). No por voz — un EQ por nota multiplicaría nodos en
 * el hilo de audio y esto no es un efecto artístico, es corregir el material.
 *
 *        window.TIMBRE_CORRECTION_LOG = true (traza por banco)
 */
(function () {
  'use strict';

  // Medido con wind-timbre-probe (mediana de 6 muestras por banco, 2026-07-26).
  // 2ª pasada tras escucha ("mucho mejor pero aún tienen un poco de nasal"): el dip se
  // hace más ANCHO (Q 1.1→0.85) antes que más profundo — un recorte estrecho y hondo deja
  // el instrumento hueco, y la nariz no vive en una frecuencia sino en toda la banda. A
  // los apagados se les añade un dip LEVE además del excitador: al generar armónicos
  // también se refuerza algo de 800-2000, y conviene compensarlo.
  // dip: peaking negativo en la banda nasal · brillo: shelf alto que devuelve el metal.
  const CORRECCION_POR_BANCO = {
    // — Exceso de nariz (NASAL% 46-63): recortar 800-2000 y devolver algo de aire —
    trumpet:                  { nasalidad: 3.68, dip: { f: 1200, g: -6.0, q: 0.85 }, brillo: { f: 3600, g: 3.5 } },
    'trumpet-uiowa':          { nasalidad: 3.88, dip: { f: 1250, g: -6.5, q: 0.85 }, brillo: { f: 3600, g: 4.0 } },
    'trumpet-vsco':           { nasalidad: 2.75, dip: { f: 1100, g: -4.0, q: 0.85 }, brillo: { f: 3600, g: 2.5 } },
    flute:                    { nasalidad: 6.14, dip: { f: 1350, g: -8.0, q: 0.8 }, brillo: { f: 4200, g: 4.5 } },
    'transverse-flute':       { nasalidad: 5.40, dip: { f: 1150, g: -7.0, q: 0.8 }, brillo: { f: 4200, g: 4.0 } },
    'transverse-flute-uiowa': { nasalidad: 4.40, dip: { f: 950,  g: -6.0, q: 0.8 }, brillo: { f: 4200, g: 4.0 } },
    bagpipe:                  { nasalidad: 2.41, dip: { f: 1500, g: -2.5, q: 1.2 }, brillo: null },
    // — Apagados (presencia+aire ~1%): no sobra nariz, FALTA metal. Excitador + shelf —
    trombone:                 { nasalidad: 11.92, dip: { f: 950, g: -4.5, q: 0.85 }, excitador: 0.85, excitadorDesde: 1800, brillo: { f: 2800, g: 5.0 } },
    'trombone-uiowa':         { nasalidad: 6.57,  dip: { f: 950, g: -3.0, q: 0.85 }, excitador: 0.6, excitadorDesde: 1900, brillo: { f: 3000, g: 4.0 } },
    // excitadorDesde marca la frontera: la saturación tiene que nacer POR ENCIMA de la
    // zona nasal del instrumento. Bajarla a 1400 en las trompas disparó su nasalidad de
    // 4.36 a 6.43 — la misma trampa que el excitador de banda ancha, por la puerta de al
    // lado. Y las dos trompas de abajo se quedan SIN excitador: con aire al 0% no hay
    // nada por encima del corte que saturar, así que solo les quitaba cuerpo (3.85→4.36).
    'french-horn':            { nasalidad: 3.85,  dip: null, brillo: { f: 2600, g: 2.5 } },
    'french-horn-phil':       { nasalidad: 11.00, dip: { f: 850, g: -4.5, q: 0.85 }, excitador: 0.8, excitadorDesde: 1700, brillo: { f: 2600, g: 5.0 } },
    'french-horn-swell-phil': { nasalidad: 3.05,  dip: null, brillo: { f: 2600, g: 2.5 } },
    // 11-14, recalibrado con el banco de timbre al volver a aplicarse (ver CORRECCION_DE_CARPETA_DE_BUCLE): la receta
    // de julio (dip −4@1050, excitador 0,5, +4 dB@3200) se hizo sobre las tomas sin normalizar y ahora se pasaba
    // (+7 dB en 2,5-4k, brillo saltando nota a nota 5× el real). La caña vive en 1,6-4 kHz: estante en 1,8 kHz,
    // excitador leve. Error contra Medley 4,40 → 2,04 dB; salto de brillo 0,015 (real 0,017). En CANCIÓN (gypsy-bebop,
    // solo del lead, semilla 7) el excitador sobraba: saturaba más las notas fuertes y el brillo variaba el doble;
    // sin él, bandas 200 Hz-6 kHz contra Medley 2,52 (crudo) → 1,14 dB y desviación del brillo 12,6 → 10,8 (crudo 6,2,
    // real 4,7: levantar la caña deja oír más la diferencia entre tomas; el igualador por toma no mide aquí, sin agudos).
    'clarinet-uiowa':         { nasalidad: 6.50,  dip: { f: 1050, g: -2.0, q: 0.85 }, brillo: { f: 1800, g: 6.0 } },
    clarinet:                 { nasalidad: 2.86,  dip: null, excitador: 0.3, excitadorDesde: 2200, brillo: { f: 3200, g: 2.0 } },
    ney:                      { nasalidad: 2.92,  dip: null, excitador: 0.3, excitadorDesde: 2400, brillo: { f: 3400, g: 2.0 } },
  };

  /** Banco al que pertenece una URL de muestra: .../ready-lite/<banco>/fichero.flac */
  function bancoDesdeUrl(url) {
    const m = String(url || '').match(/ready-lite\/([^/]+)\//);
    return m ? m[1] : null;
  }

  // CARPETAS DE BUCLE HORNEADO QUE HEREDAN LA CORRECCIÓN DE SU TOMA (2026-11-14, el usuario: «el clarinete suena
  // fatal, parece flauta mal tocada»). La corrección se busca por la CARPETA de la muestra, y el 09-09 los bucles
  // horneados (hornear-loops.py) pasaron los bancos a `<carpeta>-loop/`: ninguna clave de la tabla casaba y el
  // clarinete de Iowa —medido con nasalidad 6,50, más nariz que la flauta (6,14)— sonaba en crudo. Banco de timbre
  // contra Medley: −7 dB en 1,6-2,5 kHz, −7 en 2,5-4k, −9,5 en 4-6k; la caña se iba y quedaba el soplo de flauta.
  // Los demás bancos en bucle tampoco casan, y A PROPÓSITO no entran (medido 11-14 con el banco de timbre contra
  // Medley): trumpet-loop→trumpet-uiowa EMPEORA (1,78 → 2,64 dB, +4 dB de sobra en 2,5-6k: la trompeta ya tiene su
  // nariz recortada por voz en trigger-one-shot) y transverse-flute-loop→-uiowa no mejora las bandas (5,59 → 5,46)
  // y dispara el salto de brillo entre notas (0,20 → 0,25; real 0,03). Trombón y gaita no tienen jurado; las
  // trompas de Iowa (horn-iowa) nunca tuvieron entrada. Las recetas de julio de esas claves quedan sin uso.
  const CORRECCION_DE_CARPETA_DE_BUCLE = {
    'clarinet-loop': 'clarinet-uiowa',   // clarinet-loop = las tomas de U Iowa de clarinet-uiowa, en bucle
  };
  function correccionParaUrl(url) {
    const carpeta = bancoDesdeUrl(url);
    if (!carpeta) return null;
    const banco = CORRECCION_DE_CARPETA_DE_BUCLE[carpeta] || carpeta;
    return CORRECCION_POR_BANCO[banco] || null;
  }

  /**
   * Devuelve un AudioBuffer corregido, o el mismo si no hay corrección que aplicar.
   * Es async: el render offline de un sample corto tarda microsegundos, pero el
   * contrato tiene que ser asíncrono porque startRendering lo es.
   */
  async function corregirTimbreDeMuestra(buffer, url) {
    if (!buffer || !buffer.length || !buffer.sampleRate) return buffer;
    const correccion = correccionParaUrl(url);
    if (!correccion || (!correccion.dip && !correccion.brillo && !correccion.excitador)) return buffer;
    const OfflineCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!OfflineCtx) return buffer;

    try {
      const ctx = new OfflineCtx(buffer.numberOfChannels, buffer.length, buffer.sampleRate);
      const fuente = ctx.createBufferSource();
      fuente.buffer = buffer;
      let ultimo = fuente;

      if (correccion.dip) {
        const nasal = ctx.createBiquadFilter();
        nasal.type = 'peaking';
        nasal.frequency.value = correccion.dip.f;
        nasal.gain.value = correccion.dip.g;
        nasal.Q.value = correccion.dip.q || 1;
        ultimo.connect(nasal);
        ultimo = nasal;
      }
      // EXCITADOR DE BANDA (tipo Aphex): satura SOLO lo que ya está por encima de la
      // nariz y lo suma a la señal seca. La primera versión saturaba la señal entera y
      // eso empeoraba justo a quien pretendía ayudar: en un fundamental grave, el 2º y
      // 3er armónico de un tanh caen DENTRO de 800-2000 — el excitador fabricaba la
      // nariz que quería quitar (medido: trombón 5.10 → 5.30 al subirlo). Con el
      // paso-alto delante, los armónicos generados nacen ya arriba, que es donde falta
      // metal, y se puede subir el drive sin ensuciar los medios.
      if (correccion.excitador > 0) {
        const sumador = ctx.createGain();
        sumador.gain.value = 1;
        ultimo.connect(sumador);                       // rama seca íntegra

        const soloAgudos = ctx.createBiquadFilter();
        soloAgudos.type = 'highpass';
        soloAgudos.frequency.value = correccion.excitadorDesde || 2000;
        soloAgudos.Q.value = 0.7;
        const forma = ctx.createWaveShaper();
        const puntos = 2048;
        const curva = new Float32Array(puntos);
        const drive = 1 + correccion.excitador * 14;   // más agresivo: solo afecta arriba
        for (let i = 0; i < puntos; i += 1) {
          const x = (i / (puntos - 1)) * 2 - 1;
          curva[i] = Math.tanh(x * drive) / Math.tanh(drive);
        }
        forma.curve = curva;
        forma.oversample = '4x';
        const mezclaExcitador = ctx.createGain();
        mezclaExcitador.gain.value = correccion.excitador;
        ultimo.connect(soloAgudos);
        soloAgudos.connect(forma);
        forma.connect(mezclaExcitador);
        mezclaExcitador.connect(sumador);              // rama excitada, en paralelo
        ultimo = sumador;
      }
      if (correccion.brillo) {
        const aire = ctx.createBiquadFilter();
        aire.type = 'highshelf';
        aire.frequency.value = correccion.brillo.f;
        aire.gain.value = correccion.brillo.g;
        ultimo.connect(aire);
        ultimo = aire;
      }
      // Compensación de nivel: el dip resta energía y el shelf la suma. Sin esto, la
      // corrección se colaría en la mezcla como un cambio de volumen del instrumento.
      const compensacion = ctx.createGain();
      const deltaDb = (correccion.dip ? correccion.dip.g * 0.35 : 0)
        + (correccion.brillo ? -correccion.brillo.g * 0.25 : 0)
        + (correccion.excitador ? -correccion.excitador * 1.5 : 0);
      compensacion.gain.value = Math.pow(10, -deltaDb / 20);
      ultimo.connect(compensacion);
      compensacion.connect(ctx.destination);
      fuente.start(0);
      const corregido = await ctx.startRendering();
      if (window.TIMBRE_CORRECTION_LOG === true) {
        console.log('[timbre] corregido', bancoDesdeUrl(url), JSON.stringify(correccion));
      }
      return corregido || buffer;
    } catch (e) {
      return buffer;   // nunca romper la carga del banco por una corrección de timbre
    }
  }

  window.corregirTimbreDeMuestra = corregirTimbreDeMuestra;
  window.__correccionTimbrePorBanco = CORRECCION_POR_BANCO;
})();
