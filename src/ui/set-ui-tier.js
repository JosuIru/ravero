/**
 * AUTO-MIGRATED: setUiTier (Fase 3)
 */
(function() {
  'use strict';

  function setUiTier(tier, persist = true) {
    if (!UI_TIER_ORDER.hasOwnProperty(tier)) return;
    const previousTier = state.uiTier;
    state.uiTier = tier;
  
    // Actualizar clases del body
    document.body.classList.remove("ui-tier-essential", "ui-tier-advanced", "ui-tier-pro");
    document.body.classList.add(`ui-tier-${tier}`);
  
    // Actualizar el selector de tier en topbar
    updateUiTierSelector();
  
    // Refrescar paneles y secciones que dependen del tier
    applyWorkspaceUiState();
  
    // Guardar preferencia
    if (persist) {
      try {
        localStorage.setItem("ngmixer_ui_tier", tier);
      } catch (storageError) {
        console.warn("[UITier] Error guardando preferencia:", storageError);
      }
    }
  
    console.log(`[UITier] Cambiado de ${previousTier} a ${tier}`);
  }

  window.setUiTier = setUiTier;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] setUiTier cargado');
})();
