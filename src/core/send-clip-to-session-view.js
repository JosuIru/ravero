/**
 * AUTO-MIGRATED: sendClipToSessionView (Fase 3)
 */
(function() {
  'use strict';

  function sendClipToSessionView(clipId, sceneIndex = 0) {
    if (!sessionViewInstance) {
      showToast('Session View no está inicializado', { severity: 'warning' });
      return false;
    }
  
    const clip = getClipById(clipId);
    if (!clip) {
      showToast('Clip no encontrado', { severity: 'warning' });
      return false;
    }
  
    // Obtener el patrón del clip
    const pattern = state.patternBank?.[clip.trackId]?.[clip.patternId];
    if (!pattern) {
      showToast('Patrón no encontrado', { severity: 'warning' });
      return false;
    }
  
    // Añadir clip a Session View
    if (typeof sessionViewInstance.addClip === 'function') {
      sessionViewInstance.addClip(clip.trackId, sceneIndex, {
        id: clipId,
        pattern: pattern.steps || pattern,
        name: pattern.name || `Clip ${clipId}`,
        color: clip.color,
        duration: clip.durationBars * STEPS
      });
  
      showToast(`Clip enviado a Session View (escena ${sceneIndex + 1})`, { severity: 'success' });
      return true;
    }
  
    return false;
  }

  window.sendClipToSessionView = sendClipToSessionView;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] sendClipToSessionView cargado');
})();
