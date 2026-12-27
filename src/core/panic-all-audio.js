/**
 * AUTO-MIGRATED: panicAllAudio (Fase 3)
 */
(function() {
  'use strict';

  function panicAllAudio() {
    if (sceneRecallTimerId) {
      TimerRegistry.clear(sceneRecallTimerId);
      sceneRecallTimerId = null;
    }
    stop();
    stopAllInstrumentVoices();
    instrumentHeldRoots.clear();
    instrumentRootNotes.clear();
    stopArpTimer();
  
    if (thereminState.gainNode && audioCtx) {
      thereminState.gainNode.gain.setTargetAtTime(0, audioCtx.currentTime, 0.02);
    }
    if (sawBladeState.outputGain && audioCtx) {
      sawBladeState.outputGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.02);
    }
    if (sawBladeState.exciterGain && audioCtx) {
      sawBladeState.exciterGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.02);
    }
  
    stopSonifyDrone(true);
  
    if (Object.keys(channels).length > 0 && audioCtx) {
      const now = audioCtx.currentTime;
      TRACKS.forEach((track) => {
        const channel = channels[track];
        if (!channel?.sidechainGain) return;
        channel.sidechainGain.gain.cancelScheduledValues(now);
        channel.sidechainGain.gain.setValueAtTime(1, now);
      });
    }
    updateStatusStrip();
    updateReactorInfo("Panic ejecutado: audio detenido y voces limpiadas.");
  }

  window.panicAllAudio = panicAllAudio;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] panicAllAudio cargado');
})();
