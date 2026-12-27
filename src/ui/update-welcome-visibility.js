/**
 * AUTO-MIGRATED: updateWelcomeVisibility (Fase 3)
 */
(function() {
  'use strict';

  function updateWelcomeVisibility() {
    try {
      const hasPatterns = Array.isArray(TRACKS) && TRACKS.some(track =>
        state?.patterns?.[track]?.some(step => step === 1 || step === true)
      );
      const hasArrangementContent = typeof arrangementState !== 'undefined' && arrangementState?.clips?.length > 0;
      const isPlaying = Boolean(state?.playing);
      const hasClipNotes = Array.isArray(state?.clipNotes) && state.clipNotes.some(note => note !== null);
  
      const hasActiveContent = hasPatterns || hasArrangementContent || isPlaying || hasClipNotes;
  
      if (hasActiveContent) {
        document.body.classList.add("has-active-content");
        hideWorkspaceWelcomePanel();
      } else {
        document.body.classList.remove("has-active-content");
      }
  
      // Marcar si el arrangement está visible y tiene contenido
      if (typeof arrangementState !== 'undefined' && (arrangementState?.enabled || hasArrangementContent)) {
        document.body.classList.add("arrangement-visible");
      } else {
        document.body.classList.remove("arrangement-visible");
      }
    } catch (e) {
      // Silenciar errores para no bloquear otras funcionalidades
      console.warn('[updateWelcomeVisibility] Error:', e.message);
    }
  }

  window.updateWelcomeVisibility = updateWelcomeVisibility;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] updateWelcomeVisibility cargado');
})();
