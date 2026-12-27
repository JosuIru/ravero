/**
 * AUTO-COMPOSER — Genre Drum Fill (Fase 1) · app.js:27192
 * Inserta fills de drums al final de frase segun perfil del genero y energia objetivo.
 */
(function() {
  'use strict';

  // AZAR SEMBRADO (2026-11-03, PLAN-DIEZ F5.2): las 3 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('apply-genre-drum-fill') : Math.random());

  const GENRE_BIAS = {
    pop: 0.02,
    reggaeton: 0.04,
    afrobeats: 0.04,
    metal: 0.05,
    synthwave: 0.02,
    drill: 0.03,
  };

  // El remate de un idioma: `{ pista, pasos }` en crescendo hasta la barra. Solo AÑADE golpes y no toca el bombo: el dum
  // cojo y el apoyo del compás siguen ahí. Se apunta como préstamo para que el relieve de la caja no lo apague.
  const FUERZA_INICIAL_DEL_REMATE = 0.6;
  const FUERZA_FINAL_DEL_REMATE = 0.92;
  function escribirRemateDelIdioma(remate) {
    const state = window.state || {};
    const rejilla = remate && state.patterns?.[remate.pista];
    if (!Array.isArray(rejilla) || state.lockedTracks?.has(remate.pista)) return 0;
    const velocidades = state.patternVelocities?.[remate.pista];
    remate.pasos.forEach((paso, indice) => {
      window.apuntarPasoPrestadoPorFill?.(remate.pista, paso, rejilla[paso], true);
      rejilla[paso] = true;
      const avance = remate.pasos.length > 1 ? indice / (remate.pasos.length - 1) : 1;
      if (Array.isArray(velocidades)) velocidades[paso] = FUERZA_INICIAL_DEL_REMATE + (FUERZA_FINAL_DEL_REMATE - FUERZA_INICIAL_DEL_REMATE) * avance;
    });
    if (typeof window.requestStepGridVisualRefresh === 'function') window.requestStepGridVisualRefresh();
    return 1;
  }

  function applyAutoComposerGenreDrumFill(genreKey, intensity, isPhraseBoundary, options = {}) {
    if (!isPhraseBoundary) return 0;
    // EL ÚLTIMO COMPÁS DE LA SUBIDA DE LOS DUROS ES DE SU CARTA (baraja-de-builds.js, 2026-11-14): redoble, ruido, filtro,
    // vaciado o bombo que se aprieta escriben su llegada al drop. Lo piden cuatro sitios (frontera de fase por compás, la
    // pasada de ciclo, la capa creativa, el cierre de 8): aquí, en el único sitio por donde pasan todos, el relleno cede.
    const pasoDelTransporte = Number((window.state || {}).autoComposerTransportAbsoluteStep);
    const compasDelRelleno = Math.floor(Math.max(0, Number.isFinite(pasoDelTransporte) ? pasoDelTransporte : (Number((window.state || {}).playbackStepCounter) || 0)) / (Number(window.STEPS) || 16));
    if (window.BarajaDeBuilds?.cierraElBuild?.(compasDelRelleno)) return 0;

    const state = window.state || {};
    const FILL_PROFILES = window.AUTO_COMPOSER_DRUM_FILL_PROFILES || {};
    const PHRASE2_PROFILES = window.AUTO_COMPOSER_DRUM_PHRASE2_PROFILES || {};
    const IS_MOBILE = window.IS_MOBILE_DEVICE || false;
    const getEnergy01 = window.getAutoComposerEnergy01 || (() => 0.58);
    const setFillAccent = window.setAutoComposerDrumFillAccent || (() => {});

    if (state.autoComposerEnabled && window.patternsExplicitlyCleared) {
      window.patternsExplicitlyCleared = false;
    }
    if (window.patternsExplicitlyCleared && !state.autoComposerEnabled) return 0;
    // La salsa remata con su idioma (2026-10-15): salsa-idiom cierra cada frase con el abanico del
    // timbal. El redoble prestado era el de reggaetón, escrito a medio tempo como la vieja batería.
    if (window.SalsaIdiom?.escribeLaBateria(genreKey)) return 0;
    // Balkan, celta y flamenco tampoco (2026-11-01): no tienen fila en la tabla de fills y caían en el redoble 4/4 de
    // `mixed`, que en el último tramo del compás borraba el dum cojo y el apoyo del palo, y metía caja y charles en un
    // grupo que no los tiene. Cada idioma reescribe su rejilla en cada compás: su percusión ya es la que sabe el compás.
    // El cambio de sección (force) sí lleva gesto, pero el suyo: el remate que cada idioma escribe en su rejilla.
    const remateDeBalkan = window.balkanMeter?.escribeLaBateria?.(genreKey) ? window.balkanMeter.remateDeSeccion : null;
    const remateDeCelta = window.celtaMeter?.escribeLaBateria?.(genreKey) ? window.celtaMeter.remateDeSeccion : null;
    if (remateDeBalkan || remateDeCelta) return options.force ? escribirRemateDelIdioma((remateDeBalkan || remateDeCelta)()) : 0;
    if (window.flamencoEsDoce?.escribeLaBateria?.(genreKey)) return 0;
    // El dnb también (2026-10-20): en el compás donde su break se trocea, el troceo es el relleno.
    if (window.BreakTroceado?.cedeElRelleno(genreKey)) return 0;

    const energy = options.energy === 'build' || options.energy === 'drop' ? options.energy : 'steady';
    const transitionStage = Number.isFinite(Number(options.transitionStage)) ? Number(options.transitionStage) : -1;
    const macroEnergy = getEnergy01();
    const baseChance = (IS_MOBILE ? 0.07 : 0.12) + (GENRE_BIAS[genreKey] || 0);
    // force: el caller GARANTIZA el fill (p.ej. SECTION_FILLS en el último compás antes de un
    // cambio de fase macro) → saltamos el gate probabilístico. Sin force, comportamiento normal.
    const force = Boolean(options.force);
    if (!force && tiradaDelCompas() > (baseChance + intensity * 0.13 + macroEnergy * 0.12)) return 0;
    // Alias por FAMILIA (mismo patrón que hook-helpers y DRUM_PATTERN_GENRE_ALIAS):
    // ~20 géneros sin fill propio caían TODOS al mismo fill `mixed` → el mismo
    // redoble en media app. Reutilizan el del hermano musical más cercano.
    // arabic/indian/nativeamerican tienen percusión propia y classical/orchestral no
    // llevan batería: se quedan en el fallback mixed (apenas dispara para ellos).
    // 2026-07-31 (plan de referentes H1): trance/edm/deephouse/techhouse/minimal/
    // psytrance/dubstep/drumandbass/jungle/dark/breakbeat/asiandub ya tienen fill
    // PROPIO en la tabla — se quitan de aquí (el lookup prefiere la entrada propia,
    // pero un alias muerto confunde al siguiente que mire). goa comparte gesto con
    // psytrance (galope), no con hardtechno.
    const FILL_GENRE_ALIAS = {
      house: "techno", acid: "techno",
      goa: "psytrance", hardcore: "gabber",
      trap: "drill", hiphop: "drill",
      funkrock: "funk", soul: "funk", fusion: "funk",
      grunge: "rock",
      lofi: "jazz", chillout: "jazz", bossanova: "jazz",
      salsa: "reggaeton", latin: "reggaeton", world: "afrobeats",
    };
    const fillAliasKey = FILL_GENRE_ALIAS[genreKey];
    const profile = FILL_PROFILES[genreKey] || FILL_PROFILES[fillAliasKey] || FILL_PROFILES.mixed || {};
    const phrase2Profile = PHRASE2_PROFILES[genreKey] || PHRASE2_PROFILES[fillAliasKey] || PHRASE2_PROFILES.rock || {};
    const fill = profile[energy] || profile.steady;
    const phrase2 = phrase2Profile?.[energy] || null;
    if (!fill) return 0;
    const shouldUsePhrase2 = Boolean(
      transitionStage === 0
      && phrase2
      && macroEnergy >= 0.3
      && tiradaDelCompas() < (0.52 + intensity * 0.22),
    );
    const fillSteps = transitionStage === 0
      ? (shouldUsePhrase2 ? [8, 9, 10, 11, 12, 13, 14, 15] : [8, 9, 10, 11])
      : (transitionStage === 1 ? [12, 13, 14, 15] : profile.steps);
    const currentFill = shouldUsePhrase2 ? phrase2 : fill;
    const editTrack = (track, values) => {
      if (state.lockedTracks?.has(track)) return 0;
      // EL FILL NO INVENTA PISTAS (2026-09-07): fila del género a cero → esa pista no se toca
      // (medieval sin charles, country sin palmas). Ver generoSinPista en fill-patterns.js.
      if (typeof window.generoSinPista === 'function' && window.generoSinPista(track)) return 0;
      if (!Array.isArray(state.patterns?.[track])) return 0;
      // EL BOMBO QUE NO REDOBLA (2026-12-06, juez de caras, hardtechno:schranz: su carta es el bucle que no se rompe, bombo a
      // negras exacto en el 95 % de los compases, y el redoble de fin de frase lo dejaba en el 90). En la cara que lo declara
      // (`bomboQueNoRedobla`) el relleno es de la caja, la palmada y el charles: el bombo es el suelo y no se mueve.
      if (track === 'kick' && (state.autoComposerSongRecipe || {}).bomboQueNoRedobla === true
        && String((state.autoComposerSongRecipe || {}).genre || '').toLowerCase() === genreKey) return 0;
      let changed = 0;
      // LA CAJA DEL 2 Y EL 4 DEL HIP-HOP NO REDOBLA (2026-11-24, juez: boom-bap, jazzy y soul con la caja en el 2 y el 4 en el
      // 85-87 % de los compases; los que faltaban eran los del relleno). Hip-hop toma prestado el relleno de drill, que reescribe
      // el 12; en el boom-bap la recogida son un par de golpes alrededor del backbeat, no en su lugar. Como el bombo de house.
      // Lo mismo antes de aplicar la batería de la sección (run-bar, patronDeBateriaDeLaSeccion): la variante, la batería
      // aprendida y el esqueleto de la cara se cruzaban en el hook y alguna dejaba el compás sin caja en el 4 o el 12.
      // SOUL TAMBIÉN (2026-11-26, carta de classic-soul: backbeat en el 87 % de los compases, los del relleno de funk que toma
      // prestado). El backbeat del soul es su firma: la recogida va alrededor, no encima.
      const cajaQueNoRedobla = (genreKey === 'hiphop' || genreKey === 'soul') && track === 'snare';
      fillSteps.forEach((step, i) => {
        if (cajaQueNoRedobla && (step === 4 || step === 12) && state.patterns[track][step]) return;
        const baseNext = Number(values[i]) === 1 ? 1 : 0;
        const next = (baseNext === 1 && macroEnergy < 0.22 && tiradaDelCompas() < 0.45) ? 0 : baseNext;
        if (state.patterns[track][step] !== next) {
          // EL FILL DE SECCIÓN TAMBIÉN SE DEVUELVE (2026-09-17). El préstamo de drum-fills.js
          // (08-25) nunca llegó a este motor: sus golpes se quedaban en la rejilla hasta que otra
          // ruta la reescribía. En el outro nadie la reescribe → el fill del último compás del
          // clímax sonaba la despedida ENTERA (lector dramaturgia: 11 géneros con más batería en
          // el outro que en el cuerpo, asiandub ×1,62).
          // general FILL_DEVUELVE_PASOS, que apaga el préstamo entero).
          if (typeof window.apuntarPasoPrestadoPorFill === 'function') {
            window.apuntarPasoPrestadoPorFill(track, step, state.patterns[track][step], next);
          }
          state.patterns[track][step] = next;
          changed += 1;
        }
      });
      return changed;
    };
    let edits = 0;
    edits += editTrack('snare', currentFill.snare);
    edits += editTrack('hihat', currentFill.hihat);
    edits += editTrack('clap', currentFill.clap);
    // EL BOMBO DE HOUSE NO REDOBLA (10-30, cartas de classic y peak: «X...X...X...X... en los 4 compases de cada frase»,
    // medido 88-89 %). House toma prestado el relleno de techno, que reescribe también el bombo: el último compás de cada
    // sección cojeaba. En el house grabado la recogida es de la caja y la palmada; el bombo a negras es el suelo. Si la
    // rejilla ya va a negras se respeta (uk-garage, con su 2-step, sí redobla).
    // TECHNO TAMBIÉN (10-30, carta de melodica: 86 % de compases a negras; los que faltaban eran los del relleno). El
    // bombo a negras es «innegociable» en todas sus variantes (pattern-configs); su recogida es la caja y el charles.
    const bomboDeHouseANegras = (genreKey === 'house' || genreKey === 'techno') && Array.isArray(state.patterns?.kick)
      && [0, 4, 8, 12].every((paso) => Boolean(state.patterns.kick[paso]));
    if (!bomboDeHouseANegras) edits += editTrack('kick', currentFill.kick);
    if (edits > 0) {
      setFillAccent(fillSteps, energy, shouldUsePhrase2);
      if (typeof window.requestStepGridVisualRefresh === 'function') window.requestStepGridVisualRefresh();
    }
    return edits > 0 ? 1 : 0;
  }

  window.applyAutoComposerGenreDrumFill = applyAutoComposerGenreDrumFill;
  console.log('[AutoComposer.ApplyGenreDrumFill] Modulo cargado');
})();
