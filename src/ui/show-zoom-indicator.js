/**
 * AUTO-MIGRATED: showZoomIndicator (Fase 3)
 */
(function() {
  'use strict';

  function showZoomIndicator(zoomPercent) {
    let indicator = document.querySelector(".zoom-indicator");
  
    if (!indicator) {
      indicator = document.createElement("div");
      indicator.className = "zoom-indicator";
      document.body.appendChild(indicator);
    }
  
    indicator.textContent = `Zoom: ${zoomPercent}%`;
    indicator.classList.add("visible");
  
    clearTimeout(indicator._hideTimeout);
    indicator._hideTimeout = setTimeout(() => {
      indicator.classList.remove("visible");
    }, 1000);
  }

  window.showZoomIndicator = showZoomIndicator;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] showZoomIndicator cargado');
})();
