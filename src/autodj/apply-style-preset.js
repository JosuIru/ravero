/**
 * AUTO-MIGRATED: applyStylePreset (Fase 3)
 */
(function() {
  'use strict';

  function applyStylePreset(styleKey, options) {
    const style = STYLE_PRESETS[styleKey];
    if (!style) return;
    const opts = options || {};

    // EL TEMPO ES DE LA CANCIÓN, NO DEL ESTILO (2026-10-22, lector tempo-de-la-cara en asiandub: la cara templo, la
    // meditativa, a 100 BPM, saltó a 145 en el pico y se quedó ahí). El AutoDJ rota de estilo en los límites de
    // frase a MITAD de canción, y el preset traía su BPM fijo (82-175, sin saber de género ni de cara). Cuando lo
    // pide la rotación (`conservarTempo`), el tempo sigue siendo el que puso la cara. Elegido a mano, el preset
    // manda entero, como siempre. Knob: window.ESTILO_CONSERVA_TEMPO = false → el BPM del preset.
    const conservarTempo = opts.conservarTempo === true && window.ESTILO_CONSERVA_TEMPO !== false
      && Number.isFinite(Number(state.bpm)) && Number(state.bpm) > 0;
    applyPreset({
      bpm: conservarTempo ? Number(state.bpm) : style.bpm,
      swing: style.swing,
      humanize: style.humanize,
      sidechain: style.sidechain,
      masterComp: style.masterComp,
      masterCeiling: style.masterCeiling,
      patterns: style.patterns,
      channels: style.channels,
      master: style.master,
      instrument: style.instrument,
    });

    // BUG "el botón de silenciar no funciona": el AutoDJ rota de estilo SOLO en cada
    // límite de frase (autodj-decision-engine) y eso llamaba aquí vaciando los mutes/solos
    // del usuario → sus pistas silenciadas volvían a sonar minutos después. Cuando lo
    // invoca el AutoDJ pasamos preserveUserMutes para NO pisar la intención del usuario;
    // solo se limpia cuando el preset lo elige el usuario explícitamente (empezar fresco).
    if (!opts.preserveUserMutes) {
      state.muted.clear();
      // El solo de ?solo= (escucha.html) se respeta: borrarlo dejaba medio segundo de mezcla entera hasta que el vigilante lo reponía.
      if (!(window.SoloPorUrl && window.SoloPorUrl.pistas.length)) state.soloed.clear();
    }
    state.currentStyleLabel = styleLabelFromKey(styleKey);
    applyAutoComposerGenreVoicing(state.autoComposerGenre, 1);
    TRACKS.forEach((track) => updateChannelButtonState(track));
    updateStatusStrip();
    refreshTutorialStepGate();
    refreshGuideChallenge();
  }

  window.applyStylePreset = applyStylePreset;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyStylePreset cargado');
})();
