/**
 * RHODES DE HOUSE — el piano eléctrico con mordida y en su sitio (2026-10-14).
 * ============================================================================
 * Usuario: «mira por qué queda apagado» (soulful-house, la única cara de house claramente apagada en el cuerpo:
 * presencia −15,8 y aire −19,7 sobre los medios). Medido pista a pista (cuerpo, 30 s desde 110 s, semilla 7):
 *   acordes (rhodes) −15,8 dB rms · presencia −20,7 · aire −39,2   ← el bus de instrumentos ENTERO tiene este perfil
 *   stab             −26,3        · presencia  −9,9 · aire −25,6
 *   lead             −36,1        · presencia  −6,3 · aire −12,5
 * La batería de soulful-house mide igual que la de peak. El banco «rhodes» es un Wurlitzer EP200 grabado muy
 * cálido: la capa f del Re♭4 cae −29 dB de presencia y −59 de aire, y la mp no tiene NADA por encima de 4 kHz
 * (−90). Un espía en el selector de zonas dice que suenan sobre todo las capas f/ff (667 de 815 notas): no es
 * que se toque flojo, es la muestra. Y suena 10 dB por encima del stab: tapa el lead y se come el grave (en la
 * mezcla el sub queda +2 dB sobre los medios, frente a +11 en peak).
 *
 * Dos gestos, en el canal de la pista de acordes y solo cuando su banco es el piano eléctrico en house/deephouse:
 *   1. MORDIDA en paralelo (un excitador): copia de lo que hay por encima de ~700 Hz → saturación suave → otra vez
 *      paso-alto (fuera la intermodulación grave) → se suma. Es el «bark» de un Rhodes empujado por su ampli, el
 *      que lleva el house de disco; la nota limpia sigue entera. Knob: window.RHODES_MORDIDA = false.
 *   2. NIVEL: el canal baja 5 dB para que asomen stab y lead. Knob: window.RHODES_NIVEL_DB (def −5; 0 = igual).
 * Medido (bus de instrumentos / mezcla, presencia·aire): antes −19,7·−40,6 / −12,9·−15,3; con mordida 0,6 y −3,5 dB
 * −14,1·−35,9 / −10,5·−14,2; con 0,9 y −5 dB (los de ahora) −13,3·−34,4 / −9,9·−13,4. Mezcla de mordida:
 * window.RHODES_MORDIDA_MEZCLA (def 0,9). El sub de la cara sigue bajo (+3,7 frente a +11 de peak): es su bajo
 * eléctrico, no un sub de síntesis, y eso es idioma.
 * Todo: window.RHODES_DE_HOUSE = false.
 *
 * Por qué un nodo fijo que se funde por compás (run-bar) y no un efecto por voz: el canal melódico se crea UNA vez
 * por pista y el AutoDJ cambia de género sin recrearlo. Fuera de su caso la entrada del excitador se DESCONECTA
 * (Chrome procesa un WaveShaper aunque su salida esté a cero), y el nivel queda a 1.
 */
