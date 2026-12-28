/**
 * GenreTransition — Orquestador unico de transiciones de genero.
 *
 * Arquitectura:
 *   (5 rutas) → applyAutoComposerGenreImmediate → [original]
 *                                               ↑
 *                                       wrapper GenreTransition
 *
 * El wrapper intercepta todas las llamadas a applyAutoComposerGenreImmediate
 * (UI setup, UI simple, +Genero button, run-bar phrase boundary, autodj-
 * subsystem setter, simple-recipe, etc.) y aplica:
 *
 *   1. Dedupe — mismo genero en ventana de cooldown (500ms) → rechazado
 *   2. Lock + queue — si hay transicion en curso, se encola el siguiente
 *      (reemplaza el pendiente anterior, solo importa el destino final)
 *   3. Dip + filter sweep — via Transitions.initiateGenreTransition si
 *      esta sonando y hay cambio real; el dip enmascara clicks y alinea
 *      el swap de estado al momento mas silencioso
 *   4. Apply — delega al original applyAutoComposerGenreImmediate
 *   5. Complete — libera lock; si hay pending, dispara con breather de 100ms
 *
 * API publica:
 *   GenreTransition.request(genre, options) — recomendado para codigo nuevo
 *   GenreTransition.isInProgress()
 *   GenreTransition.getStats()
 *   GenreTransition.reset() — emergencia / tests
 *
 * (El bypass GENRE_TRANSITION_ORCHESTRATED se inlineó el 2026-10-19: maduro, nadie lo apagaba.)
 */
