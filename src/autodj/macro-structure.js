/**
 * ============================================================================
 * AUTO DJ MACRO STRUCTURE
 * Sistema de estructura macro y fases de canción para el Auto Composer
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // CONSTANTES DE ARMONÍA POR FASE
  // ============================================

  const AUTO_DJ_MACRO_HARMONY_BY_PHASE = {
    intro: [0, 0, 5, 0],
    groove: [0, 5, 7, 0],
    build: [0, 2, 5, 7],
    peak: [0, 7, 5, 10],
    break: [0, -2, 5, 0],
    final: [0, 5, 7, 10],
    outro: [0, 5, 0, -2],
  };

  // ============================================
  // GET AUTO COMPOSER MACRO TOTAL BARS
  // Calcula el total de barras de una forma de canción
  // ============================================

  function getAutoComposerMacroTotalBars(songForm) {
    // Implementación UNIFICADA (portada desde app.js, que la pisaba por orden de carga).
    // El ciclo real se gobierna por state.autoComposerSongLengthBars; si está fijado, manda
    // (mín. 32). Si no, se calcula por forma de canción. Preserva el comportamiento vivo.
    const state = window.state || {};
    if (songForm === undefined) songForm = state.autoComposerSongForm;
    const normalize = (typeof normalizeAutoComposerSongLengthBars === 'function')
      ? normalizeAutoComposerSongLengthBars
      : window.normalizeAutoComposerSongLengthBars;
    const normalizedLen = (typeof normalize === 'function')
      ? normalize(state.autoComposerSongLengthBars) : state.autoComposerSongLengthBars;
    if (Number.isFinite(Number(normalizedLen))) return Math.max(32, Number(normalizedLen));
    const validForms = window.AUTO_COMPOSER_VALID_SONG_FORM_IDS;
    const form = (validForms && validForms.has(songForm)) ? songForm : "auto";
    if (form === "cinematic-drop" || form === "closing-set") return 96;
    if (form === "warmup-set" || form === "deep-house-journey" || form === "lofi-tape") return 80;
    return 64;
  }

  // NOTA: getAutoComposerMacroPhaseProfile, applyAutoComposerMacroStructure y
  // stepAutoComposerEnergyBuildBar SE MIGRARON a src/autocomposer/get-macro-phase-profile.js,
  // src/autocomposer/apply-macro-structure.js y src/autocomposer/step-energy-build-bar.js
  // respectivamente. Esos archivos cargan DESPUÉS de este (ver index.html) y por la regla de
  // "una sola definición global" PISAban las copias que vivían aquí — eran código muerto
  // (nunca se ejecutaban) que había quedado tras la migración. Se eliminaron 2026-07-01 junto
  // con GENRE_SONG_FORM/resolveAutoSongForm (solo los usaba la copia muerta). La fuente viva de
  // esas tres funciones es ahora exclusivamente src/autocomposer/.

  // ============================================
  // START ENERGY BUILD
  // Inicia un build de energía gradual
  // ============================================

  function startAutoComposerEnergyBuild(targetEnergy, bars = 8) {
    const state = window.state || {};
    const clampFn = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));

    state.autoComposerEnergyBuildActive = true;
    state.autoComposerEnergyBuildStart = clampFn(Number(state.autoComposerEnergy) || 0.58, 0, 1);
    state.autoComposerEnergyBuildTarget = clampFn(Number(targetEnergy) || 0.9, 0, 1);
    state.autoComposerEnergyBuildBarsTotal = Math.max(1, Number(bars) || 8);
    state.autoComposerEnergyBuildBarsLeft = state.autoComposerEnergyBuildBarsTotal;

    safeCall(window.refreshAutoComposerStatus, `building to ${Math.round(state.autoComposerEnergyBuildTarget * 100)}%`);
  }

  // ============================================
  // GET MACRO STRUCTURE STATUS
  // Devuelve el estado actual de la estructura macro
  // ============================================

  function getMacroStructureStatus() {
    const state = window.state || {};

    return {
      enabled: state.autoComposerMacroEnabled !== false,
      phase: state.autoComposerMacroPhase || "intro",
      progress: Number(state.autoComposerMacroProgress) || 0,
      songForm: state.autoComposerSongForm || "auto",
      energyBuild: {
        active: Boolean(state.autoComposerEnergyBuildActive),
        barsLeft: Number(state.autoComposerEnergyBuildBarsLeft) || 0,
        target: Number(state.autoComposerEnergyBuildTarget) || 0,
      },
    };
  }

  // ============================================
  // EXPORTACION
  // ============================================

  const MacroStructureModule = {
    getAutoComposerMacroTotalBars,
    startAutoComposerEnergyBuild,
    getMacroStructureStatus,
    AUTO_DJ_MACRO_HARMONY_BY_PHASE,
  };

  // Export interno
  window._autoDjMacroStructure = MacroStructureModule;
  // Fuente unica de la global: app.js la referencia desde aqui (antes habia un literal duplicado en app.js).
  window.AUTO_DJ_MACRO_HARMONY_BY_PHASE = AUTO_DJ_MACRO_HARMONY_BY_PHASE;

  // Exports publicos
  window.getAutoComposerMacroTotalBars = getAutoComposerMacroTotalBars;
  window.startAutoComposerEnergyBuild = startAutoComposerEnergyBuild;
  window.getMacroStructureStatus = getMacroStructureStatus;

  console.log('[AutoDjMacroStructure] Modulo cargado');

})();