(function () {
  'use strict';

  const GENEROS = new Set(['house', 'deephouse']);
  const BANCO_DE_PIANO_ELECTRICO = /^(rhodes|wurli|epiano)/;
  const PISTA = 'chords';
  const MEZCLA_DE_MORDIDA = 0.9;
  const NIVEL_DB_POR_DEFECTO = -5;
  const FUNDIDO_S = 0.3;
  const porContexto = new WeakMap();   // ctx → [instancia]

  // entrada → nivel → (salida, que el canal conecta a su filtro); entrada → [excitador] → mezcla → nivel.
  function montar(ctx, pista, entrada) {
    if (!ctx || !entrada || String(pista || '').toLowerCase() !== PISTA) return null;
    try {
      const nivel = ctx.createGain();
      nivel.gain.value = 1;
      entrada.connect(nivel);
      const pasoAlto = ctx.createBiquadFilter();
      pasoAlto.type = 'highpass'; pasoAlto.frequency.value = 700; pasoAlto.Q.value = 0.7;
      const saturacion = ctx.createWaveShaper();
      saturacion.curve = window.BajoConMedios.curvaDeSaturacion(1024, 3);   // la misma tanh del bajo con medios
      saturacion.oversample = '2x';
      const limpieza = ctx.createBiquadFilter();
      limpieza.type = 'highpass'; limpieza.frequency.value = 1500; limpieza.Q.value = 0.7;
      const mezcla = ctx.createGain();
      mezcla.gain.value = 0;
      pasoAlto.connect(saturacion);
      saturacion.connect(limpieza);
      limpieza.connect(mezcla);
      mezcla.connect(nivel);
      const instancia = { entrada, pasoAlto, mezcla, nivel, excitadorConectado: false };
      if (!porContexto.has(ctx)) porContexto.set(ctx, []);
      porContexto.get(ctx).push(instancia);
      ajustar(ctx, instancia);   // un canal que nace a mitad de canción arranca ya en su sitio
      return { salida: nivel };
    } catch (error) {
      window.RedDeFallos?.avisar(error, 'rhodes de house: montar');
      return null;
    }
  }

  function bancoDeLosAcordes() {
    const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    return String((receta && receta.bancos && receta.bancos[PISTA]) || '').toLowerCase();
  }

  function activo() {
    if (window.RHODES_DE_HOUSE === false) return false;
    const genero = String(window.state?.autoComposerGenre || '').toLowerCase();
    return GENEROS.has(genero) && BANCO_DE_PIANO_ELECTRICO.test(bancoDeLosAcordes());
  }

  function ajustar(ctx, instancia) {
    const enSuCaso = activo();
    const conMordida = enSuCaso && window.RHODES_MORDIDA !== false;
    // El excitador solo se cuelga de la entrada cuando toca: suelto, su WaveShaper no procesa nada.
    if (conMordida && !instancia.excitadorConectado) {
      instancia.entrada.connect(instancia.pasoAlto); instancia.excitadorConectado = true;
    } else if (!conMordida && instancia.excitadorConectado) {
      instancia.entrada.disconnect(instancia.pasoAlto); instancia.excitadorConectado = false;
    }
    const pedidoDb = Number(window.RHODES_NIVEL_DB);
    const nivelDb = enSuCaso ? (Number.isFinite(pedidoDb) ? Math.max(-12, Math.min(6, pedidoDb)) : NIVEL_DB_POR_DEFECTO) : 0;
    const pedidaMezcla = Number(window.RHODES_MORDIDA_MEZCLA);
    const mezcla = conMordida ? (Number.isFinite(pedidaMezcla) ? Math.max(0, Math.min(2, pedidaMezcla)) : MEZCLA_DE_MORDIDA) : 0;
    instancia.mezcla.gain.setTargetAtTime(mezcla, (window.RejillaDelCompas?.instante(ctx) ?? ctx.currentTime), FUNDIDO_S);
    instancia.nivel.gain.setTargetAtTime(Math.pow(10, nivelDb / 20), (window.RejillaDelCompas?.instante(ctx) ?? ctx.currentTime), FUNDIDO_S);
  }

  function actualizarPorCompas() {
    const ctx = window.audioCtx;
    const instancias = ctx && porContexto.get(ctx);
    if (!instancias) return;
    for (const instancia of instancias) {
      try { ajustar(ctx, instancia); } catch (error) { window.RedDeFallos?.avisar(error, 'rhodes de house: compás'); }
    }
  }

  function estado() {
    const ctx = window.audioCtx;
    const instancias = (ctx && porContexto.get(ctx)) || [];
    return { activo: activo(), banco: bancoDeLosAcordes(), canales: instancias.map((instancia) => ({ mezcla: instancia.mezcla.gain.value, nivel: instancia.nivel.gain.value, excitador: instancia.excitadorConectado })) };
  }

  window.RhodesDeHouse = { montar, actualizarPorCompas, estado };
})();
