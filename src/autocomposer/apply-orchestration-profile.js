/**
 * AUTO-MIGRATED: applyOrchestrationProfile (Fase 3)
 */
(function() {
  'use strict';

  function applyOrchestrationProfile(sectionName, transitionBars = 2) {
    const profile = ORCHESTRATION_PROFILES[sectionName];
    if (!profile) {
      console.warn(`[Orchestration] Profile not found: ${sectionName}`);
      return;
    }
  
    const previousSection = orchestrationState.currentSection;
    orchestrationState.currentSection = sectionName;
  
    // INTEGRACIÓN: Aplicar variaciones de patrones según la sección
    if (typeof setSongSection === 'function') {
      setSongSection(sectionName);
    }
    orchestrationState.isTransitioning = true;
  
    const transitionDuration = (60 / state.bpm) * 4 * transitionBars;
    // state.audioContext NO existe en este repo (el contexto real es window.audioCtx):
    // startTime era siempre 0 → la rampa quedaba anclada en el pasado y cada cambio de
    // sección era un SALTO de volumen, no el fundido de 2 compases que declara la firma.
    const contextoAudio = (typeof audioCtx !== 'undefined' && audioCtx) || window.audioCtx || state.audioContext || null;
    const startTime = contextoAudio?.currentTime || 0;
  
    Object.entries(profile.tracks).forEach(([trackId, config]) => {
      const gainNode = state.trackGainNodes?.[trackId] || channels?.[trackId]?.gain || null;
      if (!gainNode) return;
  
      const currentVolume = gainNode.gain.value;
      const targetVolume = config.active ? config.volume : 0;
  
      // Calcular tiempo de fade
      const fadeTime = config.fadeIn || config.fadeOut || transitionBars;
      const fadeDuration = (60 / state.bpm) * 4 * fadeTime;
  
      // Aplicar transición suave
      gainNode.gain.cancelScheduledValues(startTime);
      gainNode.gain.setValueAtTime(currentVolume, startTime);
      gainNode.gain.linearRampToValueAtTime(targetVolume, startTime + fadeDuration);
  
      // Guardar estado
      orchestrationState.trackVolumes[trackId] = targetVolume;
  
      // Manejar progresión de hi-hat openness durante build
      if (trackId === 'hihat' && config.openProgression && state.hihatOpenness) {
        scheduleHihatOpenProgression(transitionBars);
      }
    });
  
    // Finalizar transición después del tiempo
    setTimeout(() => {
      orchestrationState.isTransitioning = false;
    }, transitionDuration * 1000);
  
    devLog("Orchestration", `Applied profile: ${sectionName} (${profile.description})`);
  }

  window.applyOrchestrationProfile = applyOrchestrationProfile;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyOrchestrationProfile cargado');
})();
