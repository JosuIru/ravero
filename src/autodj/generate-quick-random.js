/**
 * AUTO-MIGRATED: generateQuickRandomBeat (Fase 3)
 */
(function() {
  'use strict';

  function generateQuickRandomBeat() {
    // Permitir generar patrones de nuevo
    patternsExplicitlyCleared = false;
  
    // Seleccionar un género aleatorio para dar variedad
    const genres = ["house", "techno", "industrial", "trap", "lofi", "drumandbass", "hiphop", "rock", "arabic"];
    const randomGenre = genres[Math.floor(Math.random() * genres.length)];   // AZAR DE VERDAD, a propósito (PLAN-DIEZ F5.2): botón de beat rápido al azar
  
    // Aplicar el género SOLO si no hay selección manual bloqueada
    const genreSelect = document.getElementById("autoComposerGenre");
    if (genreSelect && !state.autoComposerGenreManualLock) {
      genreSelect.value = randomGenre;
      genreSelect.dispatchEvent(new Event("change"));
    } else if (genreSelect && state.autoComposerGenreManualLock) {
      // Si el género está bloqueado, aplicar sus settings sin cambiar el selector
      const lockedGenre = state.autoComposerLockedGenre || state.autoComposerGenre;
      if (typeof applyAutoComposerGenreImmediate === "function") {
        applyAutoComposerGenreImmediate(lockedGenre, { smoothTransition: false });
      }
    }
  
    // Generar patrones para los tracks principales
    const mainTracks = ["kick", "snare", "hihat", "clap"];
    mainTracks.forEach(track => {
      if (TRACKS_SET.has(track) && !state.lockedTracks.has(track)) {
        randomizeTrackPattern(track);
      }
    });
  
    // Añadir bass con menor densidad
    if (TRACKS_SET.has("bass") && !state.lockedTracks.has("bass")) {
      state.patterns.bass = Array.from({ length: STEPS }, (_, i) => {
        return (i === 0 || i === 8) ? 1 : (Math.random() < 0.15 ? 1 : 0);
      });
      syncPatternToBank("bass");
    }
  
    requestStepGridVisualRefresh();
  
    // Construir también un bloque base en Arrangement (no solo en el mixer).
    if (typeof arrangementState !== "undefined" && arrangementState) {
      const arrangementBars = 8;
  
      // Limpiar clips existentes para evitar colisiones y dejar un arranque coherente.
      arrangementReplaceClips([], { invalidateSynthCache: true });
  
      // Asegurar longitud suficiente y modo arrangement activo.
      if (arrangementState.length < arrangementBars) {
        setArrangementLength(arrangementBars);
      }
      toggleArrangementMode(true);
  
      const arrangementTracks = ["kick", "snare", "hihat", "bass", "clap"]
        .filter((track) => TRACKS_SET.has(track));
  
      arrangementTracks.forEach((trackId) => {
        const patternId = state.selectedPatternIndex?.[trackId] || 0;
        for (let startBar = 0; startBar < arrangementBars; startBar += 2) {
          addClip(trackId, patternId, startBar, 2);
        }
      });
  
      setArrangementLoop(0, arrangementBars, true);
      seekToBar(0);
      updateArrangementUI();
    }
  
    // Iniciar reproducción si no está sonando
    if (!state.playing) {
      startSequence();
    }
  
    hideWorkspaceWelcomePanel();
  
    // Abrir arrangement (mixer deshabilitado)
    if (typeof PanelDock !== "undefined" && PanelDock.open) {
      PanelDock.open("arrangement");
    }
  
    devLog("QuickBeat",` Generado beat aleatorio - Género: ${randomGenre}`);
  }

  window.generateQuickRandomBeat = generateQuickRandomBeat;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] generateQuickRandomBeat cargado');
})();
