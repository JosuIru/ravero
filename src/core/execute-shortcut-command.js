/**
 * AUTO-MIGRATED: executeShortcutCommand (Fase 3)
 */
(function() {
  'use strict';

  function executeShortcutCommand(commandId) {
    if (commandId === "togglePlay") {
      if (state.playing) stop();
      else start();
      return;
    }
    if (commandId === "toggleRec") return toggleRecording();
    if (commandId === "sceneA") return loadScene("A");
    if (commandId === "sceneB") return loadScene("B");
    if (commandId === "sceneC") return loadScene("C");
    if (commandId === "styleRitual") return applyStylePreset("ritualDrone");
    if (commandId === "evolveToggle") return setReactorEvolve(!state.reactorEvolveEnabled);
    if (commandId === "reactorLatchToggle") return setReactorLatch(!state.reactorLatch);
    if (commandId === "reactorHit") return applyReactor(state.reactorX, state.reactorY, "hotkey", { record: true });
    if (commandId === "macroArmToggle") return setReactorMacroArmed(!state.reactorMacroArmed);
    if (commandId === "macroPlayToggle") return setReactorMacroPlay(!state.reactorMacroPlay);
    if (commandId === "macroLoadA") return loadMacroSlot("A");
    if (commandId === "macroLoadB") return loadMacroSlot("B");
    if (commandId === "nextGuide") return nextGuide();
    if (commandId === "macroHumanize") return humanizeReactorMacro();
    if (commandId === "macroInvert") return invertReactorMacro();
    if (commandId === "mutate") return mutatePatterns();
    if (commandId === "panic") return panicAllAudio();
    if (commandId === "fill") return fillPatterns({ manual: true });
    if (commandId === "resetPatterns") return resetPatterns();
    if (commandId === "toggleToolsDock") return toggleWorkspaceToolsDock();
    if (commandId === "focusMixer") return focusSection(".mixer");
    if (commandId === "focusMaster") return focusSection(".master");
    if (commandId === "focusInstrument") return focusSection(".instrument");
    if (commandId === "focusLab") return focusSection(".sonify");
    if (commandId === "focusTheremin") return focusSection(".theremin");
    if (commandId === "focusVisualizer") return focusSection(".visualizer");
    if (commandId === "popoutFocusedPanel") return openWorkspacePanelInNewWindow(state.focusedPanel || "arrangement");
    if (commandId === "toggleTheremin") return document.getElementById("thereminToggle")?.click();
    if (commandId === "fullscreenTheremin") return toggleWorkspacePanelFullscreen("theremin");
    if (commandId === "fullscreenVisualizer") return toggleWorkspacePanelFullscreen("visualizer");
  }

  window.executeShortcutCommand = executeShortcutCommand;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] executeShortcutCommand cargado');
})();
