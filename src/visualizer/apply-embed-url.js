/**
 * AUTO-MIGRATED: applyVisualizerEmbedUrl (Fase 3)
 */
(function() {
  'use strict';

  function applyVisualizerEmbedUrl(rawUrl) {
    const embed = normalizeVisualizerEmbedUrl(rawUrl);
    if (!embed) return false;
    const layer = document.getElementById("vizEmbedLayer");
    const frame = document.getElementById("vizEmbedFrame");
    if (!layer || !frame) return false;
    if (visualizerState.embedLoadTimer) {
      TimerRegistry.clear(visualizerState.embedLoadTimer);
      visualizerState.embedLoadTimer = null;
    }
    updateVisualizerEmbedStatus("cargando...");
    frame.onload = () => {
      updateVisualizerEmbedStatus(`activo (${embed.type})`);
      if (visualizerState.embedLoadTimer) {
        TimerRegistry.clear(visualizerState.embedLoadTimer);
        visualizerState.embedLoadTimer = null;
      }
    };
    frame.onerror = () => {
      updateVisualizerEmbedStatus("bloqueado o no disponible (usa Abrir Embed)");
    };
    frame.src = embed.src;
    layer.hidden = false;
    layer.style.opacity = String(clamp(visualizerState.bgMix * 1.25, 0.1, 1));
    visualizerState.embedUrl = rawUrl;
    visualizerState.embedType = embed.type;
    visualizerState.embedLoadTimer = TimerRegistry.setTimeout(() => {
      updateVisualizerEmbedStatus("sin respuesta (posible bloqueo, usa Abrir Embed)");
      visualizerState.embedLoadTimer = null;
    }, 7000, "visualizer");
    return true;
  }

  window.applyVisualizerEmbedUrl = applyVisualizerEmbedUrl;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyVisualizerEmbedUrl cargado');
})();
