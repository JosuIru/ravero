/**
 * ============================================================================
 * ARRANGEMENT KEYBOARD SHORTCUTS MODULE
 * Atajos de teclado para el arrangement
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // SELECT ADJACENT CLIP
  // ============================================

  function selectAdjacentClip(direction = 1) {
    const arrangementState = window._arrangementState?.arrangementState;
    if (!arrangementState?.clips?.length) return;

    const currentClipId = arrangementState.selectedClipId;

    if (!currentClipId) {
      const firstClip = arrangementState.clips[0];
      if (firstClip) {
        safeCall(window.selectClip, firstClip.id);
      }
      return;
    }

    const sortedClips = [...arrangementState.clips].sort((a, b) => {
      if (a.trackId !== b.trackId) return a.trackId.localeCompare(b.trackId);
      return a.startBar - b.startBar;
    });

    const currentIndex = sortedClips.findIndex(c => c.id === currentClipId);
    if (currentIndex === -1) return;

    const nextIndex = currentIndex + direction;
    if (nextIndex >= 0 && nextIndex < sortedClips.length) {
      safeCall(window.selectClip, sortedClips[nextIndex].id);
    }
  }

  // ============================================
  // SET ARRANGEMENT ZOOM
  // ============================================

  function setArrangementZoom(zoomLevel) {
    const arrangementState = window._arrangementState?.arrangementState;
    if (!arrangementState) return;

    arrangementState.zoomLevel = Math.max(0.25, Math.min(4, zoomLevel));
    safeCall(window.updateArrangementUI);
    // El control de zoom de la línea de tiempo (TimelineZoom) refleja este valor, no lo duplica.
    if (typeof timelineZoomSystem !== "undefined" && timelineZoomSystem
        && typeof timelineZoomSystem.sincronizarHorizontal === "function") {
      timelineZoomSystem.sincronizarHorizontal(arrangementState.zoomLevel);
    }
  }

  // ============================================
  // SETUP ARRANGEMENT KEYBOARD SHORTCUTS
  // ============================================

  function setupArrangementKeyboardShortcuts() {
    document.addEventListener("keydown", (event) => {
      const arrangementState = window._arrangementState?.arrangementState;
      if (!arrangementState) return;

      // Solo procesar si el arrangement está visible
      const arrangementPanel = document.getElementById("arrangementContent");
      if (!arrangementPanel || arrangementPanel.offsetParent === null) return;

      // Ignorar si estamos en un input
      if (event.target.tagName === "INPUT" || event.target.tagName === "TEXTAREA") return;

      const key = event.key.toLowerCase();
      const ctrlOrCmd = event.ctrlKey || event.metaKey;

      // Copiar: Ctrl+C
      if (ctrlOrCmd && key === "c" && !event.shiftKey) {
        event.preventDefault();
        safeCall(window.copySelectedClip);
        return;
      }

      // Pegar: Ctrl+V
      if (ctrlOrCmd && key === "v" && !event.shiftKey) {
        event.preventDefault();
        safeCall(window.pasteClip);
        return;
      }

      // Cortar: Ctrl+X
      if (ctrlOrCmd && key === "x" && !event.shiftKey) {
        event.preventDefault();
        safeCall(window.cutSelectedClip);
        return;
      }

      // Duplicar: Ctrl+D
      if (ctrlOrCmd && key === "d" && !event.shiftKey) {
        event.preventDefault();
        if (arrangementState.selectedClipIds?.length > 1) {
          safeCall(window.duplicateSelectedClips);
        } else if (arrangementState.selectedClipId) {
          safeCall(window.duplicateClip, arrangementState.selectedClipId);
        }
        return;
      }

      // Seleccionar todo: Ctrl+A
      if (ctrlOrCmd && key === "a" && !event.shiftKey) {
        event.preventDefault();
        safeCall(window.selectAllClips);
        return;
      }

      // Eliminar: Delete o Backspace
      if ((key === "delete" || key === "backspace") && !ctrlOrCmd) {
        event.preventDefault();
        if (arrangementState.selectedClipIds?.length > 1) {
          safeCall(window.deleteSelectedClips);
        } else {
          safeCall(window.deleteSelectedClip);
        }
        return;
      }

      // Mute/Unmute selección: M
      if (key === "m" && !ctrlOrCmd) {
        if (arrangementState.selectedClipIds?.length > 0 || arrangementState.selectedClipId) {
          event.preventDefault();
          safeCall(window.toggleMuteSelectedClips);
        }
        return;
      }

      // Mover selección con Shift+Flechas
      if (event.shiftKey && key === "arrowright") {
        event.preventDefault();
        safeCall(window.moveSelectedClips, 1);
        return;
      }

      if (event.shiftKey && key === "arrowleft") {
        event.preventDefault();
        safeCall(window.moveSelectedClips, -1);
        return;
      }

      // Escape: deseleccionar
      if (key === "escape") {
        event.preventDefault();
        safeCall(window.deselectAllClips);
        return;
      }

      // Navegación con flechas
      if (key === "arrowright" && !ctrlOrCmd && !event.shiftKey) {
        event.preventDefault();
        selectAdjacentClip(1);
        return;
      }

      if (key === "arrowleft" && !ctrlOrCmd && !event.shiftKey) {
        event.preventDefault();
        selectAdjacentClip(-1);
        return;
      }

      // Zoom: + y -
      if (key === "+" || key === "=") {
        event.preventDefault();
        setArrangementZoom(arrangementState.zoomLevel * 1.25);
        return;
      }

      if (key === "-" && !ctrlOrCmd) {
        event.preventDefault();
        setArrangementZoom(arrangementState.zoomLevel / 1.25);
        return;
      }

      // Espacio: Play/Pause
      if (key === " " && !ctrlOrCmd) {
        event.preventDefault();
        safeCall(window.togglePlay);
        return;
      }

      // Enter: Abrir editor del clip seleccionado
      if (key === "enter" && arrangementState.selectedClipId) {
        event.preventDefault();
        const clip = safeCall(window.getClipById, arrangementState.selectedClipId);
        if (clip) safeCall(window.openClipPatternEditor, clip);
        return;
      }

      // L: Toggle loop
      if (key === "l" && !ctrlOrCmd) {
        event.preventDefault();
        safeCall(window.setArrangementLoop, arrangementState.loopStart, arrangementState.loopEnd, !arrangementState.loopEnabled);
        return;
      }
    });
  }

  // ============================================
  // AUTO-INIT
  // ============================================

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", setupArrangementKeyboardShortcuts);
  } else {
    setupArrangementKeyboardShortcuts();
  }

  // ============================================
  // EXPORTACION
  // ============================================

  const KeyboardShortcutsModule = {
    selectAdjacentClip,
    setArrangementZoom,
    setupArrangementKeyboardShortcuts,
  };

  // Export interno
  window._arrangementKeyboardShortcuts = KeyboardShortcutsModule;

  // Exports publicos
  window.selectAdjacentClip = selectAdjacentClip;
  window.setArrangementZoom = setArrangementZoom;
  window.setupArrangementKeyboardShortcuts = setupArrangementKeyboardShortcuts;

  console.log('[ArrangementKeyboardShortcuts] Modulo cargado');

})();
