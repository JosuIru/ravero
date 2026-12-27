/**
 * FRONTERAS DE CANCIÓN — lo que pasa en el borde de una canción, fuera del monolito de run-bar (2026-11-03).
 * ================================================================================================
 * Nació de la queja «los primeros segundos suenan mal, los cambios son bruscos, al encadenar estilos las
 * canciones no terminan». Reúne las piezas que run-bar llama en la frontera de canción o cerca de ella:
 * el aire del final, la precarga del estilo siguiente, la canción nueva pedida a mano (cara, ⏭) y la
 * pasada que compone el compás 0. El empalme del género pendiente sigue en run-bar porque usa su resolutor.
 * Un global: window.FronterasDeCancion.
 */
(function () {
  'use strict';
  function plantarElAireAlFinalDeLaCancion() {
    const state = window.state || {};
    const generoDelAire = String(state.autoComposerGenre || '').toLowerCase();
    const esFormaAire = Array.isArray(window.LONG_FORM_GENRES)
      ? window.LONG_FORM_GENRES.includes(generoDelAire)
      : (/^(classical|orchestral|cinematic|medieval|arabic|indian|asiandub|balkan|celtic|flamenco|jazz|blues|bossanova|salsa|latin|acustico|world|gypsyswing)$/.test(generoDelAire)
        || (typeof window.isBandGenre === 'function' && window.isBandGenre(generoDelAire)));
    const pasosDeAire = 8;
    state.__aireEntreCancionesHastaStep = esFormaAire
      ? (Number(state.playbackStepCounter) || 0) + 1 + (window.STEPS || 16)
      : null;
    state.__aireEntreCancionesPasos = pasosDeAire;
    // Desde dónde: el aire está por DELANTE (primera mitad del último compás aún suena) y el lector
    // descartaría una meta tan lejana como «de otro reloj» si no supiera que es a propósito.
    state.__aireEntreCancionesDesdeStep = Number.isFinite(state.__aireEntreCancionesHastaStep)
      ? state.__aireEntreCancionesHastaStep - pasosDeAire : null;
  }

  /** Ocho compases antes del final: la lista precarga su siguiente estilo; la rotación lo elige ya y lo precarga. */
  function precargarElEstiloDeLaCancionSiguiente(relojUnificado) {
    const state = window.state || {};
    if (state.autoComposerPlaylistActive === true && window.GenrePlaylist?.preloadUpcoming) {
      try { window.GenrePlaylist.preloadUpcoming(); } catch (e) { window.RedDeFallos?.avisar(e, 'lista: precarga anticipada'); }
    } else if (relojUnificado && laRotacionPuedeCambiarDeGenero()
        && !(window.DirectorDeFusion && window.DirectorDeFusion.sigueEnLaCancionSiguiente())) {
      // La rotación automática también empalma en la frontera: elige YA y precarga, para que el
      // género entrante tenga ocho compases de margen para bajar sus samples.
      try {
        const elegido = window.pickNextAutoComposerGenre(state.autoComposerGenre);
        state.__rotacionPreelegida = (elegido && elegido !== state.autoComposerGenre)
          ? { genero: elegido, desde: state.autoComposerGenre } : null;
        if (state.__rotacionPreelegida && typeof window.precargarBancosDelGeneroPendiente === "function") {
          window.precargarBancosDelGeneroPendiente(elegido);
        }
      } catch (e) { window.RedDeFallos?.avisar(e, 'rotación: preelección'); }
    }
  }

  // CANCIÓN NUEVA PEDIDA A MANO, EN EL COMPÁS (2026-11-03, el usuario: «hay que mirar la transición dentro de un
  // género cuando cambio entre caras manualmente»). Elegir cara (selector del AutoDJ, portada, mando) y ⏭ con el
  // estilo fijado re-sorteaban la canción EN EL ACTO desde la interfaz: a mitad de compás, con tónica al azar
  // (sin enlace con la que sonaba), sin replantar el reloj —la cara nueva entraba en el pico o en el outro de la
  // vieja, nunca en su intro— y con el ritardando o el tacet de la saliente colgando si caía al final. Ahora la
  // petición se resuelve aquí, en la frontera del compás: canción nueva desde su compás 0, tonalidad enlazada con
  // la saliente y los gestos del final limpios. Es una frontera de canción sin cambio de estilo: no avanza la
  // lista ni rota el género.
  function pedirCancionNuevaEnElProximoCompas(motivo) {
    const state = window.state || {};
    if (!state.playing || !state.autoComposerEnabled) {
      // Parado no hay compás que esperar: canción nueva ya (lo de siempre).
      try { window.rerollAutoComposerSongVariation?.(state.autoComposerGenre); } catch (e) { window.RedDeFallos?.avisar(e, 'canción nueva (parado)'); }
      return false;
    }
    state.__cancionNuevaPedida = { motivo: String(motivo || '') };
    return true;
  }

  function empezarLaCancionPedidaEnEsteCompas(barsAbs, musicalStepCounter, relojUnificado) {
    const state = window.state || {};
    state.__cancionNuevaPedida = null;
    // Los gestos del final de la saliente no se arrastran (igual que en el replante por cambio de género).
    // El tempo del ritardando lo devuelve run-bar antes de llamar aquí (escritor conocido de state.bpm).
    if (window.TempoQueRespira) window.TempoQueRespira.restaurar(state);
    state.__songFinalTacet = false;
    state.__songSurpriseBar = null;
    state.__aireEntreCancionesHastaStep = null;
    // Este compás es el 0 de la canción nueva (mismo criterio que la frontera de canción).
    state.__songBoundaryBase = barsAbs - 1;
    if (relojUnificado) {
      state.autoComposerSongStartStep = Math.max(0, musicalStepCounter);
      window.autoComposerLastSongCycleIndex = 0;
    }
    const tonicaSaliente = state.autoComposerPhraseRoot;
    // El respiro corto de los empalmes: tapa el cambio de timbres de la cara (no es una transición de estilo).
    if (window.Transitions && typeof window.Transitions.initiateGenreTransition === "function") {
      try { window.Transitions.initiateGenreTransition(state.autoComposerGenre, state.autoComposerGenre, { userInitiated: true, enFronteraDeCancion: true }); }
      catch (e) { window.RedDeFallos?.avisar(e, 'canción nueva pedida: respiro'); }
    }
    try {
      window.rerollAutoComposerSongVariation(state.autoComposerGenre,
        tonicaSaliente != null ? { matchKeyToRoot: tonicaSaliente } : {});
    } catch (e) { window.RedDeFallos?.avisar(e, 'canción nueva pedida'); }
  }

  /** ¿Puede la rotación automática cambiar de género en la frontera de canción? (sin candado, sin banda real,
   *  sin géneros que no rotan). Lo preguntan la preelección (8 compases antes) y la frontera. */
  function laRotacionPuedeCambiarDeGenero() {
    const state = window.state || {};
    return !state.autoComposerGenreManualLock
      && !(window.AUTO_COMPOSER_REAL_BAND_GENRES || new Set()).has(state.autoComposerGenre)
      && !(window.AUTO_COMPOSER_NON_ROTATING_GENRES || new Set(['celtic', 'balkan'])).has(state.autoComposerGenre)
      && typeof window.pickNextAutoComposerGenre === "function";
  }

  // EL COMPÁS 0 TAMBIÉN SE COMPONE (2026-11-03, «los primeros segundos siempre suenan mal»). run-bar
  // corre al programar el paso 15 de cada compás y prepara el SIGUIENTE: el compás 0 sonaba con lo que dejó
  // aplicar el género, sin pasada. Medido con sonda: todas las capas melódicas a 0,8 en el compás 0 y, al
  // empezar el 1, cada una a su nivel de intro (ambient 0,8 → 0,24 = −10 dB; en pop acordes y cuerdas
  // sonaban un compás y se callaban). Aquí, en el paso 0 del primer compás y antes de programar sus notas,
  // corre una pasada que deja faders, capas y patrón de la intro; luego se devuelven los dos contadores
  // por compás para que la pasada del final del compás 0 siga siendo la del compás 0 (el reloj de canción
  // y el macro siguen alineados). Sin intro apoteósica ni efectos programados (son del final del compás) y
  // los faders van directos a su nivel. Solo en directo: el render de la radio corre su propio arranque.
  function prepararElCompasCero() {
    const state = window.state || {};
    const compasesDelCiclo = state.autoComposerBarCounter;
    const compasesDesdeElGenero = state.autoComposerBarsSinceGenreChange;
    state.__pasadaDelCompasCero = true;
    try { window.runAutoComposerBar(); }
    catch (e) { window.RedDeFallos?.avisar(e, 'pasada del compás 0'); }
    finally {
      state.__pasadaDelCompasCero = false;
      state.autoComposerBarCounter = compasesDelCiclo;
      state.autoComposerBarsSinceGenreChange = compasesDesdeElGenero;
    }
  }

  window.FronterasDeCancion = {
    laRotacionPuedeCambiarDeGenero,
    plantarElAireAlFinalDeLaCancion,
    precargarElEstiloDeLaCancionSiguiente,
    pedirCancionNuevaEnElProximoCompas,
    empezarLaCancionPedidaEnEsteCompas,
    prepararElCompasCero,
  };
})();
