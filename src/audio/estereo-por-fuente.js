/**
 * ESTÉREO POR FUENTE — el acompañamiento ocupa el ancho, las anclas se quedan en el centro (2026-10-16, PLAN-DIEZ F2.5)
 * ============================================================================
 * El paneo por rol (track-step-trigger.getAutoDjRolePan) coloca cada fuente a un lado, pero una fuente MONO
 * panoramizada sigue siendo mono: los dos canales llevan la misma onda y la correlación L/R de la mezcla queda
 * en 0,93-0,99 (auditoría 10-16: 15 de 29 renders ≥ 0,95; un disco va de 0,5 a 0,85). Lo que abre una mezcla
 * de verdad es que izquierda y derecha NO sean la misma señal: dobles, salas, pares grabados a dos micros.
 *
 * Esto es la versión barata y segura de eso: en los canales de acompañamiento (pads, cuerdas, teclas, guitarra
 * rítmica, arpegios, stabs, metales) la fuente va al centro (M) y su copia retrasada 8-14 ms según el rol y
 * filtrada por encima de 180 Hz va al lado (S): L = M + S, R = M − S. La suma mono es la fuente exacta. Las anclas —bombo, caja, bajo,
 * sub, voz, lead— no se tocan: la columna mono de la mezcla sigue firme. El retraso por rol es fijo (no un
 * azar): dos pads no se desplazan igual, y la imagen es estable de una canción a otra.
 *
 * Mono: 2M exacto, sin peine (la S se cancela). Nivel 0,6 → correlación de la fuente ~0,47; la de la MEZCLA la mandan las anclas (bombo, bajo, voz), que siguen mono. Se vigila con la correlación del boletín (franja 0,5-0,85) y con la prueba
 * en mono del lector. Knob: ESTEREO_POR_FUENTE = false (fuera); ESTEREO_POR_FUENTE_NIVEL (0,6).
 *
 * LA PERCUSIÓN ANCHA (2026-10-17, PLAN-DIEZ F2.5, segunda vuelta). Medido en techno con la sonda por bus y paso alto
 * de 150 Hz: el bus de batería salía con correlación 1,000 y el mismo RMS en L y R. Y panear no lo arregla: una
 * fuente mono paneada sigue siendo mono (medido: charles a 0,3 y palmas a −0,28 dejan la mezcla en 0,94-0,99). Lo que
 * abre un charles en un disco es que L y R no sean la misma onda: muestra estéreo, par de overheads, ensanchador.
 * Aquí los canales de charles, platos, palmas y percusión menuda llevan el mismo mid/side pero con un retraso CORTO
 * (0,7-0,9 ms: por debajo del umbral de Haas, no hay flam ni doble golpe) y filtrado por encima de 1,5 kHz: solo se
 * abre el brillo del golpe. Bombo, caja, toms y bajo siguen anclas. Knob: PERCUSION_ANCHA = false.
 */
