/**
 * AUTO-MIGRATED: fillPatterns (Fase 3)
 */
(function() {
  'use strict';


  // EL FILL NO INVENTA PISTAS (2026-09-07, country: las palmas venían de aquí — el género no

  // tiene clap en su patrón base y el fill se lo ponía en cada final de frase, y el préstamo

  // no siempre se devolvía). Si la fila del género en AUTO_COMPOSER_GENRE_PATTERNS trae el

  // clap todo a cero, el fill no toca esa pista.

  // LO QUE EL GÉNERO NO TIENE, NADIE LO INVENTA — para CUALQUIER pista de percusión
  // (2026-09-07, medieval: la fila base trae el charles a cero y aun así sonaba a
  // semicorcheas — lo escribían la rampa de build, el fill de género y el hook de Markov).
  // Una fila vacía en AUTO_COMPOSER_GENRE_PATTERNS es una decisión del género; los
  // escritores "creativos" solo mueven golpes donde ya los hay.
  function generoSinPista(pista) {
    const tabla = window.AUTO_COMPOSER_GENRE_PATTERNS;
    const genero = String((window.state || {}).autoComposerGenre || '').toLowerCase();
    const fila = tabla && (tabla[genero] || null);
    const filaPista = fila && fila[pista];
    return !!(Array.isArray(filaPista) && filaPista.length && filaPista.every((v) => !v));
  }
  window.generoSinPista = generoSinPista;

  function generoSinPalmas() { return generoSinPista('clap'); }


  function fillPatterns(opciones) {
    // REVERTIDO (2026-08-17, el mismo día). Por la mañana se hizo que las rutas
    // automáticas consultaran a fxDirectorCompasOcupado() para no apilar gestos. Error
    // de CATEGORÍA: ese árbitro existe para las capas DECORATIVAS (sirena, airhorn, zap,
    // cyber-fx), y un fill de batería no es adorno, es estructura — como el sweep, que
    // tampoco pide permiso. Peor aún, el director marca `throw` en el compás 7 de CADA 8
    // (el cierre de frase), que es exactamente donde caen los fills: el veto se aplicaba
    // casi siempre y desaparecía la mayoría de los remates. Contribuía al "parecen medio
    // dormidos". El parámetro `opciones` se conserva por si vuelve a hacer falta.
    // Si AutoDJ está activo, resetear flag
    if (state.autoComposerEnabled && patternsExplicitlyCleared) {
      patternsExplicitlyCleared = false;
    }
    // Si los patrones fueron limpiados explícitamente y AutoDJ NO está activo, no modificar
    if (patternsExplicitlyCleared && !state.autoComposerEnabled) return;
  
    // Con el kit entero callado no hay a qué ponerle un remate (12-07, juez de caras: el taqsim árabe y la música de
    // cámara van sin percusión por su carta y el relleno les metía charles, palmas y caja).
    const kitCallado = ['kick', 'snare', 'hihat', 'clap'].every((pieza) => !(state.patterns[pieza] || []).some(Boolean));
    if (state.autoComposerEnabled && kitCallado) return;
    const start = (state.step + 8) % STEPS;
    const fillIndexes = [start, (start + 1) % STEPS, (start + 2) % STEPS, (start + 3) % STEPS];
    // Estos golpes son un PRÉSTAMO al patrón, no una escritura definitiva: se apuntan y se
    // devuelven al empezar el compás siguiente (ver drum-fills.js). Sin eso, cada fill
    // dejaba sus golpes clavados para siempre y el patrón base se emborronaba — medido en
    // el clap de synthwave, que pedía el DOBLE de disparos que el snare teniendo los dos
    // el mismo patrón de dos golpes por compás.
    const apuntar = window.apuntarPasoPrestadoPorFill;
    fillIndexes.forEach((idx, i) => {
      if (!state.lockedTracks.has("hihat")) {
        if (typeof apuntar === "function") apuntar('hihat', idx, state.patterns.hihat[idx], 1);
        state.patterns.hihat[idx] = 1;
      }
      if (!state.lockedTracks.has("clap") && i % 2 === 0 && !generoSinPalmas()) {
        if (typeof apuntar === "function") apuntar('clap', idx, state.patterns.clap[idx], 1);
        state.patterns.clap[idx] = 1;
      }
      if (!state.lockedTracks.has("snare") && (i === 2 || i === 3)) {
        if (typeof apuntar === "function") apuntar('snare', idx, state.patterns.snare[idx], 1);
        state.patterns.snare[idx] = 1;
      }
    });
    requestStepGridVisualRefresh();
  }

  window.fillPatterns = fillPatterns;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] fillPatterns cargado');
})();
