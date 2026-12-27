/**
 * AUTO-MIGRATED: loadUiTierPreference (Fase 3)
 */
(function() {
  'use strict';

  function loadUiTierPreference() {
    try {
      const migrationKey = "ngmixer_ui_tier_migrated_essential_v1";
      if (localStorage.getItem(migrationKey) !== "1") {
        state.uiTier = "essential";
        localStorage.setItem("ngmixer_ui_tier", "essential");
        localStorage.setItem(migrationKey, "1");
        return;
      }
      const savedTier = localStorage.getItem("ngmixer_ui_tier");
      if (savedTier && UI_TIER_ORDER.hasOwnProperty(savedTier)) {
        state.uiTier = savedTier;
      }
    } catch (storageError) {
      console.warn("[UITier] Error cargando preferencia:", storageError);
    }
  }

  window.loadUiTierPreference = loadUiTierPreference;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] loadUiTierPreference cargado');
})();
