/**
 * AUTO-MIGRATED: transitionToNewGenre (Fase 3)
 */
(function() {
  'use strict';

  function transitionToNewGenre(newGenre, options = {}) {
    const prevGenre = state.autoComposerGenre;
    // Capturar la tónica saliente ANTES de aplicar el nuevo género, para que el
    // reroll elija una tonalidad entrante armónicamente compatible (mezcla DJ).
    const prevRoot = state.autoComposerPhraseRoot;

    // Si hay una transición de género EN CURSO, POSPONER esta rotación (se
    // reintenta sola en el siguiente ciclo). Antes se mutaba state.autoComposerGenre
    // YA y el wrapper ENCOLABA la petición → durante la transición el runtime leía
    // el género pendiente (darbuka/drums/melodía del género equivocado: "se pierde
    // la percusión árabe en el cambio de estilos") y al completar se aplicaba la
    // petición RANCIA pisando el género recién puesto — en seco y sin log, porque
    // from==to al estar el state ya mutado (ping-pong arabic→ambient→arabic).
    if (!options.force && window.GenreTransition
        && typeof window.GenreTransition.isInProgress === "function"
        && window.GenreTransition.isInProgress()) {
      if (typeof autoDjLog === "function") {
        autoDjLog(` Rotación de género pospuesta (transición en curso): ${prevGenre} -> ${newGenre}`);
      }
      return false;
    }

    if (!Object.prototype.hasOwnProperty.call(AUTO_COMPOSER_STYLE_POOLS, newGenre)) {
      console.warn(`[AutoDJ] Género desconocido: ${newGenre}, usando mixed`);
      newGenre = "mixed";
    }

    // ARBITRAJE (2026-07-09): mismas dos escrituras de siempre (género + limpiar
    // pending), por el setter canónico. Sin tocar el lock: lo gobierna el llamador.
    window.setAutoComposerGenre(newGenre, { mode: "system", pending: null });

    // Aplicar el nuevo género con transición suave
    if (typeof applyAutoComposerGenreImmediate === "function") {
      applyAutoComposerGenreImmediate(newGenre, { smoothTransition: true, skipSongReroll: true });   // el reroll con matchKeyToRoot va justo después
    }
    if (typeof applyAutoComposerGenreInstrumentHint === "function") {
      applyAutoComposerGenreInstrumentHint(newGenre);
    }

    // Resetear el shift de tonalidad (igual que la ruta automática de run-bar): salir
    // de un puente de banda (keyShift ≠ 0) por esta ruta MANUAL dejaba el shift pegado
    // indefinidamente en hook + bass de patrón + canal instrument del género nuevo.
    if (typeof window.resetAutoDjKeyModulation === "function") {
      window.resetAutoDjKeyModulation();
    } else {
      state.autoComposerKeyShift = 0;
    }

    // Sembrar variación de la primera canción del nuevo género (escala/tónica/
    // instrumento lead distintos), para que el cambio de género ya suene variado.
    if (typeof window.rerollAutoComposerSongVariation === "function") {
      window.rerollAutoComposerSongVariation(newGenre, { matchKeyToRoot: prevRoot });
    }

    // Resetear contadores de estabilidad para permitir exploración en el nuevo género
    state.autoComposerBarsSinceStyleChange = 0;
    state.autoComposerBarsSinceInstrumentChange = 0;
  
    // Mostrar notificación del cambio
    if (typeof showToast === "function" && options.showNotification !== false) {
      showToast(`🎵 Nuevo género: ${newGenre.toUpperCase()}`, {
        severity: "info",
        duration: 2500,
        key: `genre-transition:${newGenre}`,
      });
    }
  
    // Actualizar UI
    const genreSelect = document.getElementById("autoComposerGenre");
    if (genreSelect && genreSelect.value !== newGenre) {
      genreSelect.value = newGenre;
    }
  
    if (typeof refreshAutoComposerControls === "function") {
      refreshAutoComposerControls();
    }
  
    autoDjLog(` Transición completada: ${prevGenre} -> ${newGenre}`);
    return true;
  }

  window.transitionToNewGenre = transitionToNewGenre;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] transitionToNewGenre cargado');
})();
