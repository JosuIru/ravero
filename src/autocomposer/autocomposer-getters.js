/**
 * Getters de configuración del AutoComposer/sección. Migrados de app.js 2026-06-17
 * (desmontaje del monolito). Dependen de globals: state, clamp,
 * getArrangementContextForStep y constantes top-level (AUTO_DJ_DRUMMER_STYLES,
 * AUTO_COMPOSER_GENRE_PROFILES, AUTO_COMPOSER_STYLE_POOLS, SECTION_FX_PROFILES).
 */
(function() {
  'use strict';

  function getAutoComposerDrummerFeel01() {
    return clamp(Number(state.autoComposerDrummerFeel) || 0.62, 0, 1);
  }

  function getAutoComposerDrummerStyle(style = state.autoComposerDrummerStyle) {
    return AUTO_DJ_DRUMMER_STYLES.has(String(style || "")) ? String(style) : "human";
  }

  function getAutoComposerEnergy01() {
    return clamp(Number(state.autoComposerEnergy) || 0.58, 0, 1);
  }

  function getAutoComposerGenreProfile() {
    return AUTO_COMPOSER_GENRE_PROFILES[state.autoComposerGenre] || AUTO_COMPOSER_GENRE_PROFILES.mixed;
  }

  function getAutoComposerStylePool() {
    return AUTO_COMPOSER_STYLE_POOLS[state.autoComposerGenre] || AUTO_COMPOSER_STYLE_POOLS.mixed;
  }

  function getSectionFxProfile(section) {
    return SECTION_FX_PROFILES[section] || SECTION_FX_PROFILES.drop;
  }

  function getArrangementForStep(stepCounter) {
    return getArrangementContextForStep(stepCounter).section;
  }

  window.getAutoComposerDrummerFeel01 = getAutoComposerDrummerFeel01;
  window.getAutoComposerDrummerStyle = getAutoComposerDrummerStyle;
  window.getAutoComposerEnergy01 = getAutoComposerEnergy01;
  window.getAutoComposerGenreProfile = getAutoComposerGenreProfile;
  window.getAutoComposerStylePool = getAutoComposerStylePool;
  window.getSectionFxProfile = getSectionFxProfile;
  window.getArrangementForStep = getArrangementForStep;
})();
