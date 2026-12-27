/**
 * AUTO-MIGRATED: attachKeyboardShortcuts (Fase 3)
 */
(function() {
  'use strict';

  function attachKeyboardShortcuts() {
    if (keyboardAttached) return;
    const pressedPianoKeys = new Set();
    const clearPressedPianoKeys = () => {
      pressedPianoKeys.clear();
      clearInstrumentHoldState();
    };
  
    window.addEventListener("blur", clearPressedPianoKeys);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) clearPressedPianoKeys();
    });
  
    document.addEventListener("keyup", (event) => {
      if (!event.key) return;
      const key = event.key.toLowerCase();
      const mapped = getPianoMappedEntryFromKey(key);
      if (!mapped) return;
      const midi = 12 * (state.instrumentOctave + 1) + mapped.semitone;
      if (!state.instrumentKeyLatch) stopInstrumentNote(midi);
      pressedPianoKeys.delete(key);
    });
  
    document.addEventListener("keydown", (event) => {
      if (!event.key) return;
      const key = event.key.toLowerCase();
      const docsVisible = !document.getElementById("panelDocsOverlay")?.hidden;
      if (docsVisible && key === "escape") {
        event.preventDefault();
        closeWorkspacePanelDoc();
        return;
      }
      if (shortcutCaptureArmed) {
        event.preventDefault();
        const spec = normalizeShortcutSpec(eventToShortcutSpec(event));
        if (!spec) return;
        const captureInput = document.getElementById("shortcutCapture");
        if (captureInput) captureInput.value = spec;
        shortcutCaptureArmed = false;
        updateShortcutStatus(`capturado ${spec}`);
        return;
      }
      // Toggle Debug Mode: Ctrl+Shift+D
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && key === "d") {
        event.preventDefault();
        document.body.classList.toggle("debug-mode");
        const isDebugMode = document.body.classList.contains("debug-mode");
        console.log(`[Debug Mode] ${isDebugMode ? "ACTIVADO" : "DESACTIVADO"} - Ctrl+Shift+D para alternar`);
        return;
      }
      // Undo/Redo unificado - usa globalUndo/globalRedo del bridge
      if ((event.ctrlKey || event.metaKey) && key === "z") {
        event.preventDefault();
        if (event.shiftKey) {
          if (typeof globalRedo === "function") globalRedo();
          else if (typeof redoProjectState === "function") redoProjectState();
        } else {
          if (typeof globalUndo === "function") globalUndo();
          else if (typeof undoProjectState === "function") undoProjectState();
        }
        return;
      }
      if ((event.ctrlKey || event.metaKey) && key === "y") {
        event.preventDefault();
        if (typeof globalRedo === "function") globalRedo();
        else if (typeof redoProjectState === "function") redoProjectState();
        return;
      }
      if (!event.ctrlKey && !event.metaKey && event.altKey && event.shiftKey) {
        if (key === "arrowdown") {
          event.preventDefault();
          setFocusedPanelSectionsCollapsed(true);
          return;
        }
        if (key === "arrowup") {
          event.preventDefault();
          setFocusedPanelSectionsCollapsed(false);
          return;
        }
      }
      const tutorialVisible = !document.getElementById("tutorialOverlay")?.hidden;
      if (tutorialVisible) {
        if (key === "escape") {
          event.preventDefault();
          closeTutorial();
          return;
        }
        if (key === "arrowright" || key === "enter") {
          event.preventDefault();
          if (!isTutorialStepCompleted(tutorialCurrentIndex)) return;
          if (tutorialCurrentIndex >= TUTORIAL_STEPS.length - 1) closeTutorial();
          else renderTutorialStep(tutorialCurrentIndex + 1);
          return;
        }
        if (key === "arrowleft") {
          event.preventDefault();
          renderTutorialStep(Math.max(0, tutorialCurrentIndex - 1));
          return;
        }
      }
      // Ignorar si el foco esta en un campo de texto (para que el chat y otros inputs funcionen)
      const target = event.target;
      const tag = target?.tagName;
      const isRangeInput = tag === "INPUT" && target?.type === "range";
      if ((!isRangeInput && tag === "INPUT") || tag === "SELECT" || tag === "TEXTAREA" || target?.isContentEditable) return;
  
      if (key === "escape") {
        event.preventDefault();
        clearPressedPianoKeys();
        return;
      }
      if (!event.ctrlKey && !event.metaKey && !event.altKey && event.shiftKey && key === "f") {
        event.preventDefault();
        cycleAutoComposerSongForm();
        return;
      }
      const mappedPiano = getPianoMappedEntryFromKey(key);
      if (mappedPiano && !event.shiftKey) {
        event.preventDefault();
        warmupAudioFromUserGesture();
        if (pressedPianoKeys.has(key)) return;
        const midi = 12 * (state.instrumentOctave + 1) + mappedPiano.semitone;
        if (state.instrumentKeyLatch) {
          if (instrumentHeldRoots.has(midi)) stopInstrumentNote(midi);
          else startInstrumentNote(midi);
        } else {
          startInstrumentNote(midi);
        }
        pressedPianoKeys.add(key);
        return;
      }
  
      if (!event.ctrlKey && !event.metaKey && !event.altKey) {
        const isClassicMap = state.instrumentKeyboardMap === "classic";
        const isFullMap = state.instrumentKeyboardMap === "full";
        const octaveDownPressed = (isClassicMap && key === "z") || (isFullMap && key === "-");
        const octaveUpPressed = (isClassicMap && key === "x") || (isFullMap && key === "=");
        if (octaveDownPressed) {
          event.preventDefault();
          state.instrumentOctave = Math.max(2, state.instrumentOctave - 1);
          const octaveInput = document.getElementById("instrumentOctave");
          if (octaveInput) octaveInput.value = String(state.instrumentOctave);
          stopAllInstrumentVoices();
          instrumentHeldRoots.clear();
          instrumentRootNotes.clear();
          stopArpTimer();
          renderPianoKeyboard();
          return;
        }
        if (octaveUpPressed) {
          event.preventDefault();
          state.instrumentOctave = Math.min(6, state.instrumentOctave + 1);
          const octaveInput = document.getElementById("instrumentOctave");
          if (octaveInput) octaveInput.value = String(state.instrumentOctave);
          stopAllInstrumentVoices();
          instrumentHeldRoots.clear();
          instrumentRootNotes.clear();
          stopArpTimer();
          renderPianoKeyboard();
          return;
        }
      }
  
      // En la portada (simple-mode) o la fachada estrecha (mobile-dj) los atajos del Estudio actuaban a ciegas: Espacio
      // arrancaba el secuenciador SIN el AutoDJ (la portada decía «sonando» y no componía), 1-5 silenciaban pistas sin
      // verse y Mayús+letra reseteaba o mutaba patrones. Allí Espacio es su ▶ y lo demás no se toca (las letras de
      // tocar notas, más arriba, siguen).
      const fachadaVisible = document.body.classList.contains("sm-active") ? "smPlay"
        : (document.body.classList.contains("mdj-active") ? "mdjPlay" : null);
      if (fachadaVisible) {
        if (key === " " && event.target?.tagName !== "BUTTON") {   // en un botón con foco, Espacio ya lo pulsa el navegador
          event.preventDefault();
          document.getElementById(fachadaVisible)?.click();
        }
        return;
      }
      if (key >= "1" && key <= String(TRACKS.length)) {
        const index = Number(key) - 1;
        const track = TRACKS[index];
        if (track) toggleMuteTrack(track);
        return;
      }
      const commandId = resolveShortcutCommand(event);
      if (commandId) {
        event.preventDefault();
        executeShortcutCommand(commandId);
      }
    });
    keyboardAttached = true;
  }

  window.attachKeyboardShortcuts = attachKeyboardShortcuts;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] attachKeyboardShortcuts cargado');
})();