(function() {
  'use strict';

  const COOLDOWN_MS = 500;
  const PENDING_BREATHER_MS = 100;
  const DEFAULT_TRANSITION_MS = 3000;

  const stats = {
    requests: 0,
    applied: 0,
    queued: 0,
    deduped: 0,
    rejected: 0,
    completed: 0,
  };

  let lastGenreApplied = null;
  let lastAppliedAt = 0;
  // El género que dejó aplicado la última petición. getCurrentGenre() no sirve para saber de dónde se viene: todas
  // las rutas (setter, frontera de run-bar, rotación) escriben state.autoComposerGenre ANTES de llegar aquí.
  let generoYaAplicado = null;
  let pending = null;
  let inProgress = false;
  let originalApply = null;
  let installed = false;

  function getCurrentGenre() {
    const state = window.state || {};
    return String(state.autoComposerGenre || '').toLowerCase();
  }

  function isPlaying() {
    const state = window.state || {};
    return Boolean(state.playing);
  }

  function resolveCompletionMs(fromGenre, toGenre, userInitiated) {
    if (!isPlaying()) return 500;
    const style = window.Transitions && typeof window.Transitions.getGenreTransitionStyle === 'function'
      ? window.Transitions.getGenreTransitionStyle(fromGenre, toGenre)
      : null;
    const styleMs = Number(style && style.duration) || DEFAULT_TRANSITION_MS;
    // CAP del lock: el sweep musical puede durar 10s, pero mantener el LOCK (y con él
    // el gate de instrumentos de trigger-one-shot y la cola de cambios) tanto tiempo
    // hace que los cambios de género "se atasquen". El sweep sigue su curso de fondo;
    // el orquestador se libera antes (3.5s manual / 6s rotación automática).
    return Math.min(styleMs, userInitiated ? 3500 : 6000);
  }

  function triggerDip(fromGenre, toGenre, userInitiated) {
    if (!isPlaying() || !fromGenre || fromGenre === toGenre) return;
    if (!window.Transitions || typeof window.Transitions.initiateGenreTransition !== 'function') return;
    try {
      window.Transitions.initiateGenreTransition(fromGenre, toGenre, { userInitiated });
    } catch (err) {
      console.warn('[GenreTransition] Error en dip:', err && err.message);
    }
  }

  // ============================================
  // DJ CROSSFADE — transición "de DJ profesional": en vez de aplicar el género
  // nuevo DE GOLPE, anima la MEZCLA real de ambos géneros (motor genre-mixer ya
  // existente) durante unos segundos:
  //   · tono/EQ/swing/sidechain interpolados (applyBlendedGenreSettings)
  //   · patrones de batería mezclados probabilísticamente (cada paso entra más
  //     del beat nuevo)
  //   · la GENERACIÓN melódica usa getBlendedGenre() → cada vez más frases del
  //     género destino (el escritor unificado ya lo respeta)
  // Al llegar a ~100%, hace el swap real (instrumentos/preset/bpm) — que ya casi
  // no se nota porque el contenido lleva compases sonando al destino.
  // Desactivable: window.AUTODJ_DJ_BLEND = false.
  // ============================================
  let djCrossfadeTimer = null;
  let bpmRampTimer = null;
  let destinoDeLaRampa = null;   // el tempo al que va la rampa en curso (lo lee el relevo de la mezcla)

  // VELOCIDAD GRADUAL: lleva el BPM de fromBpm a toBpm poco a poco (en vez del salto del swap) →
  // el cambio de tempo se siente como un DJ subiendo/bajando el pitch, no como un corte. Actualiza
  // state.bpm (lo que lee el scheduler) y el input de tempo (UI), igual que apply-genre-immediate.
  // Cancelable.
  function rampBpm(fromBpm, toBpm, durationMs) {
    const state = window.state || {};
    if (!(fromBpm > 0) || !(toBpm > 0) || Math.abs(fromBpm - toBpm) < 1) return;
    if (bpmRampTimer) { clearInterval(bpmRampTimer); bpmRampTimer = null; }
    const setBpm = (value) => {
      // Techo del motor (200, o el tempoPropio de la cara hasta 260): con 220 a mano la rampa hacia una
      // kopanica en 11/8 o un bebop se quedaba corta y el ancla se plantaba ahí.
      const techo = (typeof window.rangoTempoDelGenero === 'function' && typeof window.rangoTempoDelGenero.techo === 'function')
        ? Math.max(220, Number(window.rangoTempoDelGenero.techo()) || 220) : 220;
      const bpm = Math.max(40, Math.min(techo, Math.round(value)));
      state.bpm = bpm;
      const tempoInput = document.getElementById('tempo');
      if (tempoInput) tempoInput.value = String(bpm);
    };
    const steps = Math.max(4, Math.min(24, Math.round(durationMs / 120)));
    const stepMs = Math.max(60, Math.round(durationMs / steps));
    let i = 0;
    setBpm(fromBpm); // deshacer el salto del swap → arrancar desde el tempo viejo y subir/bajar suave
    destinoDeLaRampa = toBpm;
    bpmRampTimer = setInterval(() => {
      i += 1;
      const t = i / steps;
      const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; // ease-in-out
      setBpm(fromBpm + (toBpm - fromBpm) * eased);
      if (i >= steps) { clearInterval(bpmRampTimer); bpmRampTimer = null; destinoDeLaRampa = null; setBpm(toBpm); }
    }, stepMs);
  }
  // El relevo de la mezcla (relevo-de-mezcla.js, 2026-10-08) lleva su propio viaje de tempo de 8
  // compases: esta rampa de 2,5 s se le cruzaba (medido: 142 → 129 → 140 en el compás del relevo), y
  // el viaje necesita su DESTINO, no el tempo a mitad de rampa (rock + jazz: tomaba 117 de camino a 145).
  function cancelarRampaDeTempo() {
    if (!bpmRampTimer) return false;
    clearInterval(bpmRampTimer);
    bpmRampTimer = null;
    destinoDeLaRampa = null;
    return true;
  }
  function destinoDeLaRampaDeTempo() {
    return bpmRampTimer ? destinoDeLaRampa : null;
  }


  /**
   * TODOS los bancos reales que el género va a necesitar, no solo los de su lista.
   *
   * El agujero al entrar una canción nueva (oído del usuario, 2026-08-04: *"se para… sobre
   * todo al cambiar de género"*) sale de aquí. La precarga miraba únicamente
   * AUTO_COMPOSER_GENRE_BANKS, pero quien decide qué instrumento toca cada pista es
   * GENRE_TRACK_INSTRUMENTS, y las dos tablas NO coinciden: medido, **61 bancos reales en
   * 36 géneros** se usan sin estar en la lista de precarga. En reggae el que faltaba era
   * `bass-electric-muted` — el bajo — mientras la lista precargaba `bass-electric`, que es
   * otro banco distinto.
   *
   * Consecuencia medida en el navegador, salto techno → reggae: **717 samples descargándose
   * DESPUÉS del cambio**, y el nivel del máster hundiéndose justo con ellos —de −18 dB a
   * −39,1 dB en t=+3 s—, porque las notas se disparan sin muestra que tocar. El swap ya
   * esperaba a la precarga; el problema era que la precarga no sabía qué pedir.
   *
   * Se unen las dos fuentes en vez de parchear 36 listas a mano: cualquier instrumento nuevo
   * que se asigne a una pista queda cubierto solo. Se filtra por INSTRUMENT_REAL_SAMPLER_BANKS
   * porque los presets de síntesis no se descargan y pedirlos sería ruido.
   */
  function bancosQueNecesitaElGenero(genero) {
    const clave = String(genero || '').toLowerCase();
    // ASIA 🏯 (11-09): el virtual vive como world, pero no toca nada de la paleta de world. Medido: con la lista de world
    // (19 bancos de conga a acordeón) la percusión de las caras llegaba la última y un render de 10 s no la oía nunca.
    // Primero los gongs, después los bancos de sus caras.
    if (clave === 'asia' || (clave === 'world' && window.state?.autoComposerAsiaMode === true)) {
      const deAsia = new Set(['percusion-asia']);
      for (const cara of (window.RecetasYPaletas?.RECIPE_FAMILIES?.asiaFamily || [])) {
        for (const banco of [cara.lead, ...(cara.leadsAfines || []), ...Object.values(cara.bancos || {})]) if (typeof banco === 'string' && banco) deAsia.add(banco);
      }
      const reales = window.INSTRUMENT_REAL_SAMPLER_BANKS || {};
      return [...deAsia].filter((banco) => Object.prototype.hasOwnProperty.call(reales, banco));
    }
    const bancos = new Set((window.AUTO_COMPOSER_GENRE_BANKS && window.AUTO_COMPOSER_GENRE_BANKS[clave]) || []);
    try {
      const porPista = (window.GENRE_TRACK_INSTRUMENTS || {})[clave] || {};
      const sonReales = window.INSTRUMENT_REAL_SAMPLER_BANKS || null;
      for (const instrumento of Object.values(porPista)) {
        if (typeof instrumento !== 'string' || !instrumento) continue;
        // Sin la tabla de bancos reales no se adivina: mejor no añadir nada que pedir
        // descargas de presets de síntesis que no existen como archivo.
        if (sonReales && !Object.prototype.hasOwnProperty.call(sonReales, instrumento)) continue;
        bancos.add(instrumento);
      }
    } catch (_e) { window.RedDeFallos?.anotar(_e, 'genre-transition.js · bancosQueNecesitaElGenero'); /* la lista base ya vale */ }
    // PRECARGA ANCHA (2026-08-12, oído +342: saz→violin→clarinet en 6 s de frontera).
    // Las tablas de arriba son el punto de ENTRADA del género, pero el reroll por
    // canción sortea lead y acompañamiento de sus PALETAS — y esos bancos no estaban
    // aquí, así que cada frontera interna del género podía pillar un banco frío y
    // encadenar timbre viejo → sinte → banco nuevo. La unión de las paletas es
    // acotada (2-6 bancos por género), la carga es cache-only, secuencial e
    // idempotente, y "última gana" la corta si el género cambia: tras el primer
    // tramo, todas las canciones del género van con la baraja caliente.
    try {
        const sonReales = window.INSTRUMENT_REAL_SAMPLER_BANKS || {};
        const esBancoReal = (x) => typeof x === 'string' && Object.prototype.hasOwnProperty.call(sonReales, x);
        for (const carta of (window.GENRE_LEAD_PALETTE?.[clave] || [])) {
          if (esBancoReal(carta)) bancos.add(carta);
        }
        const acomp = window.GENRE_ACCOMP_PALETTE?.[clave] || {};
        for (const cartas of Object.values(acomp)) {
          for (const carta of (Array.isArray(cartas) ? cartas : [])) {
            if (esBancoReal(carta)) bancos.add(carta);
          }
        }
        // LOS BANCOS QUE FIJA CADA CARA (2026-10-14). `receta.bancos` (p.ej. el stab Juno de las caras de disco
        // de house) manda sobre el mapa y las paletas, pero no estaba en esta unión: la primera canción de esa
        // cara sonaba con el sinte de reserva hasta que el banco bajaba.
        const recetas = window.RecetasYPaletas;
        const familia = recetas && recetas.RECIPE_FAMILIES && recetas.RECIPE_FAMILIES[recetas.GENRE_RECIPE_FAMILY?.[clave]];
        for (const cara of (Array.isArray(familia) ? familia : [])) {
          for (const banco of Object.values((cara && cara.bancos) || {})) {
            if (esBancoReal(banco)) bancos.add(banco);
          }
          // Y su bajo (2026-10-30): `bassBank` tampoco entraba, y la primera canción de la cara sonaba con el sub de reserva.
          if (esBancoReal(cara && cara.bassBank)) bancos.add(cara.bassBank);
          // Y los bajos que algunas canciones estrenan (12-27, bajista-de-la-cancion.js).
          for (const banco of (window.BajistaDeLaCancion?.bancosQuePuedeUsar?.(clave, cara && cara.name) || [])) bancos.add(banco);
          // Y los que la cara se permite de una canción a otra (2026-12-26, `hermanos`: la flauta de jungle atmosférico).
          for (const banco of Object.values((cara && cara.hermanos) || {}).flat()) if (esBancoReal(banco)) bancos.add(banco);
        }
        // Y la orquesta de época de sus caras de orquesta (2026-10-30, timbres-hermanos): son muestras que la canción
        // puede estrenar en cualquier pista de acompañamiento; fría, sonaría el sinte de reserva.
        for (const banco of (window.TimbresHermanos?.bancosDeEpoca?.(clave) || [])) {
          if (esBancoReal(banco)) bancos.add(banco);
        }
      } catch (_e) { window.RedDeFallos?.anotar(_e, 'genre-transition.js · bancosQueNecesitaElGenero'); /* la lista base ya vale */ }
    return [...bancos];
  }
  window.bancosQueNecesitaElGenero = bancosQueNecesitaElGenero;

  /**
   * EMPEZAR A DESCARGAR EN CUANTO SE SABE EL DESTINO, no cuando ya está sonando.
   *
   * Medido en el navegador (techno → reggae): **717 samples descargándose DESPUÉS del
   * cambio**, con el máster hundiéndose justo con ellos (−18 → −39,1 dB en t=+3 s). Adelantar
   * la petición al arranque del crossfade no basta: 717 archivos no caben en los 3-6 s que
   * dura, así que el género entrante sigue naciendo mudo mientras llegan.
   *
   * Pero el AutoDJ SABE su siguiente género mucho antes: lo fija en
   * `state.autoComposerPendingGenre` y luego espera a la frontera de frase para aplicarlo.
   * Ese hueco son COMPASES, no milisegundos — y hasta ahora no se usaba para nada.
   * Aquí se usa: fire-and-forget, idempotente (preloadInstrumentBanks no repite descargas),
   * y si el pendiente se cancela lo único que queda es caché caliente de más.
   *
   */
  function precargarBancosDelGeneroPendiente(genero) {
    if (typeof window.preloadInstrumentBanks !== 'function') return;
    const clave = String(genero || '').toLowerCase();
    if (!clave) return;
    // No repetir por el mismo destino: esto se llama desde el tick por compás. Salvo que algo suyo falte y ya no esté
    // bajando (se pidió hace rato, el cambio se canceló y la caché lo soltó).
    if (window.__ultimoPendientePrecargado === clave && generoListoParaEntrar(clave) !== 'nadie-lo-baja') return;
    window.__ultimoPendientePrecargado = clave;
    prepararKitDelQueViene(clave);
    try {
      // `porSiAcaso` (12-23): con la paleta entera, clásica metía 15-17 bancos y la caché pasaba de 202 a 860 MB con un
      // tope de 220. Lo que toca al entrar va delante y entra siempre; el resto, si cabe.
      const bancos = [...new Set([...bancosDeLaEntrada(clave), ...bancosQueNecesitaElGenero(clave)])];
      if (bancos.length) window.preloadInstrumentBanks(bancos, { porSiAcaso: true, genero: clave });
    } catch (_e) { window.RedDeFallos?.anotar(_e, 'genre-transition.js · precargarBancosDelGeneroPendiente'); /* la precarga nunca debe romper la rotación */ }
  }
  window.precargarBancosDelGeneroPendiente = precargarBancosDelGeneroPendiente;

  // ── NADIE ENTRA SIN SUS INSTRUMENTOS (2026-12-23) ─────────────────────────────────────────────────────────────
  // El usuario: «cuando se escucha por primera vez, a veces al cambiar de género suena mal porque no están cargados los
  // instrumentos». El cambio aterrizaba en la frase tocara lo que tocara: si la frase caía a los dos segundos de pulsar,
  // el género nuevo entraba con sintes de reserva. La espera de startDjCrossfade no lo cubre: el botón y la rotación
  // escriben el género antes de llegar a request() y no pasan por ella. Un DJ no suelta el disco que aún no ha cargado:
  // deja sonar el que está. Aquí igual, con tope, y solo la primera vez (con los bancos en caché no se espera nada).

  /** El género encolado, o el que la rotación ya ha elegido para la canción siguiente; '' si no viene ninguno. */
  function generoQueViene() {
    const estado = window.state || {};
    const actual = getCurrentGenre();
    const preelegido = estado.__rotacionPreelegida;
    const viene = String(estado.autoComposerPendingGenre
      || (preelegido && String(preelegido.desde).toLowerCase() === actual && preelegido.genero) || '').toLowerCase();
    return viene !== actual ? viene : '';
  }

  /** Los bancos reales con los que NACE un género: los de sus pistas, no su paleta entera. */
  function bancosDeLaEntrada(genero) {
    const clave = String(genero || '').toLowerCase();
    // Asia vive como world pero no toca nada de su mapa: sus gongs y el solista de su primera cara.
    if (clave === 'asia' || (clave === 'world' && window.state?.autoComposerAsiaMode === true)) return bancosQueNecesitaElGenero(clave).slice(0, 2);
    const porPista = (window.GENRE_TRACK_INSTRUMENTS || {})[clave] || {};
    const reales = window.INSTRUMENT_REAL_SAMPLER_BANKS || {};
    const pistas = typeof window.getAutoDjComposerTrackBlueprints === 'function'
      ? window.getAutoDjComposerTrackBlueprints(clave).map((pista) => pista.id) : ['lead', 'chords', 'pad'];
    const bancos = ['bass', ...pistas].map((pista) => porPista[pista])
      .filter((banco) => typeof banco === 'string' && Object.prototype.hasOwnProperty.call(reales, banco))
      // Con el nombre de la caché: el mapa dice `accordion` y el banco se guarda como `accordion-real`.
      .map((banco) => (typeof normalizeRealSamplerBankKey === 'function' ? normalizeRealSamplerBankKey(banco) : banco));
    return [...new Set(bancos)];
  }

  const kitsPreparados = new Set();   // géneros cuyo kit de batería ya terminó (bien o mal: no se espera a un fallo)
  function prepararKitDelQueViene(genero) {
    if (kitsPreparados.has(genero) || typeof window.prepararKitDelGenero !== 'function') return;
    Promise.resolve(window.prepararKitDelGenero(genero, { conTodasSusCaras: true }))
      .catch((error) => window.RedDeFallos?.avisar(error, 'kit del género que viene'))
      .then(() => kitsPreparados.add(genero));
  }

  /** 'listo', 'bajando' o 'nadie-lo-baja' (falta algo, pero esperar no lo va a traer). */
  function generoListoParaEntrar(genero) {
    if (typeof window.isBankCached !== 'function') return 'listo';
    // Sin bancos reales (móvil en electrónicos), o electrónicos en general: nacen con sinte de diseño (medido en house:
    // cero notas pidieron banco en 40 s; ver bancosDeLasPistasQueFaltan en simple-mode.js).
    const conBancos = !window.honestModeBlocksRealSamples?.() && !window.isElectronicGenre?.(genero);
    const faltanBancos = conBancos && bancosDeLaEntrada(genero).some((banco) => !window.isBankCached(banco));
    const faltaElKit = typeof window.prepararKitDelGenero === 'function' && window.__ultimoPendientePrecargado === genero && !kitsPreparados.has(genero);
    if (!faltanBancos && !faltaElKit) return 'listo';
    return faltaElKit || window.precargasDeBancosActivas?.() > 0 ? 'bajando' : 'nadie-lo-baja';
  }

  const ESPERA_AL_QUE_ENTRA_S = 12;   // por encima de la espera normal del botón (relevo-de-mezcla.js), solo si sigue bajando
  let esperaAlQueEntra = { genero: '', veces: 0 };
  /**
   * ¿Se suelta ya el género encolado? Se pregunta SOLO cuando el cambio aterrizaría (run-bar): cada «no» lo aplaza a la
   * siguiente ocasión. A mano, tantos ciclos como quepan en ESPERA_AL_QUE_ENTRA_S; en rotación, una frase como mucho.
   * En la frontera de canción no se pregunta: la saliente ya ha terminado y no hay nada que dejar sonando.
   */
  function puedeEntrar(genero, esManual) {
    const clave = String(genero || '').toLowerCase();
    if (esperaAlQueEntra.genero !== clave) esperaAlQueEntra = { genero: clave, veces: 0 };
    const estado = window.state || {};
    const segundosPorCiclo = (Math.max(1, Number(estado.autoComposerBars) || 4) * 240) / Math.max(40, Number(estado.bpm) || 120);
    const topeDeEsperas = esManual ? Math.max(1, Math.floor(ESPERA_AL_QUE_ENTRA_S / segundosPorCiclo)) : 1;
    if (generoListoParaEntrar(clave) !== 'bajando' || esperaAlQueEntra.veces >= topeDeEsperas) {
      esperaAlQueEntra = { genero: '', veces: 0 };
      return true;
    }
    esperaAlQueEntra.veces += 1;
    return false;
  }

  function startDjCrossfade(toGenre, blendMs, onSwap) {
    const state = window.state || {};
    // Precargar YA los bancos del destino y GUARDAR la promesa: el swap esperará a que terminen.
    let preloadPromise = Promise.resolve();
    try {
      const banks = bancosQueNecesitaElGenero(toGenre);
      if (banks.length && typeof window.preloadInstrumentBanks === 'function') {
        preloadPromise = window.preloadInstrumentBanks(banks, { porSiAcaso: true, genero: toGenre }) || Promise.resolve();
      }
    } catch (_e) { preloadPromise = Promise.resolve(); }

    const steps = 6;
    const stepMs = Math.max(400, Math.round(blendMs / steps));
    let stepIndex = 0;
    state.autoComposerSecondaryGenre = toGenre;
    state.autoComposerGenreBlend = 0;
    // MARCA DE CROSSFADE EN VUELO: durante la transición (rampa + gate de precarga, hasta 5s en
    // móvil lento) secondaryGenre+blend están puestos; getGenreFusion los leía como una FUSIÓN
    // intencionada cross-mundo → sonaban los DOS géneros a la vez (cello acústico + darkpad/fm-piano
    // electrónico) y el préstamo de timbre reasignaba pad/chords/arp. Con esta marca, getGenreFusion
    // se inhibe mientras dura el crossfade: la transición cruza por VOLUMEN, sin tratarse como fusión.
    window.__genreCrossfadeActive = true;

    djCrossfadeTimer = setInterval(() => {
      stepIndex += 1;
      state.autoComposerGenreBlend = Math.min(1, stepIndex / steps);
      try {
        if (typeof window.applyBlendedGenreSettings === 'function') window.applyBlendedGenreSettings();
      } catch (_e) { window.RedDeFallos?.anotar(_e, 'genre-transition.js · startDjCrossfade'); /* tolerar */ }
      if (stepIndex >= steps) {
        clearInterval(djCrossfadeTimer);
        djCrossfadeTimer = null;
        // GATE DE CARGA: NO hacer el swap (que asigna los bancos del destino) hasta que estén
        // CARGADOS. Antes el swap iba al acabar los pasos sin esperar a la precarga → si los WAVs
        // tardaban más que la mezcla, se asignaban bancos a medio cargar = "intenta usar samples que
        // todavía no están". Ahora la mezcla se mantiene sonando (blend a tope = casi todo el
        // destino) hasta que la precarga resuelve, con un TIMEOUT de seguridad para no colgar nunca
        // la transición (la síntesis cubre si algo falla).
        const finishSwap = () => {
          state.autoComposerSecondaryGenre = 'none';
          state.autoComposerGenreBlend = 0;
          window.__genreCrossfadeActive = false;
          onSwap();
        };
        let swapped = false;
        const onceSwap = () => { if (swapped) return; swapped = true; finishSwap(); };
        preloadPromise.then(onceSwap, onceSwap);
        const waitCap = Number.isFinite(Number(window.AUTODJ_TRANSITION_WAIT_CAP_MS))
          ? Number(window.AUTODJ_TRANSITION_WAIT_CAP_MS) : 5000;
        setTimeout(onceSwap, waitCap); // nunca colgar: a los 5s se hace el swap igual
      }
    }, stepMs);
  }

  function cancelDjCrossfade() {
    if (djCrossfadeTimer) {
      clearInterval(djCrossfadeTimer);
      djCrossfadeTimer = null;
    }
    window.__genreCrossfadeActive = false;
    const state = window.state || {};
    state.autoComposerSecondaryGenre = 'none';
    state.autoComposerGenreBlend = 0;
  }

  function request(genre, options = {}) {
    stats.requests += 1;
    const normalized = String(genre || '').toLowerCase().trim();
    if (!normalized) {
      stats.rejected += 1;
      return { applied: false, reason: 'empty-genre' };
    }

    const force = Boolean(options.force);
    const userInitiated = Boolean(options.userInitiated);
    const source = String(options.source || 'unknown');

    const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    if (!force && lastGenreApplied === normalized && (now - lastAppliedAt) < COOLDOWN_MS) {
      stats.deduped += 1;
      return { applied: false, reason: 'cooldown', source };
    }

    const fromGenre = getCurrentGenre();
    const generoDeVerdadAnterior = generoYaAplicado;

    if (inProgress && !force) {
      pending = { genre: normalized, options: { ...options, source }, source };
      stats.queued += 1;
      return { applied: false, reason: 'queued', pending: normalized, source };
    }

    inProgress = true;
    lastGenreApplied = normalized;
    lastAppliedAt = now;

    // Invalidar las precargas de bancos del género ANTERIOR (única fuente del bump:
    // las tandas de un mismo género conviven; solo el cambio de género las cancela).
    // SOLO SI EL GÉNERO CAMBIA DE VERDAD (2026-11-03): reaplicar el MISMO género (guardián de timbres de
    // run-bar, gobernador adaptativo, activar el AutoDJ, el ▶) también pasaba por aquí y cortaba las
    // precargas EN CURSO del género que suena, y vaciaba la lista de bancos que sus notas ya estaban
    // pidiendo (la prioridad de la cola): justo en el arranque, cuando más falta hace que lleguen.
    if (generoDeVerdadAnterior !== normalized && typeof window.bumpInstrumentBankPreloadGeneration === 'function') {
      window.bumpInstrumentBankPreloadGeneration();
      window.__ultimoPendientePrecargado = null;   // ya ha entrado: si vuelve a encolarse, se vuelve a preparar
    }

    // PRECARGA TEMPRANA del género ENTRANTE (07-24, "al cambiar de un género a otro a veces se detiene"):
    // los bancos del destino empezaban a cargar solo al arrancar el crossfade (startDjCrossfade ~133) →
    // durante ese rato el gate de trigger-one-shot:259 aborta las notas de BANDA (banco real no cacheado)
    // y el género entrante nace MUDO el primer tramo del crossfade = "se detiene". Peor en ELECTRÓNICO→
    // BANDA (banda carga muchos samples, lento en móvil). Arrancamos la precarga YA, en cuanto se decide
    // el destino, para darle TODA la ventana (dip + crossfade) de ventaja → menos notas abortadas, menos
    // hueco. Fire-and-forget (startDjCrossfade guarda su propia promesa para el gate del swap); idempotente
    // (r221) → no duplica descargas. Knob: window.GENRE_TRANSITION_EAGER_PRELOAD=false.
    if (window.GENRE_TRANSITION_EAGER_PRELOAD !== false && typeof window.preloadInstrumentBanks === 'function') {
      try {
        // Misma lista COMPLETA que usa el gate del swap (ver bancosQueNecesitaElGenero): con
        // la lista corta, el género entrante seguía naciendo mudo por los bancos que su mapa
        // de pistas usa y su lista no nombraba — 61 en 36 géneros.
        const banksEntrante = bancosQueNecesitaElGenero(normalized);
        if (banksEntrante.length) window.preloadInstrumentBanks(banksEntrante, { porSiAcaso: true, genero: normalized });
      } catch (_e) { window.RedDeFallos?.anotar(_e, 'genre-transition.js · request'); /* tolerar */ }
    }

    triggerDip(fromGenre, normalized, userInitiated);

    const smoothDefault = isPlaying() && fromGenre && fromGenre !== normalized;
    const smoothTransition = (options.smoothTransition === undefined)
      ? smoothDefault
      : Boolean(options.smoothTransition);

    const applyOpts = {
      smoothTransition,
    };
    if (options.skipInstrumentHint !== undefined) applyOpts.skipInstrumentHint = Boolean(options.skipInstrumentHint);
    // UNA CANCIÓN POR CAMBIO (2026-12-12, medido: el contador de canción subía de dos en dos en cada cambio de género).
    // Quien sortea la canción él mismo con enlace de tonalidad (el empalme de run-bar) lo avisa con `skipSongReroll`,
    // pero este envoltorio no lo pasaba: se sorteaba una canción con tónica al azar y, acto seguido, la buena.
    if (options.skipSongReroll !== undefined) applyOpts.skipSongReroll = Boolean(options.skipSongReroll);

    const doApply = () => {
      const bpmFrom = Number((window.state || {}).bpm) || 0; // tempo ANTES del swap (para rampearlo)
      try {
        if (typeof originalApply === 'function') {
          originalApply.call(window, normalized, applyOpts);
        } else if (typeof window.applyAutoComposerGenreImmediate === 'function') {
          window.applyAutoComposerGenreImmediate(normalized, applyOpts);
        }
        stats.applied += 1;
        generoYaAplicado = getCurrentGenre();
      } catch (err) {
        console.error('[GenreTransition] Error aplicando genero:', err && err.message);
      }
      // El swap fijó el tempo del destino DE GOLPE → lo llevamos poco a poco desde el bpm anterior.
      // Solo si está sonando (sin playback el salto no se oye y rampear no aporta).
      if (isPlaying()) {
        const bpmTo = Number((window.state || {}).bpm) || 0;
        rampBpm(bpmFrom, bpmTo, 2500);
      }
    };

    // Limpieza de clips zombie/solapados + contenido HEREDADO de tracks compartidos
    // entre géneros (guitar_rhythm/lead/bass — su material viejo sonaba con el
    // drive/tono nuevo: "peta al cambio"). El barrido repuebla con el idioma nuevo.
    const runCleanup = () => {
      try {
        if (typeof window.cleanupAutoDjOverlappingClips === "function") {
          window.cleanupAutoDjOverlappingClips();
        }
        // Con el género ya escrito por el llamador, fromGenre === normalized y este vaciado no corría nunca.
        // El dip y el crossfade NO se pasan a esta comparación: el dip ya lo lanza quien hace el swap
        // y el crossfade necesita el género viejo aún en state, así que resucitarlo es otra obra.
        const generoCambiado = generoDeVerdadAnterior && generoDeVerdadAnterior !== getCurrentGenre();
        if (generoCambiado
            && typeof window.flushAutoDjInheritedClipNotesForGenreChange === "function") {
          window.flushAutoDjInheritedClipNotesForGenreChange();
          // EL BAJO NO ESPERA AL FIN DEL DIP (2026-08-05): el flush lo acaba de vaciar,
          // pero su reescritura llegaba con completeGenreTransition (fin del dip,
          // 3-10 s) — hasta entonces, o bajo MUDO o (antes del flush) las notas del
          // género anterior en tritono contra el vamp nuevo (forense del maratón:
          // reparto de ~14 s con el bajo el último). Reescribirlo AQUÍ son 3-6 clips
          // (barato incluso en directo); el resto de capas puede esperar al dip, que
          // para eso está. Knob: window.BASS_REWRITE_INMEDIATO = false.
          if (window.BASS_REWRITE_INMEDIATO !== false
              && typeof window.refreshAutoDjManagedClipMidi === "function"
              && window.arrangementState && Array.isArray(window.arrangementState.clips)) {
            for (const clipBajo of window.arrangementState.clips) {
              if (!clipBajo || !window.esClipReescribiblePorElMotor(clipBajo)) continue;
              if (!/(bass|sub|808)/.test(String(clipBajo.trackId || "").toLowerCase())) continue;
              try { window.refreshAutoDjManagedClipMidi(clipBajo); } catch (_e2) { window.RedDeFallos?.anotar(_e2, 'genre-transition.js · runCleanup'); /* tolerar */ }
            }
          }
        }
      } catch (_e) { window.RedDeFallos?.anotar(_e, 'genre-transition.js · runCleanup'); /* tolerar */ }
    };

    // ── Modo DJ CROSSFADE: si está sonando y hay cambio real, mezclar ambos géneros
    // unos segundos (beat + tono + frases entrando progresivamente) y hacer el swap
    // real al final, cuando ya casi todo suena al destino.
    const canCrossfade = window.AUTODJ_DJ_BLEND !== false
      && isPlaying()
      && fromGenre && fromGenre !== normalized
      && typeof window.applyBlendedGenreSettings === 'function';

    if (canCrossfade) {
      const blendMs = resolveCompletionMs(fromGenre, normalized, userInitiated);
      console.log(`[GenreTransition] DJ crossfade ${fromGenre} → ${normalized} (${blendMs}ms de mezcla)`);
      startDjCrossfade(normalized, blendMs, () => {
        doApply();
        setTimeout(runCleanup, 900);
        setTimeout(complete, 1600);
      });
      return { applied: true, mode: 'dj-crossfade', duration: blendMs + 1600, source, fromGenre, toGenre: normalized };
    }

    // ── Modo clásico (sin playback o sin motor de blend): aplicar ya.
    doApply();

    const completionMs = resolveCompletionMs(fromGenre, normalized, userInitiated);
    setTimeout(complete, completionMs);
    const earlyCleanupMs = Math.min(2500, Math.max(800, Math.round(completionMs * 0.25)));
    setTimeout(runCleanup, earlyCleanupMs);

    return { applied: true, duration: completionMs, source, fromGenre, toGenre: normalized };
  }

  function complete() {
    inProgress = false;
    stats.completed += 1;
    // Housekeeping al completar una transicion: purgar tracks y clips
    // acumulados de generos anteriores para evitar mal rendimiento.
    try {
      if (typeof window.pruneStaleAutoDjTracks === "function") {
        const prunedTracks = window.pruneStaleAutoDjTracks();
        if (prunedTracks > 0) {
          console.log(`[GenreTransition] Purgados ${prunedTracks} tracks sufijados vacios`);
        }
      }
      if (typeof window.cleanupAutoDjOverlappingClips === "function") {
        const removed = window.cleanupAutoDjOverlappingClips();
        if (removed > 0) {
          console.log(`[GenreTransition] Limpiados ${removed} clips zombie/solapados`);
        }
      }
    } catch (err) {
      console.warn("[GenreTransition] Housekeeping error:", err && err.message);
    }
    if (pending) {
      const next = pending;
      pending = null;
      // Descartar el pendiente si su destino YA es el género aplicado: re-aplicar el
      // mismo género dispara OTRA VEZ todo el pipeline (precarga de bancos, presets,
      // FX, multiband...) sin cambiar nada audible → "se amontona al cambiar de
      // géneros". El cooldown de 500ms no cubre este caso (el pendiente se dispara
      // segundos después, al completar la transición).
      if (next.genre === lastGenreApplied && next.genre === getCurrentGenre()) {
        stats.deduped += 1;
      } else {
        setTimeout(() => request(next.genre, next.options), PENDING_BREATHER_MS);
      }
    }
  }

  function reset() {
    cancelDjCrossfade();
    if (bpmRampTimer) { clearInterval(bpmRampTimer); bpmRampTimer = null; }
    inProgress = false;
    pending = null;
    lastGenreApplied = null;
    lastAppliedAt = 0;
    generoYaAplicado = null;
    stats.requests = 0;
    stats.applied = 0;
    stats.queued = 0;
    stats.deduped = 0;
    stats.rejected = 0;
    stats.completed = 0;
  }

  function getStats() {
    return {
      ...stats,
      inProgress,
      pending: pending && pending.genre,
      lastGenreApplied,
    };
  }

  function isInProgress() {
    return inProgress;
  }

  // Wrapper: intercepta todas las llamadas a applyAutoComposerGenreImmediate
  // para que pasen por la coordinacion central. Las 5+ rutas existentes
  // siguen funcionando sin cambios.
  function installWrapper() {
    if (installed) return;
    const orig = window.applyAutoComposerGenreImmediate;
    if (typeof orig !== 'function') {
      console.warn('[GenreTransition] applyAutoComposerGenreImmediate no disponible aun, pospuesto');
      return;
    }
    originalApply = orig;
    // OJO AL NOMBRE: con la orquestación activa (que es lo normal) esto ya NO es
    // "immediate" — encola la petición y la aplica el orquestador, así que al volver de
    // la llamada el género PUEDE NO estar aplicado todavía. Quien necesite el cambio ya
    // hecho debe mirar state.autoComposerGenre después, no asumirlo por haber llamado.
    // (Auditoría 2026-08-17. El original devuelve undefined, así que aquí no se pierde
    // ningún valor suyo; lo que sí se tiraba era el {applied, reason} de request(), que
    // es justo lo que dice si la petición se aceptó o se descartó. Ahora se devuelve.)
    window.applyAutoComposerGenreImmediate = function(genreKey, options) {
      const opts = options || {};
      // CALENTAR LA PALETA DE SOLISTA YA, al PEDIR el género — no al aplicarlo
      // (2026-08-17). Aquí es donde de verdad se gana: entre la petición y la
      // aplicación diferida del orquestador hay margen para que los bancos del lead
      // lleguen cacheados a la decisión de timbre, que descarta en silencio todo banco
      // real que no lo esté. Puesta solo dentro de applyAutoComposerGenreImmediate no
      // se ejecutaba por esta ruta, porque este wrapper NO llama al original.
      if (typeof window.precalentarPaletaDeLeadDelGenero === 'function') {
        try { window.precalentarPaletaDeLeadDelGenero(genreKey); } catch (_e) { window.RedDeFallos?.anotar(_e, 'genre-transition.js · applyAutoComposerGenreImmediate'); /* nunca romper */ }
      }
      return request(genreKey, {
        smoothTransition: opts.smoothTransition,
        skipInstrumentHint: opts.skipInstrumentHint,
        skipSongReroll: opts.skipSongReroll,
        source: 'apply-genre-immediate-call',
        userInitiated: opts.userInitiated,
      });
    };
    installed = true;
    console.log('[GenreTransition] Wrapper instalado sobre applyAutoComposerGenreImmediate');
  }

  window.GenreTransition = {
    generoQueViene,
    bancosDeLaEntrada,
    generoListoParaEntrar,
    puedeEntrar,
    cancelarRampaDeTempo,
    destinoDeLaRampaDeTempo,
    request,
    complete,
    reset,
    getStats,
    isInProgress,
    installWrapper,
  };

  // Instalar al cargar el DOM (applyAutoComposerGenreImmediate ya estara disponible).
  if (typeof window !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', installWrapper, { once: true });
    } else {
      setTimeout(installWrapper, 0);
    }
  }

  console.log('[GenreTransition] Orquestador cargado');
})();
