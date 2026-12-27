/**
 * AUTO-MIGRATED: syncTrackMixUiImmediate (Fase 3)
 */
(function() {
  'use strict';

  function syncTrackMixUiImmediate(trackId, { volume, pan }) {
    // Usar caché de sliders de arrangement
    const sliders = getTrackSliders(trackId);
    if (sliders) {
      const nextVol = String(volume);
      for (const slider of sliders.volumeSliders) {
        if (slider.value !== nextVol) slider.value = nextVol;
        slider.setAttribute("aria-valuenow", nextVol);
        const wrap = slider.closest(".track-slider-wrap");
        if (wrap) wrap.title = `Volumen: ${Math.round(volume * 100)}%`;
      }
  
      const nextPan = String(pan);
      for (const slider of sliders.panSliders) {
        if (slider.value !== nextPan) slider.value = nextPan;
        slider.setAttribute("aria-valuenow", nextPan);
        const wrap = slider.closest(".track-slider-wrap");
        if (wrap) wrap.title = `Pan: ${pan > 0 ? "R" : pan < 0 ? "L" : "C"}${Math.abs(Math.round(pan * 100))}`;
      }
    }
  
    // Usar caché del mixer panel
    const els = getChannelElements(trackId);
    if (els && els.panel) {
      if (els.vol) {
        const nextVol = String(volume);
        if (els.vol.value !== nextVol) els.vol.value = nextVol;
        els.vol.setAttribute("aria-valuenow", nextVol);
      }
      if (els.pan) {
        const nextPan = String(pan);
        if (els.pan.value !== nextPan) els.pan.value = nextPan;
        els.pan.setAttribute("aria-valuenow", nextPan);
      }
      refreshChannelCompactSummary(trackId);
    }
  }

  window.syncTrackMixUiImmediate = syncTrackMixUiImmediate;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] syncTrackMixUiImmediate cargado');
})();
