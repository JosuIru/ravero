/**
 * AUTO-MIGRATED: syncTrackMixUi (Fase 3)
 */
(function() {
  'use strict';

  function syncTrackMixUi(trackId, options = {}) {
    if (document.body && document.body.classList.contains('sm-active')) return;   // bajo Ravero la mesa no se ve: no se pinta (11-03)
    const volume = clamp(Number(options.volume ?? state.channels?.[trackId]?.volume ?? 0.8), 0, 1);
    const pan = clamp(Number(options.pan ?? state.channels?.[trackId]?.pan ?? 0), -1, 1);
  
    // Agrupar actualizaciones con RAF
    trackMixUiPending.set(trackId, { volume, pan });
    if (trackMixUiRafId) return;
    trackMixUiRafId = requestAnimationFrame(() => {
      trackMixUiRafId = null;
      for (const [tid, vals] of trackMixUiPending) {
        syncTrackMixUiImmediate(tid, vals);
      }
      trackMixUiPending.clear();
    });
  }

  window.syncTrackMixUi = syncTrackMixUi;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] syncTrackMixUi cargado');
})();
