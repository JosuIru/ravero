/**
 * AUTO-COMPOSER — Scale/Cadence Helpers (Fase 1) · app.js:26219
 * Construye intervalos de escala y offsets/roots de cadencia por genero.
 */
(function() {
  'use strict';

  function buildAutoComposerScaleSteps(scaleName) {
    const state = window.state || {};
    const GENRE_PROFILES = window.AUTO_COMPOSER_GENRE_PROFILES || {};
    const key = String(scaleName || 'minor').toLowerCase();
    if (key === 'profile') {
      const profile = GENRE_PROFILES[state.autoComposerGenre] || GENRE_PROFILES.mixed || null;
      if (profile && Array.isArray(profile.intervals) && profile.intervals.length >= 5) {
        return profile.intervals.filter((i) => i >= 0 && i <= 12);
      }
      return [0, 3, 5, 7, 10];
    }
    if (key === 'major' || key === 'ionian') return [0, 2, 4, 5, 7, 9, 11];
    if (key === 'dorian') return [0, 2, 3, 5, 7, 9, 10];
    if (key === 'phrygian') return [0, 1, 3, 5, 7, 8, 10];
    if (key === 'mixolydian') return [0, 2, 4, 5, 7, 9, 10];
    if (key === 'lydian') return [0, 2, 4, 6, 7, 9, 11];
    if (key === 'locrian') return [0, 1, 3, 5, 6, 8, 10];
    if (key === 'harmonicminor' || key === 'harmonic-minor') return [0, 2, 3, 5, 7, 8, 11];
    if (key === 'melodicminor' || key === 'melodic-minor') return [0, 2, 3, 5, 7, 9, 11];
    if (key === 'minor' || key === 'aeolian' || key === 'naturalminor') return [0, 2, 3, 5, 7, 8, 10];
    if (key === 'pentatonic' || key === 'majorpentatonic') return [0, 2, 4, 7, 9];
    if (key === 'minorpentatonic') return [0, 3, 5, 7, 10];
    if (key === 'blues') return [0, 3, 5, 6, 7, 10];
    if (key === 'arabic' || key === 'phrygian-dominant' || key === 'phrygiandominant') return [0, 1, 4, 5, 7, 8, 11];
    if (key === 'hungarian' || key === 'hungarianminor') return [0, 2, 3, 6, 7, 8, 11];
    // LAS CUATRO CLAVES DE GÉNERO QUE ESTA TABLA NO CONOCÍA (2026-07-30). `AUTO_COMPOSER_SCALE_MAP`
    // (auto-composer-config.js) las resuelve desde el 28-06, pero esta función caía al menor
    // natural del final → las voces que pasan por aquí (13 consumidores: counterline, tema del
    // lead, rol del bajo, hooks, fraseo de vientos, adornos de tensión…) tocaban una escala y
    // las que pasan por el mapa tocaban OTRA. Es el choque de 3ª/6ª que el catálogo llama
    // `voz-en-otro-modo`, y se agravó al pedir `medieval`/`balkanbeats` en macro-harmony-plan.
    // Los intervalos son EXACTAMENTE los del mapa, no una interpretación nueva.
    if (key === 'celtic') return [0, 2, 3, 5, 7, 9, 10];        // dórico: el modo de la sesión
    if (key === 'medieval') return [0, 2, 3, 5, 7, 9, 10];      // dórico eclesiástico
    if (key === 'balkan' || key === 'balkanbeats') return [0, 2, 3, 6, 7, 8, 11]; // gitana (2ª aumentada)
    if (key === 'fusion') return [0, 2, 3, 5, 7, 9, 10];        // dórico: el modo del electro-funk (= su fila del mapa)
    // japanese: se alinea con AUTO_COMPOSER_SCALE_MAP (2026-07-30). Aquí devolvía
    // [0,2,3,7,8] (hirajoshi) y el mapa [0,1,5,7,8] (in-sen): DOS escalas japonesas
    // distintas según por qué voz pasara la nota — 2ª mayor contra 2ª menor y 3ª menor
    // contra 4ª, o sea choque garantizado. Manda el mapa, que es la tabla que declara la
    // escala del género. `hirajoshi` conserva su intervalo propio por si alguien la pide
    // por nombre a sabiendas.
    if (key === 'japanese') return [0, 1, 5, 7, 8];
    if (key === 'hirajoshi') return [0, 2, 3, 7, 8];
    // Asia 🏯 (2026-11-09): las mismas filas que el mapa (yo, pelog y selisir por ranuras de los bancos de gamelan).
    if (key === 'yo') return [0, 2, 5, 7, 9];
    if (key === 'pelog') return [0, 1, 3, 6, 7, 8, 10];
    if (key === 'selisir') return [0, 1, 5, 6, 11];
    // Las tres que faltaban y caían al menor natural (mismo motivo que las de género):
    if (key === 'chromatic') return [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    if (key === 'diminished') return [0, 2, 3, 5, 6, 8, 9, 11];
    if (key === 'augmented') return [0, 3, 4, 7, 8, 11];
    if (key === 'wholetone') return [0, 2, 4, 6, 8, 10];
    return [0, 2, 3, 5, 7, 8, 10];
  }

  function getAutoComposerCadenceOffsets(genreKey) {
    if (genreKey === 'punk') return [0, 7, 0, 7];
    if (genreKey === 'reggae') return [0, 7, 5, 7];
    if (genreKey === 'ska') return [0, 5, 7, 5];
    if (genreKey === 'rock') return [0, 5, 7, 0];
    return [0, 5, 7, 0];
  }

  function getAutoComposerCadenceRoot(baseRoot, genreKey) {
    const state = window.state || {};
    const progression = getAutoComposerCadenceOffsets(genreKey);
    const idx = Math.max(0, Number(state.autoComposerCadenceStep) || 0) % progression.length;
    const offset = Number(progression[idx]) || 0;
    state.autoComposerCadenceStep = (idx + 1) % progression.length;
    return Math.max(28, Math.min(72, Math.round(baseRoot + offset)));
  }

  window.buildAutoComposerScaleSteps = buildAutoComposerScaleSteps;
  window.getAutoComposerCadenceOffsets = getAutoComposerCadenceOffsets;
  window.getAutoComposerCadenceRoot = getAutoComposerCadenceRoot;
  console.log('[AutoComposer.ScaleCadence] Modulo cargado');
})();
