/**
 * AUTO-MIGRATED: connectUIToHub (Fase 3)
 */
(function() {
  'use strict';

  function connectUIToHub() {
    if (window.__ngmUIHubConnected) return;
  
    // Inicializar cache de elementos DOM frecuentes
    if (typeof DOMCache !== "undefined" && DOMCache.init) {
      DOMCache.init();
    }
  
    // Inicializar cache de localStorage
    if (typeof StorageCache !== "undefined" && StorageCache.init) {
      StorageCache.init();
    }
  
    // Inicializar módulos de UI Controls con cleanup de listeners
    if (typeof MasterControls !== "undefined" && MasterControls.init) {
      MasterControls.init();
    }
    if (typeof InstrumentControls !== "undefined" && InstrumentControls.init) {
      InstrumentControls.init();
    }
    if (typeof AutoDJControls !== "undefined" && AutoDJControls.init) {
      AutoDJControls.init();
    }
    if (typeof WorkspaceControls !== "undefined" && WorkspaceControls.init) {
      WorkspaceControls.init();
    }
    if (typeof LabControls !== "undefined" && LabControls.init) {
      LabControls.init();
    }
    if (typeof ThereminSawbladeControls !== "undefined" && ThereminSawbladeControls.init) {
      ThereminSawbladeControls.init();
    }
    if (typeof ArrangementControls !== "undefined" && ArrangementControls.init) {
      ArrangementControls.init();
    }
    if (typeof NavigationControls !== "undefined" && NavigationControls.init) {
      NavigationControls.init();
    }
    if (typeof PianoRollControls !== "undefined" && PianoRollControls.init) {
      PianoRollControls.init();
    }

    // FIX memory leak: registrar destroy() en beforeunload/pagehide para limpiar
    // listeners huerfanos entre refreshes/navegacion. Antes cada refresh sumaba
    // ~500 listeners al DOM → creep en sesiones largas.
    if (!window.__ngmUIUnloadRegistered) {
      window.__ngmUIUnloadRegistered = true;
      const teardown = () => {
        try { window.AutoDJControls?.destroy?.(); } catch (error) { window.RedDeFallos?.anotar(error, 'connect-ui-to-hub.js · teardown'); }
        try { window.MasterControls?.destroy?.(); } catch (error) { window.RedDeFallos?.anotar(error, 'connect-ui-to-hub.js · teardown'); }
        try { window.InstrumentControls?.destroy?.(); } catch (error) { window.RedDeFallos?.anotar(error, 'connect-ui-to-hub.js · teardown'); }
        try { window.WorkspaceControls?.destroy?.(); } catch (error) { window.RedDeFallos?.anotar(error, 'connect-ui-to-hub.js · teardown'); }
        try { window.LabControls?.destroy?.(); } catch (error) { window.RedDeFallos?.anotar(error, 'connect-ui-to-hub.js · teardown'); }
        try { window.ThereminSawbladeControls?.destroy?.(); } catch (error) { window.RedDeFallos?.anotar(error, 'connect-ui-to-hub.js · teardown'); }
        try { window.ArrangementControls?.destroy?.(); } catch (error) { window.RedDeFallos?.anotar(error, 'connect-ui-to-hub.js · teardown'); }
        try { window.NavigationControls?.destroy?.(); } catch (error) { window.RedDeFallos?.anotar(error, 'connect-ui-to-hub.js · teardown'); }
        try { window.PianoRollControls?.destroy?.(); } catch (error) { window.RedDeFallos?.anotar(error, 'connect-ui-to-hub.js · teardown'); }
      };
      window.addEventListener("pagehide", teardown, { once: true });
      window.addEventListener("beforeunload", teardown, { once: true });
    }
  
    // NOTA: Los handlers de playBtn y stopBtn ya están conectados en línea 63236-63237
    // llamando a start() y stop() respectivamente, que internamente llaman a ArrangementHub.
    // NO duplicar handlers aquí para evitar doble ejecución.
  
    // BPM slider
    const bpmSlider = document.getElementById("tempo");
    if (bpmSlider) {
      bpmSlider.addEventListener("input", (e) => {
        const newBpm = parseInt(e.target.value, 10);
        if (typeof ArrangementHub !== "undefined" && !isNaN(newBpm)) {
          ArrangementHub.setBpm(newBpm);
        }
      });
    }
  
    // Suscribirse a eventos de cambio de estado del ArrangementHub
    // para sincronizar Theremin y Sawblade con el estado local
    if (typeof ArrangementHub !== "undefined" && ArrangementHub.on) {
      // Guard contra reentrada para evitar stack overflow
      let isProcessingStateChange = false;
  
      // Escuchar cambios de estado
      ArrangementHub.on(ArrangementHub.EVENTS.STATE_CHANGE, (event) => {
        // Prevenir recursión infinita
        if (isProcessingStateChange) {
          console.warn('[StateChange] Reentrada detectada, ignorando evento:', event.path);
          return;
        }
  
        isProcessingStateChange = true;
        try {
          const { path, value } = event;
  
          // Sincronizar estado de Theremin
          if (path === "tracks.theremin.enabled") {
            state.autoComposerThereminEnabled = Boolean(value);
            if (typeof invalidateSynthClipsCache === "function") invalidateSynthClipsCache();
            if (typeof updateArrangementUI === "function") updateArrangementUI();
            refreshAutoComposerControls();
          }
  
          // Sincronizar estado de Sawblade
          if (path === "tracks.sawblade.enabled") {
            state.autoComposerSawbladeEnabled = Boolean(value);
            if (typeof invalidateSynthClipsCache === "function") invalidateSynthClipsCache();
            if (typeof updateArrangementUI === "function") updateArrangementUI();
            refreshAutoComposerControls();
          }
        } finally {
          isProcessingStateChange = false;
        }
      });
  
      // Escuchar cambios de energía del AutoDJ para actualizar clips
      ArrangementHub.on(ArrangementHub.EVENTS.AUTODJ_ENERGY_CHANGE, () => {
        if (typeof invalidateSynthClipsCache === "function") invalidateSynthClipsCache();
        if (typeof updateArrangementUI === "function") updateArrangementUI();
      });
  
      // Escuchar ticks del AutoDJ para mantener la UI actualizada
      ArrangementHub.on(ArrangementHub.EVENTS.AUTODJ_TICK, () => {
        // Actualizar clips de sintetizadores periódicamente
        if (typeof syncSynthTracksClips === "function") syncSynthTracksClips();
      });
  
      // =========================================================
      // SINCRONIZACIÓN CRÍTICA: state.playing con ArrangementHub
      // ArrangementHub es la ÚNICA fuente de verdad para el estado de reproducción
      // =========================================================
      ArrangementHub.on(ArrangementHub.EVENTS.PLAY, () => {
        // start() ya coordina el estado y el scheduler. Evitar doble fuente de verdad.
        refreshWorkspacePanelControls();
      });
  
      ArrangementHub.on(ArrangementHub.EVENTS.STOP, () => {
        // stop() ya coordina el estado y el scheduler. Evitar cortes espurios.
        refreshWorkspacePanelControls();
      });
  
      ArrangementHub.on(ArrangementHub.EVENTS.PAUSE, () => {
        refreshWorkspacePanelControls();
      });
    }
  
    // Iniciar procesamiento de tareas diferidas
    if (typeof LazyLoader !== "undefined" && LazyLoader.start) {
      LazyLoader.start();
    }
  
    window.__ngmUIHubConnected = true;
  }

  window.connectUIToHub = connectUIToHub;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] connectUIToHub cargado');
})();
