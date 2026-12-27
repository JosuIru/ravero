/**
 * CONVOLUTION REVERB LAYER — el ESPACIO REAL de ingravidez
 * ============================================================================
 * Lo que faltaba para "trasladar a otra dimensión": la reverb de ingravidez era
 * 100% algorítmica (Freeverb: 8 comb + 4 allpass) — suena bien, pero el oído la
 * reconoce como matemática, "de plugin". Un IR (impulse response) GRABADO en un
 * espacio físico real engaña al cerebro: reconoce un sitio que existe.
 *
 * Esta capa cuelga un ConvolverNode con el IR real (CC0) de la Karlskirche de
 * Viena (iglesia de piedra, RT60 ~5 s) como SEND PARALELO del musicBus:
 *     musicBus ──► predelay ──► convolver ──► tono(HP/LP) ──► wet ──► masterBus
 * No toca la reverb global ni el Freeverb: añade un espacio real ENCIMA, solo en
 * ingravidez (ambient/newage a media). La sala (IR mono) se ensancha a estéreo con una
 * decorrelación tipo Haas para que el espacio respire en anchura.
 *
 * Gobierno por compás desde run-bar (setConvolutionReverbForBar): el nivel wet
 * sube/baja por género con fade lento. Coste cero fuera de ingravidez (no se
 * construye ni se descarga el IR hasta que un género de reverb lo pide).
 *
 * SHIMMER: además, la cola de la reverb se realimenta a través de un pitch-shifter de
 * +1 octava (algoritmo granular: dos granos con crossfade, sin clics) → cada vuelta del
 * lazo sube otra octava y vuelve a la cola, creando el HALO etéreo ascendente infinito
 * (la firma del ambient cósmico moderno, tipo Valhalla Shimmer). Crece al ascender en el
 * viaje y une todas las capas en un mismo halo. Flag: window.SHIMMER_REVERB = false.
 *
 * Flags: window.CONVOLUTION_REVERB = false  → apaga.
 *        window.CONVOLUTION_REVERB_WET = 0..1 → escala el wet objetivo.
 *        window.SHIMMER_REVERB = false       → apaga solo el halo de octava.
 *        window.SHIMMER_REVERB_AMOUNT = 0..1 → escala el halo (def 1).
 */
