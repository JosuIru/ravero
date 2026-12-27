/**
 * ============================================================================
 *  ARRANGEMENT — CLIP RESIZE
 * ============================================================================
 *  Maneja el arrastre del borde de un clip (izquierdo o derecho) para cambiar
 *  su duración y/o posición.
 *
 *  REGRESSION: esta función fue eliminada accidentalmente en el refactor
 *  3d25ebd ("extraer listeners del Arrangement Panel a módulo dedicado").
 *  `ui-tracks.js:366` seguía llamando a `window.startClipResize` pero la
 *  función no se migró a ningún sitio. Este módulo la restaura.
 * ============================================================================
 */

(function() {
  'use strict';

  const safeCall = window.safeCall || ((fn, ...args) => (typeof fn === "function" ? fn(...args) : undefined));

  /**
   * Inicia resize interactivo de un clip por arrastre de sus bordes.
   * @param {string} clipId         id del clip a redimensionar
   * @param {"left"|"right"} side   lado del handle arrastrado
   * @param {MouseEvent} mouseDownEvent  evento inicial (da clientX de referencia)
   * @param {number} barWidth       ancho visual de un bar en px
   */
  function startClipResize(clipId, side, mouseDownEvent, barWidth) {
    const arrangementState = window.arrangementState;
    const ArrangementRenderCache = window.ArrangementRenderCache;
    const getClipByIdFn = window.getClipById;

    if (!arrangementState || typeof getClipByIdFn !== "function") return;

    const clip = getClipByIdFn(clipId);
    if (!clip) return;

    const clipElement = ArrangementRenderCache?.clipElements?.get?.(clipId) || null;

    const startX = mouseDownEvent.clientX;
    const originalStartBar = clip.startBar;
    const originalDuration = clip.durationBars;
    const snapValue = arrangementState.snapValue || 0.25;

    // Overlay full-viewport para capturar mouse aunque salga del clip
    const overlay = document.createElement("div");
    overlay.style.cssText = "position: fixed; top: 0; left: 0; right: 0; bottom: 0; z-index: 9999; cursor: ew-resize;";
    document.body.appendChild(overlay);

    let renderRafId = 0;
    let renderPending = false;

    const scheduleClipResizePreview = () => {
      renderPending = true;
      if (renderRafId) return;
      renderRafId = requestAnimationFrame(() => {
        renderRafId = 0;
        if (!renderPending) return;
        renderPending = false;
        if (clipElement) {
          clipElement.style.left = `${clip.startBar * barWidth}px`;
          clipElement.style.width = `${clip.durationBars * barWidth - 2}px`;
        } else {
          safeCall(window.updateArrangementTracks);
        }
      });
    };

    const onMouseMove = (moveEvent) => {
      const deltaX = moveEvent.clientX - startX;
      const deltaBars = Math.round(deltaX / barWidth / snapValue) * snapValue;

      if (side === "right") {
        // Resize derecha: cambia duración, startBar intacto
        const newDuration = Math.max(1, originalDuration + deltaBars);
        const maxDuration = Math.max(1, (arrangementState.length || 64) - clip.startBar);
        clip.durationBars = Math.min(newDuration, maxDuration);
      } else {
        // Resize izquierda: cambia startBar Y duración
        const newStartBar = Math.max(0, originalStartBar + deltaBars);
        const startDelta = newStartBar - originalStartBar;
        const newDuration = originalDuration - startDelta;
        if (newDuration >= 1 && newStartBar >= 0) {
          clip.startBar = newStartBar;
          clip.durationBars = newDuration;
        }
      }

      scheduleClipResizePreview();
    };

    // Throttle a ~60fps para no saturar el event loop
    const throttle = window.createThrottledHandler ||
                     ((fn) => fn);  // fallback sin throttle
    const throttledMouseMove = throttle(onMouseMove, 16);

    const onMouseUp = () => {
      if (overlay.parentNode) overlay.remove();
      document.removeEventListener("mousemove", throttledMouseMove);
      document.removeEventListener("mouseup", onMouseUp);

      if (renderRafId) {
        cancelAnimationFrame(renderRafId);
        renderRafId = 0;
      }
      if (renderPending) {
        renderPending = false;
        if (clipElement && typeof window.updateClipElementProperties === "function") {
          window.updateClipElementProperties(clipElement, clip, barWidth);
        } else {
          safeCall(window.updateArrangementTracks);
        }
      }

      safeCall(window.updateClipInIndex, clip, originalStartBar, originalDuration);
      safeCall(window.notifyArrangementClipMutation, { trackId: clip.trackId || null });
      safeCall(window.saveArrangementToStorage);
      safeCall(window.updateArrangementUI);
    };

    document.addEventListener("mousemove", throttledMouseMove);
    document.addEventListener("mouseup", onMouseUp);
  }

  // Exportar a window para que ui-tracks.js:366 pueda usarlo
  window.startClipResize = startClipResize;

  console.log('[ArrangementClipResize] Modulo cargado (restaurado tras regresión 3d25ebd)');

})();
