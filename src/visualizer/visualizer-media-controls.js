/**
 * Controles de media del visualizador (imagen/vídeo/embed: zoom, paneo, velocidad,
 * trim, opacidad, estado) y parada del loop. Migrado del monolito app.js (lote 50).
 *
 * Dependencias globales que permanecen en app.js o ya viven en src/:
 *   - visualizerState (var top-level de app.js), clamp, TimerRegistry.
 *   - clearVisualizerMedia (src/visualizer/clear-media.js),
 *     applyVisualizerVideoSettings (src/visualizer/apply-video-settings.js).
 */
(function () {
  "use strict";

  function releaseVisualizerMediaUrl(key) {
    const url = visualizerState[key];
    if (!url) return;
    URL.revokeObjectURL(url);
    visualizerState[key] = "";
  }

  function clearVisualizerEmbedUrl() {
    const layer = document.getElementById("vizEmbedLayer");
    const frame = document.getElementById("vizEmbedFrame");
    if (visualizerState.embedLoadTimer) {
      TimerRegistry.clear(visualizerState.embedLoadTimer);
      visualizerState.embedLoadTimer = null;
    }
    if (frame) frame.src = "";
    if (layer) layer.hidden = true;
    visualizerState.embedUrl = "";
    visualizerState.embedType = "none";
    updateVisualizerEmbedStatus("inactivo");
  }

  function refreshVisualizerEmbedLayerOpacity() {
    const layer = document.getElementById("vizEmbedLayer");
    if (!layer || layer.hidden) return;
    layer.style.opacity = String(clamp(visualizerState.bgMix * 1.25, 0.1, 1));
  }

  function updateVisualizerEmbedStatus(message) {
    const el = document.getElementById("vizEmbedStatus");
    if (!el) return;
    el.textContent = `Embed: ${message}`;
  }

  function setVisualizerImageFile(file) {
    if (!file) return;
    clearVisualizerMedia();                              // bumpea __mediaLoadToken
    const url = URL.createObjectURL(file);
    const img = new Image();
    const loadToken = visualizerState.__mediaLoadToken;  // token de ESTA carga
    img.onload = () => {
      // Si la media cambió mientras cargaba (otro setImage/clear), descartar y revocar.
      if (loadToken !== visualizerState.__mediaLoadToken) { URL.revokeObjectURL(url); return; }
      visualizerState.bgImage = img;
      visualizerState.mediaImageUrl = url;
    };
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
  }

  function updateVisualizerMediaZoomLabel() {
    const label = document.getElementById("vizMediaZoomLabel");
    if (!label) return;
    label.textContent = `${visualizerState.mediaZoom.toFixed(2)}x`;
  }

  function setVisualizerMediaZoom(value) {
    visualizerState.mediaZoom = clamp(Number(value) || visualizerState.mediaZoom || 1, 0.6, 2);
    const control = document.getElementById("vizMediaZoomRange");
    if (control) control.value = String(visualizerState.mediaZoom);
    updateVisualizerMediaZoomLabel();
  }

  function updateVisualizerMediaPanXLabel() {
    const label = document.getElementById("vizMediaPanXLabel");
    if (!label) return;
    label.textContent = `${Math.round((visualizerState.mediaPanX || 0) * 100)}%`;
  }

  function setVisualizerMediaPanX(value) {
    visualizerState.mediaPanX = clamp(Number(value) || 0, -1, 1);
    const control = document.getElementById("vizMediaPanXRange");
    if (control) control.value = String(visualizerState.mediaPanX);
    updateVisualizerMediaPanXLabel();
  }

  function updateVisualizerMediaPanYLabel() {
    const label = document.getElementById("vizMediaPanYLabel");
    if (!label) return;
    label.textContent = `${Math.round((visualizerState.mediaPanY || 0) * 100)}%`;
  }

  function setVisualizerMediaPanY(value) {
    visualizerState.mediaPanY = clamp(Number(value) || 0, -1, 1);
    const control = document.getElementById("vizMediaPanYRange");
    if (control) control.value = String(visualizerState.mediaPanY);
    updateVisualizerMediaPanYLabel();
  }

  function updateVisualizerVideoSpeedLabel() {
    const label = document.getElementById("vizVideoSpeedLabel");
    if (!label) return;
    label.textContent = `${visualizerState.videoSpeed.toFixed(2)}x`;
  }

  function setVisualizerVideoSpeed(value) {
    visualizerState.videoSpeed = clamp(Number(value) || visualizerState.videoSpeed || 1, 0.5, 2);
    const control = document.getElementById("vizVideoSpeedRange");
    if (control) control.value = String(visualizerState.videoSpeed);
    updateVisualizerVideoSpeedLabel();
    if (visualizerState.bgVideo) {
      visualizerState.bgVideo.playbackRate = visualizerState.videoSpeed;
      applyVisualizerVideoSettings(visualizerState.bgVideo);
    }
  }

  function updateVisualizerVideoTrimLabels() {
    const startLabel = document.getElementById("vizVideoTrimStartLabel");
    const endLabel = document.getElementById("vizVideoTrimEndLabel");
    if (startLabel) startLabel.textContent = `${Math.round((visualizerState.videoTrimStart || 0) * 100)}%`;
    if (endLabel) endLabel.textContent = `${Math.round((visualizerState.videoTrimEnd || 1) * 100)}%`;
  }

  function setVisualizerVideoTrimStart(value) {
    const next = clamp(Number(value) || 0, 0, Math.max(0, (visualizerState.videoTrimEnd || 1) - 0.05));
    visualizerState.videoTrimStart = next;
    if ((visualizerState.videoTrimEnd || 1) <= next) {
      visualizerState.videoTrimEnd = clamp(next + 0.05, 0, 1);
    }
    updateVisualizerVideoTrimLabels();
    const control = document.getElementById("vizVideoTrimStartRange");
    if (control) control.value = String(visualizerState.videoTrimStart);
    if (visualizerState.bgVideo) {
      applyVisualizerVideoSettings(visualizerState.bgVideo);
    }
  }

  function setVisualizerVideoTrimEnd(value) {
    const next = clamp(Number(value) || 1, Math.min((visualizerState.videoTrimStart || 0) + 0.05, 1), 1);
    visualizerState.videoTrimEnd = next;
    if ((visualizerState.videoTrimStart || 0) >= next) {
      visualizerState.videoTrimStart = clamp(next - 0.05, 0, 1);
    }
    updateVisualizerVideoTrimLabels();
    const control = document.getElementById("vizVideoTrimEndRange");
    if (control) control.value = String(visualizerState.videoTrimEnd);
    if (visualizerState.bgVideo) {
      applyVisualizerVideoSettings(visualizerState.bgVideo);
    }
  }

  function stopVisualizerLoop() {
    if (!globalThis.visualizerState) return;
    if (visualizerState.animationId) {
      cancelAnimationFrame(visualizerState.animationId);
      visualizerState.animationId = null;
    }
    if (visualizerState.sleepTimerId) {
      clearTimeout(visualizerState.sleepTimerId);
      visualizerState.sleepTimerId = null;
    }
    visualizerState.running = false;
  }

  window.releaseVisualizerMediaUrl = releaseVisualizerMediaUrl;
  window.clearVisualizerEmbedUrl = clearVisualizerEmbedUrl;
  window.refreshVisualizerEmbedLayerOpacity = refreshVisualizerEmbedLayerOpacity;
  window.updateVisualizerEmbedStatus = updateVisualizerEmbedStatus;
  window.setVisualizerImageFile = setVisualizerImageFile;
  window.updateVisualizerMediaZoomLabel = updateVisualizerMediaZoomLabel;
  window.setVisualizerMediaZoom = setVisualizerMediaZoom;
  window.updateVisualizerMediaPanXLabel = updateVisualizerMediaPanXLabel;
  window.setVisualizerMediaPanX = setVisualizerMediaPanX;
  window.updateVisualizerMediaPanYLabel = updateVisualizerMediaPanYLabel;
  window.setVisualizerMediaPanY = setVisualizerMediaPanY;
  window.updateVisualizerVideoSpeedLabel = updateVisualizerVideoSpeedLabel;
  window.setVisualizerVideoSpeed = setVisualizerVideoSpeed;
  window.updateVisualizerVideoTrimLabels = updateVisualizerVideoTrimLabels;
  window.setVisualizerVideoTrimStart = setVisualizerVideoTrimStart;
  window.setVisualizerVideoTrimEnd = setVisualizerVideoTrimEnd;
  window.stopVisualizerLoop = stopVisualizerLoop;
})();