(function () {
  'use strict';

  // Retraso del doble por rol, en ms. Distintos entre sí para que las fuentes no se amontonen en el mismo peine.
  const RETRASO_MS_POR_ROL = [
    [/(pad|string|choir|atmos|texture|drone)/, 14],
    [/(guitar_rhythm|rhythmguitar|^rhythm)/, 12],
    [/(brass|trumpet|trombone|horn|sax)/, 11],
    [/(key|piano|rhodes|wurli|organ|hammond|chord)/, 10],
    [/(arp|pluck|stab)/, 8.5],
  ];
  // Las anclas nunca: si el nombre cae aquí, no hay doble aunque luego case con algo de arriba.
  const ANCLAS = /(kick|^bass|sub|808|snare|reese|\blead\b|vocal|melody|guitar_lead|tom)/;
  const CORTE_DEL_DOBLE_HZ = 180;
  // Percusión: retraso corto (sin flam) y solo el brillo. Ver cabecera, «la percusión ancha».
  const ANCHO_CORTO_POR_ROL = [
    [/(openhat|ohat|hihat|hat|hh|ride|cymbal|crash)/, 0.9],
    [/(clap|rim|shaker|tambour|perc|conga|bongo|cowbell|clave|guiro|cabasa)/, 0.7],
  ];
  const CORTE_DE_LA_PERCUSION_HZ = 1500;

  /** Retraso en ms del lado para esta pista (0 = ancla, va directa). */
  function retrasoDe(nombreDePista) { return dobleDe(nombreDePista).ms; }

  function dobleDe(nombreDePista) {
    const t = String(nombreDePista || '').toLowerCase();
    if (ANCLAS.test(t)) return { ms: 0, corte: 0 };
    if (window.PERCUSION_ANCHA !== false) {
      for (const [patron, ms] of ANCHO_CORTO_POR_ROL) if (patron.test(t)) return { ms, corte: CORTE_DE_LA_PERCUSION_HZ };
      // El stab del club (`instrument` en techno: fm-golpe, pluck) es percusivo y mono, y en techno pesa 3× más que la
      // batería en los agudos (sonda por bus, 10-17): mismo ensanchador corto. En banda `instrument` es el solista, ancla.
      if (t === 'instrument' && typeof window.isElectronicGenre === 'function' && window.isElectronicGenre(window.state && window.state.autoComposerGenre)) {
        return { ms: 0.9, corte: CORTE_DE_LA_PERCUSION_HZ };
      }
    }
    if (/(clap|rim|shaker|tambour|perc|conga|bongo|cowbell|clave|guiro|cabasa|openhat|ohat|hihat|hat|hh|ride|cymbal|crash)/.test(t)) return { ms: 0, corte: 0 };
    for (const [patron, ms] of RETRASO_MS_POR_ROL) if (patron.test(t)) return { ms, corte: CORTE_DEL_DOBLE_HZ };
    return { ms: 0, corte: 0 };
  }

  const cableados = new Map();   // pista → { nivelL, nivelR } para poder apagarlo en vivo
  let numeroDeCableado = 0;      // la clave no puede salir de cableados.size: al soltar entradas se repetiría

  // Cada trozo de radio trae un OfflineAudioContext nuevo: sin esto el mapa retiene sus nodos, y con ellos el contexto.
  function soltarCableadosDeContextosViejos(contextoActual) {
    for (const [clave, { nivelL }] of cableados) {
      const contexto = nivelL.context;
      if (contexto === contextoActual) continue;
      if (!contexto || contexto.state === 'closed' || typeof contexto.startRendering === 'function') cableados.delete(clave);
    }
  }

  /**
   * Cablea desde → (lado) → hasta en el canal `nombre`. Devuelve el nodo de ENTRADA (al que quedó conectado
   * `desde`) si el canal lleva lado; false si es un ancla o está apagado (el llamador conecta directo).
   */
  function cablear(ctx, nombre, desde, hasta) {
    if (window.ESTEREO_POR_FUENTE === false || !ctx || !desde || !hasta) return false;
    const { ms, corte: corteHz } = dobleDe(nombre);
    if (!ms) return false;
    try {
      const nivel = Math.max(0, Math.min(0.8, Number.isFinite(Number(window.ESTEREO_POR_FUENTE_NIVEL)) ? Number(window.ESTEREO_POR_FUENTE_NIVEL) : 0.6));
      // MID/SIDE, no cruce: estas voces son MONO (trigger-one-shot lo midió), y un cruce simétrico de una
      // fuente mono da el MISMO resultado en los dos lados —medido: correlación 0,909 con y sin—. Aquí el
      // centro (M) es la fuente tal cual y el lado (S) es su copia retrasada y filtrada: L = M + S, R = M − S.
      // La suma mono es 2M exacta (sin peine), y la correlación baja a ~(M²−S²)/(M²+S²).
      // L Y R SEPARADOS (2026-11-01): antes L y R salían del mono, y lo que llegaba paneado se colapsaba al
      // centro (pan ±1 solo bajaba 3 dB). Aquí pasaban por `mono` el hi-hat y la palmada del canal (pan 0,3 y
      // −0,2), y sobre todo el paneo por voz de las pistas melódicas: rol, unísonos, tomas de guitarra. Ahora
      // L = L + S y R = R − S: la S se sigue cancelando en la suma mono, y el mono solo alimenta el lado.
      const entrada = ctx.createGain(); entrada.channelCount = 2; entrada.channelCountMode = 'explicit'; entrada.channelInterpretation = 'speakers';
      desde.connect(entrada);
      const separador = ctx.createChannelSplitter(2);
      entrada.connect(separador);
      const mono = ctx.createGain(); mono.channelCount = 1; mono.channelCountMode = 'explicit'; mono.channelInterpretation = 'speakers';
      entrada.connect(mono);
      const corte = ctx.createBiquadFilter(); corte.type = 'highpass'; corte.frequency.value = corteHz; corte.Q.value = 20 * Math.log10(Math.SQRT1_2);   // highpass: la Q de Web Audio va en dB
      const retraso = ctx.createDelay(0.05); retraso.delayTime.value = ms / 1000;
      const lado = ctx.createGain(); lado.gain.value = nivel;
      const ladoInvertido = ctx.createGain(); ladoInvertido.gain.value = -1;
      mono.connect(corte); corte.connect(retraso); retraso.connect(lado); lado.connect(ladoInvertido);
      const juntador = ctx.createChannelMerger(2);
      separador.connect(juntador, 0, 0); lado.connect(juntador, 0, 0);            // L' = L + S
      separador.connect(juntador, 1, 1); ladoInvertido.connect(juntador, 0, 1);   // R' = R − S
      juntador.connect(hasta);
      soltarCableadosDeContextosViejos(ctx);
      numeroDeCableado += 1;
      cableados.set(nombre + '#' + numeroDeCableado, { nivelL: lado, nivelR: lado, ms });
      return entrada;   // el nodo al que quedó conectado `desde`: quien duerma/despierte el canal desconecta ESTE, no `hasta`
    } catch (error) {
      window.RedDeFallos?.avisar(error, 'estéreo por fuente: cablear ' + nombre);
      return false;
    }
  }

  /** Nivel del doble en vivo (0 = fuera, para el A/B sin recargar). */
  function nivel(valor) {
    const v = Math.max(0, Math.min(0.6, Number(valor) || 0));
    for (const { nivelL, nivelR } of cableados.values()) { nivelL.gain.value = v; nivelR.gain.value = v; }
    return cableados.size;
  }

  window.EstereoPorFuente = { cablear, nivel, retrasoDe, cableados: () => Object.fromEntries([...cableados].map(([k, v]) => [k, v.ms])) };
})();
