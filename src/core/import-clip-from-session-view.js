/**
 * AUTO-MIGRATED: importClipFromSessionView (Fase 3)
 */
(function() {
  'use strict';

  function importClipFromSessionView(trackId, sceneIndex, targetBar) {
    if (!sessionViewInstance) {
      showToast('Session View no está inicializado', { severity: 'warning' });
      return false;
    }
  
    // Obtener clip de Session View
    let sessionClip = null;
    if (typeof sessionViewInstance.getClip === 'function') {
      sessionClip = sessionViewInstance.getClip(trackId, sceneIndex);
    }
  
    if (!sessionClip) {
      showToast('No hay clip en esa posición de Session View', { severity: 'warning' });
      return false;
    }
  
    const patternId = appendPatternEntry(trackId, {
      name: sessionClip.name || `Session ${sceneIndex + 1}`,
      steps: sessionClip.pattern || [],
    });
  
    // Crear clip en el arrangement
    const durationBars = Math.ceil((sessionClip.duration || STEPS) / STEPS);
    const newClip = addClip(trackId, patternId, targetBar, durationBars);
  
    if (newClip) {
      newClip.source = 'sessionView';
      newClip.sceneIndex = sceneIndex;
      showToast(`Clip importado desde Session View a bar ${targetBar + 1}`, { severity: 'success' });
      return true;
    }
  
    return false;
  }

  window.importClipFromSessionView = importClipFromSessionView;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] importClipFromSessionView cargado');
})();
