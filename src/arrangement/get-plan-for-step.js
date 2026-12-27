/**
 * AUTO-MIGRATED: getArrangementPlanForStep (Fase 3)
 */
(function() {
  'use strict';

  function getArrangementPlanForStep() {
    // FORMA POR SECCIONES (2026-09-11): la línea de secciones de la canción, ya del largo del ciclo y
    // cuadrada a frases. Lo de abajo (plan por forma escalado a compases impares) queda de respaldo.
    const lineaDeSecciones = window.FormaPorSecciones && window.FormaPorSecciones.planDeCancion();
    if (lineaDeSecciones) return lineaDeSecciones;
    let basePlan = ARRANGEMENT_PLAN_DEFAULT;
    let baseKey = "default";
    const form = AUTO_COMPOSER_VALID_SONG_FORM_IDS.has(state.autoComposerSongForm) ? state.autoComposerSongForm : "auto";
    if (form === "festival-edm") {
      basePlan = ARRANGEMENT_PLAN_DEFAULT;
      baseKey = "festival-edm";
    } else if (form === "deep-house-journey") {
      basePlan = ARRANGEMENT_PLAN_DEFAULT;
      baseKey = "deep-house";
    } else if (form === "cinematic-drop") {
      basePlan = ARRANGEMENT_PLAN_SYNTHWAVE_REAL64;
      baseKey = "cinematic-drop";
    } else if (form === "techno-peak-time") {
      basePlan = ARRANGEMENT_PLAN_DEFAULT;
      baseKey = "techno-peak-time";
    } else if (form === "lofi-tape") {
      basePlan = ARRANGEMENT_PLAN_DEFAULT;
      baseKey = "lofi-tape";
    } else if (form === "dnb-roller") {
      basePlan = ARRANGEMENT_PLAN_DRILL_REAL64;
      baseKey = "dnb-roller";
    } else if (form === "warmup-set") {
      basePlan = ARRANGEMENT_PLAN_DEFAULT;
      baseKey = "warmup-set";
    } else if (form === "prime-time-set") {
      basePlan = ARRANGEMENT_PLAN_DEFAULT;
      baseKey = "prime-time-set";
    } else if (form === "closing-set") {
      basePlan = ARRANGEMENT_PLAN_SYNTHWAVE_REAL64;
      baseKey = "closing-set";
    } else if (form === "rock-anthem") {
      basePlan = ARRANGEMENT_PLAN_ROCK_REAL64;
      baseKey = "rock64";
    } else if (form === "metal-breakdown") {
      basePlan = ARRANGEMENT_PLAN_METAL_REAL64;
      baseKey = "metal64";
    } else if (form === "pop-radio") {
      basePlan = ARRANGEMENT_PLAN_POP_REAL64;
      baseKey = "pop64";
    } else if (form === "ska-party") {
      basePlan = ARRANGEMENT_PLAN_SKA_REAL64;
      baseKey = "ska64";
    } else if (form === "reggae-roots") {
      basePlan = ARRANGEMENT_PLAN_REGGAE_REAL64;
      baseKey = "reggae64";
    } else if (form === "punk-fast") {
      basePlan = ARRANGEMENT_PLAN_PUNK_REAL64;
      baseKey = "punk64";
    } else if (form === "reggae-dub") {
      basePlan = ARRANGEMENT_PLAN_REGGAE_REAL64;
      baseKey = "reggae64";
    } else if (form === "arabic-journey") {
      // FIX: antes apuntaba a ARRANGEMENT_PLAN_DEEP_HOUSE_JOURNEY, variable que NO
      // existe → ReferenceError en CADA nota del scheduler con género arabic (el
      // AutoDJ se quedaba casi mudo, por eso "arabic sonaba bajo"). Como las demás
      // ramas journey (deep-house, festival-edm...), usa el plan DEFAULT.
      basePlan = ARRANGEMENT_PLAN_DEFAULT;
      baseKey = "arabic64";
    } else if (form === "classic") {
      const genrePlan = getAutoComposerGenreArrangementPlan(state.autoComposerGenre) || { plan: ARRANGEMENT_PLAN_ROCK_REAL64, key: "rock64" };
      basePlan = genrePlan.plan;
      baseKey = genrePlan.key;
    } else if (AUTO_COMPOSER_REAL_BAND_GENRES.has(state.autoComposerGenre)) {
      const genrePlan = getAutoComposerGenreArrangementPlan(state.autoComposerGenre) || { plan: ARRANGEMENT_PLAN_ROCK_REAL64, key: "rock64" };
      basePlan = genrePlan.plan;
      baseKey = genrePlan.key;
    } else if (form === "auto") {
      const genrePlan = getAutoComposerGenreArrangementPlan(state.autoComposerGenre);
      if (genrePlan) {
        basePlan = genrePlan.plan;
        baseKey = genrePlan.key;
      }
    }
    const normalizedLen = normalizeAutoComposerSongLengthBars(state.autoComposerSongLengthBars);
    if (normalizedLen === "auto") {
      if (state.autoComposerSongwriterMode !== false) {
        const dynamicBars = resolveAutoComposerLongFormBars(basePlan.totalBars, form, state.bpm);
        state.autoComposerLongFormBars = dynamicBars;
        return getScaledArrangementPlan(basePlan, `${baseKey}:lf`, dynamicBars);
      }
      return basePlan;
    }
    return getScaledArrangementPlan(basePlan, baseKey, normalizedLen);
  }

  window.getArrangementPlanForStep = getArrangementPlanForStep;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getArrangementPlanForStep cargado');
})();
