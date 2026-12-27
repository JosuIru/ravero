/**
 * AUTO-MIGRATED: scheduleAudioContextIdleSuspend (Fase 3)
 */
(function() {
  'use strict';

  function scheduleAudioContextIdleSuspend() {
    cancelAudioContextIdleSuspendTimer();
    if (!audioCtx) return;
    if (audioCtx.state !== "running") return;
    if (shouldKeepAudioContextAwake()) return;
    audioContextAutoSuspendTimerId = TimerRegistry.setTimeout(() => {
      audioContextAutoSuspendTimerId = null;
      if (!audioCtx || audioCtx.state !== "running") return;
      if (shouldKeepAudioContextAwake()) return;
      audioCtx.suspend().catch((e) => {
        console.debug('[AudioCtx] Suspend ignorado:', e.message);
      });
    }, AUDIO_CTX_IDLE_SUSPEND_MS, "audio");
  }

  window.scheduleAudioContextIdleSuspend = scheduleAudioContextIdleSuspend;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] scheduleAudioContextIdleSuspend cargado');
})();
