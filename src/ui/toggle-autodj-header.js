/**
 * AUTO-MIGRATED: toggleAutoDjFromHeader (Fase 3)
 */
(function() {
  'use strict';

  function toggleAutoDjFromHeader() {
    const wasEnabled = state.autoComposerEnabled;
    setAutoComposerEnabled(!wasEnabled);
  
    // Actualizar status
    refreshAutoComposerStatus(state.autoComposerEnabled ? "activo desde header" : "detenido");
  
    // Abrir panel de Auto DJ si se activa
    if (state.autoComposerEnabled) {
      // Navegación unificada: abrir panel Auto DJ en el layout actual.
      revealAutoDjSection();
  
      // Scroll al panel de Auto DJ
      setTimeout(() => {
        const panelElement = document.querySelector('[data-panel="autodj"]')
          || document.getElementById("autoComposerToggleBtn")?.closest(".workspace-panel")
          || document.querySelector(".autodj-panel")
          || document.getElementById("autoComposerGenre")?.closest(".workspace-panel");
  
        if (panelElement) {
          panelElement.scrollIntoView({ behavior: "smooth", block: "start" });
          // Efecto visual de highlight
          panelElement.style.transition = "box-shadow 0.3s ease";
          panelElement.style.boxShadow = "0 0 20px rgba(217, 70, 239, 0.6), inset 0 0 10px rgba(139, 92, 246, 0.3)";
          setTimeout(() => {
            panelElement.style.boxShadow = "";
          }, 1500);
        }
      }, 100);
    }
  }

  window.toggleAutoDjFromHeader = toggleAutoDjFromHeader;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] toggleAutoDjFromHeader cargado');
})();
