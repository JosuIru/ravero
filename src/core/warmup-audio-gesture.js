/**
 * AUTO-MIGRATED: warmupAudioFromUserGesture (Fase 3)
 */
(function() {
  'use strict';

  function warmupAudioFromUserGesture() {
    if (audioUnlockInFlight) return;
    audioUserInteracted = true;
    audioUnlockInFlight = true;
    const warmupStart = performance.now();
    const wasNew = !audioCtx;
    if (!audioCtx) {
      createAudioGraph();
      attachChannelControls();
      perfLog("AudioWarmup",` AudioGraph creado en ${(performance.now() - warmupStart).toFixed(1)}ms`);
    }
    if (audioCtx?.state === "suspended") {
      audioCtx.resume().then(() => {
        perfLog("AudioWarmup",` AudioContext resumed en ${(performance.now() - warmupStart).toFixed(1)}ms`);
      }).catch((e) => {
        console.debug('[AudioWarmup] Resume falló (esperado en algunos navegadores):', e.message);
      });
    }
    // Pre-cargar transport worklet si aún no está listo
    if (USE_TRANSPORT_WORKLET && audioCtx && !transportWorkletReady && !transportWorkletLoading) {
      initTransportWorklet().then((ready) => {
        if (ready) {
          perfLog("AudioWarmup",` Transport worklet listo en ${(performance.now() - warmupStart).toFixed(1)}ms`);
        }
      }).catch((e) => {
        console.debug('[AudioWarmup] Transport worklet no disponible:', e.message);
      });
    }
    // Inicializar visualizer ahora que hay AudioContext
    if (wasNew && typeof initVisualizer === "function") {
      try { initVisualizer(); } catch (e) {
        console.warn('[AudioUnlock] Error al inicializar visualizer:', e.message);
      }
    }
    setTimeout(() => {
      audioUnlockInFlight = false;
    }, 0);
  }

  window.warmupAudioFromUserGesture = warmupAudioFromUserGesture;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] warmupAudioFromUserGesture cargado');
})();
