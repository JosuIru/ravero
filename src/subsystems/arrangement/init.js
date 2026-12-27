/**
 * ============================================================================
 * ARRANGEMENT INIT MODULE
 * Inicializacion del arrangement y funciones de setup
 * ============================================================================
 */

(function() {
  'use strict';

  const STEPS = 16;

  // ============================================
  // INIT ARRANGEMENT
  // ============================================

  function initArrangement() {
    const arrangementState = window._arrangementState?.arrangementState;

    if (!arrangementState) {
      console.warn('[ArrangementInit] arrangementState no disponible');
      return;
    }

    // Verificar si ya hay tracks (evita recrear)
    const alreadyHasTracks = Array.isArray(arrangementState.tracks) && arrangementState.tracks.length > 0;

    if (!alreadyHasTracks) {
      // Inicializar tracks usando la función centralizada de tracks-manager.js
      safeCall(window.ensureArrangementTracksInitialized);
    }

    // Cargar desde localStorage si existe (clips, markers, instrumentos)
    safeCall(window.loadArrangementFromStorage);

    // Asegurar que los synth tracks existan después de cargar
    safeCall(window.ensureSynthTracksExist);

    // Renderizar el panel de arrangement
    safeCall(window.renderArrangementPanel);

    console.log('[ArrangementInit] Tracks inicializados:', arrangementState.tracks?.length || 0);
  }

  // ============================================
  // ENSURE TRACKS EXIST (delegado a tracks-manager.js)
  // ============================================

  // Nota: ensureArrangementTracksInitialized y ensureSynthTracksExist
  // están definidas en tracks-manager.js para evitar duplicación.

  // ============================================
  // INIT ARRANGEMENT DOCK
  // ============================================

  function initArrangementDock() {
    const dock = document.getElementById("arrangementDock");
    const collapseBtn = document.getElementById("arrangementCollapseBtn");

    if (!dock) {
      console.warn("[ArrangementInit] arrangementDock no encontrado");
      return;
    }

    // Restaurar estado colapsado
    const isCollapsed = localStorage.getItem("arrangementDockCollapsed") === "true"
      || localStorage.getItem("arrangementCollapsed") === "true";
    if (isCollapsed) {
      dock.classList.add("collapsed");
    }

    // Nota: El listener de colapsar/expandir está manejado por
    // ArrangementControls en src/ui/arrangement-controls.js
    // para evitar duplicación de handlers

    // Sincronizar estado inicial de BPM
    const hubBpmInput = document.getElementById("hubBpmInput");
    const state = window.state || {};
    if (hubBpmInput) {
      hubBpmInput.value = state.bpm || 120;
    }

    console.log("[ArrangementInit] Arrangement Hub initialized, collapsed:", isCollapsed);
  }

  /**
   * Forzar descolapso del arrangement dock
   * Útil para debug o recuperación de estado corrupto
   */
  function forceExpandArrangementDock() {
    const dock = document.getElementById("arrangementDock");
    const panel = document.getElementById("arrangementPanel");
    const content = document.getElementById("arrangementContent");

    console.log("[ArrangementInit] === DIAGNÓSTICO DOCK ===");
    console.log("dock existe:", !!dock);
    console.log("dock classes:", dock?.className);
    console.log("panel existe:", !!panel);
    console.log("panel classes:", panel?.className);
    console.log("content existe:", !!content);
    console.log("localStorage collapsed:", localStorage.getItem("arrangementDockCollapsed"));

    if (dock) {
      dock.classList.remove("collapsed");
      localStorage.setItem("arrangementDockCollapsed", "false");
      localStorage.setItem("arrangementCollapsed", "false");
      console.log("[ArrangementInit] Dock forzado a expandido");
      console.log("dock classes después:", dock.className);
      return true;
    }
    return false;
  }

  // ============================================
  // TOGGLE ARRANGEMENT MODE
  // ============================================

  function toggleArrangementMode(enabled = null) {
    const arrangementState = window._arrangementState?.arrangementState;
    const state = window.state || {};
    const transportWorkletNode = window.transportWorkletNode;

    if (!arrangementState) return;

    arrangementState.enabled = enabled !== null ? enabled : !arrangementState.enabled;
    state.arrangementEnabled = arrangementState.enabled;

    // Si se activa el arrangement, asegurar que el panel sea visible
    if (arrangementState.enabled) {
      if (!state.panelBasic) state.panelBasic = new Set();
      if (!state.panelBasic.has("arrangement")) {
        state.panelBasic.add("arrangement");
      }
      safeCall(window.applyWorkspacePanelState);
      if (typeof window.focusSection === "function" && typeof window.TimerRegistry !== "undefined") {
        window.TimerRegistry.setTimeout(() => window.focusSection('.workspace-panel[data-panel="arrangement"]'), 150, "ui");
      }
    }

    // Notificar al transport processor
    if (transportWorkletNode) {
      transportWorkletNode.port.postMessage({
        type: "setArrangement",
        enabled: arrangementState.enabled,
        length: arrangementState.length * STEPS,
        loopStart: arrangementState.loopStart * STEPS,
        loopEnd: arrangementState.loopEnd * STEPS,
        loopEnabled: arrangementState.enabled && arrangementState.loopEnabled,
      });

      if (arrangementState.enabled) {
        transportWorkletNode.port.postMessage({
          type: "setLoop",
          start: arrangementState.loopStart * STEPS,
          end: arrangementState.loopEnd * STEPS,
          enabled: arrangementState.enabled && arrangementState.loopEnabled,
        });
      }
    }

    safeCall(window.updateArrangementUI);
    safeCall(window.refreshArrangementButton);
    safeCall(window.saveArrangementToStorage);
  }

  // ============================================
  // SET ARRANGEMENT LENGTH
  // ============================================

  function setArrangementLength(newLengthBars) {
    const arrangementState = window._arrangementState?.arrangementState;
    const transportWorkletNode = window.transportWorkletNode;
    const MIN_BARS = window._arrangementState?.ARRANGEMENT_MIN_BARS || 4;
    const MAX_BARS = window._arrangementState?.ARRANGEMENT_MAX_BARS || 256;

    if (!arrangementState) return;

    const clampedLength = Math.max(MIN_BARS, Math.min(MAX_BARS, newLengthBars));
    arrangementState.length = clampedLength;

    if (arrangementState.loopEnd > clampedLength) {
      arrangementState.loopEnd = clampedLength;
    }

    if (transportWorkletNode) {
      transportWorkletNode.port.postMessage({
        type: "setArrangement",
        enabled: arrangementState.enabled,
        length: arrangementState.length * STEPS,
        loopStart: arrangementState.loopStart * STEPS,
        loopEnd: arrangementState.loopEnd * STEPS,
        loopEnabled: arrangementState.enabled && arrangementState.loopEnabled,
      });
    }

    safeCall(window.updateArrangementUI);
    safeCall(window.saveArrangementToStorage);
  }

  // ============================================
  // EXPORTACION
  // ============================================

  const InitModule = {
    initArrangement,
    initArrangementDock,
    toggleArrangementMode,
    setArrangementLength,
    forceExpandArrangementDock,
    // ensureArrangementTracksInitialized y ensureSynthTracksExist están en tracks-manager.js
  };

  // Export interno
  window._arrangementInit = InitModule;

  // Exports publicos
  window.initArrangement = initArrangement;
  window.initArrangementDock = initArrangementDock;
  window.toggleArrangementMode = toggleArrangementMode;
  window.setArrangementLength = setArrangementLength;
  window.forceExpandArrangementDock = forceExpandArrangementDock;
  // ensureArrangementTracksInitialized y ensureSynthTracksExist exportados desde tracks-manager.js

  console.log('[ArrangementInit] Modulo cargado');

})();
