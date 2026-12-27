/**
 * AUTO-MIGRATED: armTransportStart (Fase 3)
 */
(function() {
  'use strict';

  function armTransportStart(startAt) {
    clearPendingTransportStartRetry();
    const armStart = performance.now();
  
    // Si el worklet está listo, usarlo inmediatamente
    if (hasWorkletTransport()) {
      transportStartRetryCount = 0;
      transportWorkletNode.port.postMessage({
        type: "start",
        startTime: startAt,
        absoluteStep: Math.max(0, Math.floor(Number(state.playbackStepCounter) || 0)),
        step: 0,
        bpm: state.bpm,
        lookAhead: state.scheduleAhead,
        steps: STEPS,
        stepsPerBeat: TRANSPORT_STEPS_PER_BEAT,
      });
      // Sincronizar swing/humanize con el género actual
      syncSwingToWorklet();
      perfLog("Play",` Transport worklet iniciado (${(performance.now() - armStart).toFixed(1)}ms)`);
      return;
    }
  
    // Si no hay soporte para audioWorklet, usar fallback inmediatamente
    if (!audioCtx?.audioWorklet) {
      startTransportSchedulerFallback(startAt);
      perfLog("Play",` Fallback scheduler (sin audioWorklet) (${(performance.now() - armStart).toFixed(1)}ms)`);
      return;
    }
  
    // OPTIMIZACIÓN: Usar fallback inmediatamente mientras el worklet carga
    // Esto elimina el retraso de 1.2s al iniciar
    if (!transportWorkletReady) {
      // Iniciar con fallback inmediatamente para respuesta rápida
      startTransportSchedulerFallback(startAt);
      perfLog("Play",` Fallback scheduler (worklet no listo) (${(performance.now() - armStart).toFixed(1)}ms)`);
  
      // Intentar cargar worklet en segundo plano para futuras reproducciones
      if (!transportWorkletLoading) {
        initTransportWorklet().catch((e) => {
          console.debug('[Play] Carga de transport worklet en background falló:', e.message);
        });
      }
      return;
    }
  
    // Fallback final (no debería llegar aquí normalmente)
    startTransportSchedulerFallback(startAt);
    perfLog("Play",` Fallback scheduler (final) (${(performance.now() - armStart).toFixed(1)}ms)`);
  }

  window.armTransportStart = armTransportStart;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] armTransportStart cargado');
})();