(function () {
  'use strict';

  // URL del IR real (CC0). Ver assets/impulses/LICENSE.txt.
  const IMPULSE_URL = 'assets/impulses/karlskirche-vienna.mp3';

  // Nivel wet objetivo por género (el espacio real es un colchón, no protagonista).
  // CELTA (petición "les falta el misticismo de la música atlántica"): el mismo IR de
  // iglesia de piedra da ese aire de capilla/acantilado del folk atlántico. Se escala
  // ABAJO en las danzas (un reel a 5 s de cola se lava) y ARRIBA en los aires lentos
  // (sean-nós/harp-air = bruma, catedral), vía celticSpaceMul en setConvolutionReverbForBar.
  const GENRE_WET = { ingravidez: 1.0, ambient: 0.5, newage: 0.45, celtic: 0.62 };
  // Solo estos géneros llevan el halo de octava (shimmer) — es un gesto cósmico, no atlántico.
  const SHIMMER_GENRES = new Set(['ingravidez', 'ambient', 'newage']);
  // Escala global del wet objetivo (a oído). El IR ya es largo y húmedo. Subido
  // 0.32→0.42: más espacio ENVOLVENTE (la catedral abraza la mezcla), pedido.
  const WET_BASE = 0.42;

  const state = {
    built: false,
    ctx: null,
    irLoading: false,
    irReady: false,
    sendInput: null,   // recibe la señal del musicBus
    predelay: null,
    convolver: null,
    highpass: null,    // limpia el sub: el drone manda en los graves, no el wash
    lowpass: null,     // oscurece la cola: "en la niebla", lejana
    wetGain: null,
    lastWet: -1,
    shimmerIn: null,    // send hacia el pitch-shifter (desde la cola de la reverb)
    shimmerFb: null,    // feedback del lazo (cada vuelta sube otra octava)
    shimmerWet: null,   // halo de octava de vuelta a la salida
    lastShimmer: -1,
  };

  function getCtx() {
    return window.audioCtx || (window.state && window.state.audioContext) || null;
  }

  // ----- Pitch-shifter granular (+N semitonos) sin clics -----
  // Dos "granos" leen una línea de retardo con su delayTime barriendo en diente de sierra
  // (rampa), desfasados medio ciclo, con crossfade en raíz cuadrada de potencia constante:
  // mientras un grano salta (discontinuidad) el otro está en pleno → no se oye el corte.
  // Es el algoritmo clásico de Chris Rogers ("Jungle"). Devuelve { input, output }.
  function buildFadeBuffer(ctx, activeTime, fadeTime) {
    const len1 = Math.floor(activeTime * ctx.sampleRate);
    const len2 = Math.floor((activeTime - 2 * fadeTime) * ctx.sampleRate);
    const length = len1 + len2;
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const p = buf.getChannelData(0);
    const fadeLen = fadeTime * ctx.sampleRate;
    const fi2 = len1 - fadeLen;
    for (let i = 0; i < len1; i += 1) {
      if (i < fadeLen) p[i] = Math.sqrt(i / fadeLen);
      else if (i >= fi2) p[i] = Math.sqrt(1 - (i - fi2) / fadeLen);
      else p[i] = 1;
    }
    for (let i = len1; i < length; i += 1) p[i] = 0;
    return buf;
  }
  function buildDelayTimeBuffer(ctx, bufferTime, fadeTime) {
    const len1 = Math.floor(bufferTime * ctx.sampleRate);
    const len2 = Math.floor((bufferTime - 2 * fadeTime) * ctx.sampleRate);
    const length = len1 + len2;
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const p = buf.getChannelData(0);
    for (let i = 0; i < len1; i += 1) p[i] = (len1 - i) / length; // rampa descendente = subir tono
    for (let i = len1; i < length; i += 1) p[i] = 0;
    return buf;
  }
  function createPitchShifter(ctx, semitones) {
    const DELAY = 0.10, FADE = 0.05, BUFFER = 0.10;
    const ratio = (semitones / 12);
    const input = ctx.createGain();
    const output = ctx.createGain();
    const delay1 = ctx.createDelay(1); const delay2 = ctx.createDelay(1);
    const mix1 = ctx.createGain(); const mix2 = ctx.createGain();
    mix1.gain.value = 0; mix2.gain.value = 0;
    const delayBuf = buildDelayTimeBuffer(ctx, BUFFER, FADE);
    const fadeBuf = buildFadeBuffer(ctx, BUFFER, FADE);
    const mod1 = ctx.createBufferSource(); mod1.buffer = delayBuf; mod1.loop = true;
    const mod2 = ctx.createBufferSource(); mod2.buffer = delayBuf; mod2.loop = true;
    const mod1Gain = ctx.createGain(); const mod2Gain = ctx.createGain();
    mod1Gain.gain.value = ratio * DELAY; mod2Gain.gain.value = ratio * DELAY;
    const fade1 = ctx.createBufferSource(); fade1.buffer = fadeBuf; fade1.loop = true;
    const fade2 = ctx.createBufferSource(); fade2.buffer = fadeBuf; fade2.loop = true;
    mod1.connect(mod1Gain); mod1Gain.connect(delay1.delayTime);
    mod2.connect(mod2Gain); mod2Gain.connect(delay2.delayTime);
    fade1.connect(mix1.gain); fade2.connect(mix2.gain);
    input.connect(delay1); input.connect(delay2);
    delay1.connect(mix1); delay2.connect(mix2);
    mix1.connect(output); mix2.connect(output);
    const t = ctx.currentTime + 0.05;
    mod1.start(t); mod2.start(t + BUFFER / 2);
    fade1.start(t); fade2.start(t + BUFFER / 2);
    return { input, output };
  }

  // UNA CONVOLUCIÓN, NO DOS (12-21, «cuando mezclo con órbita tengo muchos cortes»: la convolución eran 13 de los 69
  // puntos del hilo de audio de órbita). El impulso es mono y se ensanchaba copiándolo a un segundo canal 20 ms más
  // tarde y algo más flojo: con entrada estéreo eso son dos convoluciones de cinco segundos. Ahora la sala recibe la
  // suma mono del bus (como un envío de reverb de estudio), se convoluciona UNA vez y el ensanche —el mismo retardo de
  // 20 ms a 0,92— se hace después, con un retardo que no cuesta nada. Lo que cambia: una fuente muy ladeada ya no
  // reverbera solo en su lado.
  const RETARDO_DEL_ENSANCHE_S = 0.020;   // ~20 ms: ancho y difuso (ingrávido) sin sonar a dos copias pegadas al centro
  const NIVEL_DEL_LADO_RETRASADO = 0.92;
  // La normalización del convolver mira la energía media del impulso: con el canal retrasado más flojo salía 0,35 dB
  // más alta que con el impulso mono. Se devuelve aquí para que la sala quede al nivel de antes.
  const NIVEL_QUE_DABA_EL_IMPULSO_ESTEREO = 1.041;

  function impulsoMono(ctx, decodificado) {
    if (decodificado.numberOfChannels === 1) return decodificado;
    const mono = ctx.createBuffer(1, decodificado.length, decodificado.sampleRate);
    mono.copyToChannel(decodificado.getChannelData(0), 0);
    return mono;
  }

  function loadImpulse() {
    if (state.irLoading || state.irReady || !state.ctx || !state.convolver) return;
    state.irLoading = true;
    fetch(IMPULSE_URL, { cache: 'force-cache' })
      .then((response) => {
        if (!response.ok) throw new Error('IR fetch ' + response.status);
        return response.arrayBuffer();
      })
      .then((arrayBuffer) => state.ctx.decodeAudioData(arrayBuffer))
      .then((decoded) => {
        const impulse = impulsoMono(state.ctx, decoded);
        state.convolver.buffer = impulse;
        state.irReady = true;
        if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) {
          console.log('[ConvolutionReverb] IR cargado (', impulse.duration.toFixed(2), 's )');
        }
      })
      .catch((err) => {
        state.irLoading = false; // permite reintentar en el siguiente compás
        if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) {
          console.debug('[ConvolutionReverb] IR no disponible:', err.message);
        }
      });
  }

  function build(ctx) {
    // ctx-check (clase de bug cross-context, auditoría 07-16): el grafo se reconstruye
    // por trozo en el render offline → nodos cacheados del ctx viejo = capa MUDA/rota
    // desde el trozo 2. Igual que kick-rumble. PENDIENTE OÍR.
    if (state.built && state.ctx === ctx) return true;
    state.built = false;
    // CONTEXTO NUEVO (2026-09-02): el convolver se recrea vacío, pero irReady seguía a
    // true → loadImpulse salía por la puerta y el ConvolverNode nuevo se quedaba SIN
    // buffer para siempre (silencio). Y lastWet/lastShimmer conservaban el valor viejo
    // → con el mismo género el wet nuevo (que nace a 0) nunca volvía a subir. Doble mudez
    // desde el segundo contexto. Se resetea todo lo que era del contexto anterior.
    if (state.ctx && state.ctx !== ctx) {
      state.irReady = false;
      state.irLoading = false;
      state.lastWet = 0;
      state.lastShimmer = 0;
      state.sendConectado = false;
      if (state.podaTimer) { clearTimeout(state.podaTimer); state.podaTimer = null; }
    }
    try {
      const musicBus = window.musicBus;
      // Salida al máster (nunca a musicBus: el send VIENE de musicBus → sería un lazo).
      const destination = window.busDelContexto(ctx, window.masterBus);
      if (!musicBus) return false; // sin bus de música todavía: reintenta luego

      state.sendInput = ctx.createGain();
      state.sendInput.gain.value = 1;

      // Pre-delay: la distancia a las paredes. ~45 ms da profundidad de catedral.
      state.predelay = ctx.createDelay(0.2);
      state.predelay.delayTime.value = 0.045;

      state.convolver = ctx.createConvolver();
      state.convolver.normalize = true;
      state.convolver.channelCount = 1;
      state.convolver.channelCountMode = 'explicit';   // el bus entra sumado a mono: una sola convolución
      const nivelDeLaSala = ctx.createGain();
      nivelDeLaSala.gain.value = NIVEL_QUE_DABA_EL_IMPULSO_ESTEREO;
      const retardoDelEnsanche = ctx.createDelay(0.1);
      retardoDelEnsanche.delayTime.value = RETARDO_DEL_ENSANCHE_S;
      const ladoRetrasado = ctx.createGain();
      ladoRetrasado.gain.value = NIVEL_DEL_LADO_RETRASADO;
      const salaEnEstereo = ctx.createChannelMerger(2);
      state.convolver.connect(nivelDeLaSala);
      nivelDeLaSala.connect(salaEnEstereo, 0, 0);
      nivelDeLaSala.connect(retardoDelEnsanche);
      retardoDelEnsanche.connect(ladoRetrasado);
      ladoRetrasado.connect(salaEnEstereo, 0, 1);

      // Limpia graves (que el drone lleve el suelo, no el wash) y oscurece agudos
      // (cola lejana, "en la niebla").
      state.highpass = ctx.createBiquadFilter();
      state.highpass.type = 'highpass';
      state.highpass.frequency.value = 140;
      state.highpass.Q.value = 0.5;
      state.lowpass = ctx.createBiquadFilter();
      state.lowpass.type = 'lowpass';
      state.lowpass.frequency.value = 6500;
      state.lowpass.Q.value = 0.5;

      state.wetGain = ctx.createGain();
      state.wetGain.gain.value = 0; // entra por fade cuando el género lo pide

      // Cadena: musicBus → sendInput → predelay → convolver (mono) → ensanche → HP → LP → wet → masterBus
      musicBus.connect(state.sendInput);
      state.sendInput.connect(state.predelay);
      state.predelay.connect(state.convolver);
      salaEnEstereo.connect(state.highpass);
      state.highpass.connect(state.lowpass);
      state.lowpass.connect(state.wetGain);
      state.wetGain.connect(destination);
      // Refs para la PODA por desconexión (auditoría 07-15): un convolver de IR ~5s
      // conectado sigue convolucionando A WET 0 PARA SIEMPRE en todos los géneros tras
      // la primera visita a ingravidez. Guardamos los extremos para poder desconectar
      // el subgrafo entero (Chrome no procesa subgrafos sin camino a destination).
      state.entradaBus = musicBus;
      state.salidaBus = destination;
      state.sendConectado = true;

      // SHIMMER: lazo de octava sobre la cola de la reverb.
      //   lowpass(cola) → shimmerIn → [pitch +12] → shimmerLP → shimmerWet → masterBus
      //                                      ▲            └→ shimmerFb ┘ (realimenta: cascada ↑)
      try {
        const shifter = createPitchShifter(ctx, 12);
        state.shimmerIn = ctx.createGain(); state.shimmerIn.gain.value = 0;
        state.shimmerWet = ctx.createGain(); state.shimmerWet.gain.value = 0;
        state.shimmerFb = ctx.createGain(); state.shimmerFb.gain.value = 0.55; // <1 → decae
        const shimmerLP = ctx.createBiquadFilter();
        shimmerLP.type = 'lowpass'; shimmerLP.frequency.value = 4200; shimmerLP.Q.value = 0.4;
        const shimmerHP = ctx.createBiquadFilter();
        shimmerHP.type = 'highpass'; shimmerHP.frequency.value = 300; shimmerHP.Q.value = 0.4;
        state.lowpass.connect(state.shimmerIn);
        state.shimmerIn.connect(shifter.input);
        shifter.output.connect(shimmerHP);
        shimmerHP.connect(shimmerLP);
        shimmerLP.connect(state.shimmerWet);
        state.shimmerWet.connect(destination);
        // feedback: la salida ya pitcheada vuelve a entrar al shifter → +otra octava
        shimmerLP.connect(state.shimmerFb);
        state.shimmerFb.connect(shifter.input);
      } catch (e) { state.shimmerIn = null; /* shimmer opcional: la reverb sigue */ }

      state.built = true;
      state.ctx = ctx;
      loadImpulse();
      return true;
    } catch (err) {
      state.built = false;
      return false;
    }
  }

  // La reverb no suena porque el equipo no da para ella: knob apagado, móvil honesto, motor ligero (de
  // arranque o puesto en marcha por el vigía o el gobernador) u órbita en un equipo modesto.
  function apagadaPorCarga() {
    return window.CONVOLUTION_REVERB === false || window.HONEST_MOBILE_MODE === true || window.AUDIO_ENGINE_LITE === true
      || window.OrbitaVacio?.enEquipoModesto?.() === true;
  }

  // Baja el wet a 0 y, pasada la cola, desconecta el subgrafo entero: un convolver conectado sigue calculando
  // aunque no se oiga. `haVuelto` se consulta al vencer la espera: si la reverb vuelve a hacer falta, no se poda.
  function silenciarYPodar(haVuelto) {
    if (!state.built) return;
    if (state.lastWet > 0) {
      state.wetGain.gain.setTargetAtTime(0, state.ctx.currentTime, 1.2);
      state.lastWet = 0;
    }
    if (state.sendConectado && !state.podaTimer) {
      state.podaTimer = setTimeout(() => {
        state.podaTimer = null;
        if (haVuelto()) return;
        try { state.entradaBus.disconnect(state.sendInput); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
        try { state.wetGain.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
        try { if (state.shimmerWet) state.shimmerWet.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
        state.sendConectado = false;
      }, 6000); // fade (τ1.2 ≈ 5s de cola audible) + margen
    }
  }

  // Llamada por compás desde run-bar. Activa/desactiva el wet por género.
  function setConvolutionReverbForBar() {
    // MODO MÓVIL HONESTO (F2): fuera la convolución (send paralelo con fetch de IR). Al
    // ir por el mismo gate que CONVOLUTION_REVERB===false, si nunca se construyó no hay
    // fetch del IR ni nodos; si ya estaba, baja el wet a 0. Sin riesgo de grafo (paralelo).
    // +AUDIO_ENGINE_LITE: el modo lite del governor también debe apagar la convolución (antes solo
    // el honesto → en un móvil lite el convolver seguía procesando con wet>0 en géneros GENRE_WET).
    // +ÓRBITA EN EQUIPO MODESTO (2026-12-04): ver enEquipoModesto en orbita-paisajes.js.
    if (apagadaPorCarga()) {
      // 12-04: aquí solo se bajaba el wet a 0 y el convolver seguía calculando. Medido con el vigía en su
      // último peldaño (motor ligero en marcha): órbita se quedaba en 75 % del hilo de audio en vez de 61 %.
      silenciarYPodar(() => !apagadaPorCarga());
      return;
    }
    const genre = String(window.state && window.state.autoComposerGenre || '').toLowerCase();
    const wetForGenre = GENRE_WET[genre] || 0;
    // No construir hasta que un género de reverb lo pida (coste cero fuera).
    if (wetForGenre <= 0 && !state.built) return;
    // PODA POR DESCONEXIÓN (auditoría 07-15 "algo se chupa la CPU"): con wet 0 el
    // convolver (IR ~5s) seguía convolucionando el musicBus PARA SIEMPRE — coste fijo
    // en TODOS los géneros tras pisar ingravidez una vez. Género sin reverb → tras la
    // cola del fade se desconecta el subgrafo entero (entrada y salidas); al volver a
    // un género con reverb se reconecta ANTES de subir el wet.
    if (wetForGenre <= 0 && state.built) {
      silenciarYPodar(() => {
        const generoAhora = String(window.state && window.state.autoComposerGenre || '').toLowerCase();
        return (GENRE_WET[generoAhora] || 0) > 0 && !apagadaPorCarga();
      });
      return;
    }
    // Órbita no la monta en sus primeros compases (enArranque, orbita-paisajes.js): el arranque se ahogaba.
    if (!state.built && window.OrbitaVacio?.enArranque?.() === true) return;
    if (state.built && !state.sendConectado) {
      try { state.entradaBus.connect(state.sendInput); } catch (e) { window.RedDeFallos?.avisar(e, 'connect'); }
      try { state.wetGain.connect(state.salidaBus); } catch (e) { window.RedDeFallos?.avisar(e, 'connect'); }
      try { if (state.shimmerWet) state.shimmerWet.connect(state.salidaBus); } catch (e) { window.RedDeFallos?.avisar(e, 'connect'); }
      state.sendConectado = true;
    }
    if (state.podaTimer) { clearTimeout(state.podaTimer); state.podaTimer = null; }
    const ctx = getCtx();
    if (!ctx) return;
    if (!build(ctx)) return;
    if (!state.irReady) {
      loadImpulse(); // reintenta si la primera carga falló
      return;        // sin IR todavía: el wet sigue a 0
    }

    const escalaUsuario = Number(window.CONVOLUTION_REVERB_WET);
    const escala = Number.isFinite(escalaUsuario) ? Math.max(0, Math.min(1, escalaUsuario)) : 1;
    // VIAJE: cueva de piedra CERCANA (fase 0) → catedral → espacio INFINITO (fase 1).
    // Al ascender: más wet, más pre-delay (paredes lejanas) y cola más abierta/aireada.
    const viaje = window.ingravidezJourney;
    const enViaje = viaje && viaje.active && genre === 'ingravidez';
    const phase = enViaje ? viaje.phase01 : 0;
    if (enViaje) {
      state.predelay.delayTime.setTargetAtTime(0.03 + 0.09 * phase, ctx.currentTime, 2);
      state.lowpass.frequency.setTargetAtTime(5200 + 3600 * phase, ctx.currentTime, 2);
    }
    // MODO SUEÑO: cola de reverb PLENA y estable (más espacio envolvente para dormir),
    // sin el barrido del viaje. WET_BASE 0.42 × 1.5 ≈ 0.63 de wet. Ver ingravidez-sleep-mode.js.
    const _sleepReverb = (typeof window.isIngravidezSleepMode === 'function' && window.isIngravidezSleepMode());
    // MODO ÓRBITA: espacio grande y estable, pero con una cola mas corta que
    // ingravidez para que el groove no quede lavado.
    // Knob: window.ORBITA_REVERB_WET (0..1.5).
    const _orbitaReverb = (typeof window.isIngravidezOrbitaMode === 'function' && window.isIngravidezOrbitaMode());
    const orbitaWetKnob = Number(window.ORBITA_REVERB_WET);
    // SUEÑO: OSCURECER la cola (lowpass bajo) — aun sin shimmer, una reverb brillante sobre una nota
    // aguda es punzante; para dormir la cola debe ser cálida/mate. Fuera de sueño/viaje se restaura
    // el lowpass abierto (6500, el valor de init). Knob: SUENO_REVERB_LOWPASS_HZ (default 2600).
    if (_sleepReverb) {
      state.lowpass.frequency.setTargetAtTime(Number(window.SUENO_REVERB_LOWPASS_HZ) || 2600, ctx.currentTime, 2);
    } else if (!enViaje) {
      state.lowpass.frequency.setTargetAtTime(6500, ctx.currentTime, 2);
    }
    // CELTA: el espacio DEPENDE de la receta — el aire lento (calma) pide catedral/bruma
    // (×1.4); la danza (reel/jig) solo un toque de piedra que no lave el pulso (×0.7).
    let celticSpaceMul = 1;
    if (genre === 'celtic') {
      const recetaRev = (typeof window.getActiveSongRecipe === 'function') ? window.getActiveSongRecipe() : null;
      const esAireCelta = recetaRev && (recetaRev.calma === true || (Number(recetaRev.energy) || 1) < 0.9);
      celticSpaceMul = esAireCelta ? 1.4 : 0.7;
    }
    const espacioWet = _sleepReverb ? 1.5
      // 1.25→1.05 ("suena sucio"): el send es ADITIVO — a 1.25 el wash sumaba ~1dB
      // de pico contra la red de seguridad del máster. 1.05 mantiene el espacio
      // grande por encima de la base (1.0) sin calentar el techo.
      : (_orbitaReverb ? (Number.isFinite(orbitaWetKnob) ? Math.max(0, Math.min(1.5, orbitaWetKnob)) : (window.OrbitaVacio?.paisajeDeLaCara?.()?.sala ?? 0.80) * (enViaje ? 0.7 + 0.6 * phase : 1))
        : (enViaje ? (0.7 + 0.7 * phase) : celticSpaceMul));
    const wetObjetivo = WET_BASE * wetForGenre * escala * espacioWet;
    if (Math.abs(wetObjetivo - state.lastWet) > 0.001) {
      state.wetGain.gain.setTargetAtTime(wetObjetivo, ctx.currentTime, 1.5);
      state.lastWet = wetObjetivo;
    }

    // SHIMMER: el halo de octava CRECE al ascender (apenas en la Tierra, pleno en el cosmos).
    if (state.shimmerIn) {
      // El halo de octava es un gesto cósmico: NUNCA en celta (sonaría a ambient espacial,
      // no a folk atlántico). Solo ingravidez/ambient/newage lo llevan.
      const apagado = window.SHIMMER_REVERB === false || !SHIMMER_GENRES.has(genre);
      const escalaShimmer = Number(window.SHIMMER_REVERB_AMOUNT);
      const sAmt = Number.isFinite(escalaShimmer) ? Math.max(0, Math.min(1, escalaShimmer)) : 1;
      // Órbita vive con el halo de octava casi PLENO (el "coro de estrellas"
      // permanente); ingravidez base a medias y el viaje lo hace crecer con la fase.
      // SUEÑO (2026-07-13): el halo de octava ARRIBA sobre una nota aguda salía "muy agudo y
      // molesto" — lo contrario de lo que pide dormir. Se apaga casi del todo (0.06 ≈ inaudible):
      // sueño quiere cola cálida y envolvente, no octavas ascendentes punzantes.
      const faseShimmer = _sleepReverb ? 0.06
        : (_orbitaReverb ? 0.7 : (enViaje ? (0.25 + 0.75 * phase) : 0.5));
      const sendObjetivo = apagado ? 0 : (0.5 * wetForGenre * escala * sAmt);
      const wetShimmerObj = apagado ? 0 : (0.6 * wetForGenre * escala * sAmt * faseShimmer);
      if (Math.abs(wetShimmerObj - state.lastShimmer) > 0.001) {
        state.shimmerIn.gain.setTargetAtTime(sendObjetivo, ctx.currentTime, 2);
        state.shimmerWet.gain.setTargetAtTime(wetShimmerObj, ctx.currentTime, 2.5);
        state.lastShimmer = wetShimmerObj;
      }
    }
  }

  window.setConvolutionReverbForBar = setConvolutionReverbForBar;
  // El retorno de esta sala, para que la ruleta Reverb del mando la seque hacia abajo (sumando sobre
  // él, sin escribirlo). Colgado de la función y no como global nuevo; null hasta construirse.
  setConvolutionReverbForBar.retornoDelGenero = () => (state.built && state.wetGain ? state.wetGain.gain : null);
  window.__convReverbDiag = () => ({
    built: state.built,
    irReady: state.irReady,
    wet: state.wetGain ? +state.wetGain.gain.value.toFixed(3) : null,
    lastWet: state.lastWet,
    shimmer: state.shimmerWet ? +state.shimmerWet.gain.value.toFixed(3) : null,
  });
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[ConvolutionReverb] cargado');
})();
