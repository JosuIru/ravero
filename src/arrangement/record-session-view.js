/**
 * AUTO-MIGRATED: recordSessionViewToArrangement (Fase 3)
 */
(function() {
  'use strict';

  function recordSessionViewToArrangement(startBar, durationBars = 4) {
    if (!sessionViewInstance) {
      showToast('Session View no está inicializado', { severity: 'warning' });
      return;
    }
  
    // Obtener clips activos de Session View
    let activeClips = [];
    if (typeof sessionViewInstance.getActiveClips === 'function') {
      activeClips = sessionViewInstance.getActiveClips();
    } else if (typeof sessionViewInstance.getCurrentScene === 'function') {
      const currentScene = sessionViewInstance.getCurrentScene();
      activeClips = currentScene?.clips || [];
    }
  
    if (activeClips.length === 0) {
      showToast('No hay clips activos en Session View', { severity: 'warning' });
      return;
    }
  
    let clipsCreated = 0;
    activeClips.forEach(clipData => {
      const { trackId, pattern, name } = clipData;
      const nextPatternSlot = Array.isArray(state.patternBank?.[trackId]) ? state.patternBank[trackId].length + 1 : 1;
  
      const patternId = appendPatternEntry(trackId, {
        name: name || `Session Rec ${nextPatternSlot}`,
        steps: pattern || [],
      });
  
      // Crear clip
      const newClip = addClip(trackId, patternId, startBar, durationBars);
      if (newClip) {
        newClip.source = 'sessionViewRecord';
        clipsCreated++;
      }
    });
  
    if (clipsCreated > 0) {
      updateArrangementUI();
      showToast(`${clipsCreated} clips grabados desde Session View`, { severity: 'success' });
    }
  }

  window.recordSessionViewToArrangement = recordSessionViewToArrangement;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] recordSessionViewToArrangement cargado');
})();
