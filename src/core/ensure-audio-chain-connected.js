/**
 * AUTO-MIGRATED: ensureAudioChainConnected (Fase 3)
 */
(function() {
  'use strict';

  function ensureAudioChainConnected() {
    if (!audioCtx || audioCtx.state !== 'running') return;
  
    try {
      // Reconectar drumSynthWorklet si existe
      if (drumSynthWorkletNode && drumsBus) {
        drumSynthWorkletNode.disconnect();
        drumSynthWorkletNode.connect(drumsBus);
      }
  
      // Asegurar cadena: drumsBus -> preGain -> [glue] -> limiter -> [presencia] -> masterBus
      // (glue y presencia son opcionales: si existen se respetan — sin esto, la
      // reconexión de emergencia se saltaba la presencia del kit y volvía el
      // "percusión que mide alta pero no se oye" en el altavoz).
      if (drumsBus && drumsBusPreGainNode && drumsBusLimiterNode && masterBus) {
        drumsBus.disconnect();
        drumsBus.connect(drumsBusPreGainNode);
        drumsBusPreGainNode.disconnect();
        const glueReconexion = (typeof drumsBusGlueNode !== "undefined" && drumsBusGlueNode) || null;
        if (glueReconexion) {
          try { glueReconexion.disconnect(); } catch (_e) { /* noop */ }
          drumsBusPreGainNode.connect(glueReconexion);
          glueReconexion.connect(drumsBusLimiterNode);
        } else {
          drumsBusPreGainNode.connect(drumsBusLimiterNode);
        }
        drumsBusLimiterNode.disconnect();
        if (window.drumsBusPresenceNode) {
          try { window.drumsBusPresenceNode.disconnect(); } catch (_e) { /* noop */ }
          drumsBusLimiterNode.connect(window.drumsBusPresenceNode);
          window.drumsBusPresenceNode.connect(masterBus);
        } else {
          drumsBusLimiterNode.connect(masterBus);
        }
      }
  
      // Asegurar la salida del máster. OJO REGRESIÓN CORREGIDA: esto reconstruía la cadena VIEJA
      // (masterOutputGain → destination directo), matando la topología real de create-audio-graph
      // (masterOutputGain → masterOutputSplit → finalOutputMerger → directMonitorGain → destination)
      // y los taps de mediaDestination (stream del modo coche → <audio> MUDO con pantalla apagada)
      // y meterCorrelationSplitter. Ahora repone la topología REAL si existe; la vieja solo de fallback.
      if (masterBus && masterOutputGain) {
        // No desconectamos masterBus completamente porque tiene otras conexiones
        masterOutputGain.disconnect();
        if (typeof masterOutputSplit !== 'undefined' && masterOutputSplit) {
          masterOutputGain.connect(masterOutputSplit);   // → finalOutputMerger → directMonitorGain → destination
        } else {
          masterOutputGain.connect(audioCtx.destination);   // grafo antiguo (sin split)
        }
        if (typeof mediaDestination !== 'undefined' && mediaDestination) {
          masterOutputGain.connect(mediaDestination);   // stream del modo coche (MediaSession)
        }
        // disconnect() borra TODAS las salidas, incluido el tap del MEDIDOR
        // (masterOutputGain → meterAnalyser, app.js init). Sin reconectarlo, el
        // medidor queda CIEGO (-120 dB) y los lazos que leen LUFS/peak (automix,
        // loudness, health) operan con datos muertos.
        if (typeof meterAnalyser !== 'undefined' && meterAnalyser) {
          masterOutputGain.connect(meterAnalyser);
        }
        if (typeof meterCorrelationSplitter !== 'undefined' && meterCorrelationSplitter) {
          masterOutputGain.connect(meterCorrelationSplitter);
        }
      }
    } catch (e) {
      console.debug('[Audio] Error reconectando cadena:', e.message);
    }
  }

  window.ensureAudioChainConnected = ensureAudioChainConnected;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] ensureAudioChainConnected cargado');
})();
