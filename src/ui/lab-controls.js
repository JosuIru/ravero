/**
 * Lab Controls Module
 * Centraliza event listeners de: Song Import, Clip, Sonify/Lab, Tutorial, Guide y Automation.
 * Implementa cleanup automático para evitar memory leaks.
 */

(function () {
  "use strict";

  // ============================================================
  // LISTENER REGISTRY
  // ============================================================

  const listenerRegistry = new Map();
  let isInitialized = false;

  function registerListener(elementId, eventType, handler) {
    const element = document.getElementById(elementId);
    if (!element) return false;

    const registryKey = `${elementId}:${eventType}`;
    const previousEntry = listenerRegistry.get(registryKey);
    if (previousEntry) {
      previousEntry.element.removeEventListener(eventType, previousEntry.handler);
    }

    element.addEventListener(eventType, handler);
    listenerRegistry.set(registryKey, { element, handler, eventType });
    return true;
  }

  function removeAllListeners() {
    listenerRegistry.forEach(({ element, handler, eventType }) => {
      element.removeEventListener(eventType, handler);
    });
    listenerRegistry.clear();
  }

  // ============================================================
  // GRUPO 1: Song Import Controls
  // ============================================================

  function setupSongImportControls() {
    registerListener("songStartRange", "input", (event) => {
      if (typeof importedSongEnd === "undefined") return;
      const rawValue = Math.max(0, Math.min(1, Number(event.target.value)));
      const importedStart = Math.min(rawValue, Math.max(0, importedSongEnd - 0.01));
      if (typeof importedSongStart !== "undefined") {
        importedSongStart = importedStart;
      }
      event.target.value = String(importedStart);
      if (typeof updateSongSegmentLabel === "function") updateSongSegmentLabel();
    });

    registerListener("songEndRange", "input", (event) => {
      if (typeof importedSongStart === "undefined") return;
      const rawValue = Math.max(0, Math.min(1, Number(event.target.value)));
      let importedEnd = Math.max(importedSongStart + 0.01, rawValue);
      importedEnd = Math.min(1, importedEnd);
      if (typeof importedSongEnd !== "undefined") {
        importedSongEnd = importedEnd;
      }
      event.target.value = String(importedEnd);
      if (typeof updateSongSegmentLabel === "function") updateSongSegmentLabel();
    });

    registerListener("songImportBtn", "click", () => {
      document.getElementById("songImportInput")?.click();
    });

    registerListener("songImportInput", "change", async (event) => {
      const file = event.target?.files?.[0];
      if (typeof importSongFromFile === "function") {
        await importSongFromFile(file);
      }
      event.target.value = "";
    });

    registerListener("songLoopBtn", "click", () => {
      if (typeof importedSongLoop !== "undefined") {
        importedSongLoop = !importedSongLoop;
        const loopBtn = document.getElementById("songLoopBtn");
        if (loopBtn && typeof tUi === "function") {
          loopBtn.textContent = tUi(importedSongLoop ? "loopOn" : "loopOff");
        }
        if (typeof updateSongSegmentLabel === "function") updateSongSegmentLabel();
      }
    });

    registerListener("songCaptureBtn", "click", () => {
      if (typeof captureSongSnippetAsSample === "function") captureSongSnippetAsSample();
    });

    registerListener("songPlayBtn", "click", () => {
      if (typeof songImportPlaying !== "undefined" && songImportPlaying) {
        if (typeof stopImportedSong === "function") stopImportedSong();
        if (typeof updateSongImportStatus === "function" && typeof importedSongName !== "undefined") {
          updateSongImportStatus(`Canción: ${importedSongName || "importada"} detenida.`);
        }
        return;
      }
      if (typeof playImportedSong === "function") playImportedSong();
    });

    registerListener("songStopBtn", "click", () => {
      if (typeof stopImportedSong === "function") stopImportedSong();
      if (typeof updateSongImportStatus === "function") {
        if (typeof importedSongName !== "undefined" && importedSongName) {
          updateSongImportStatus(`Canción: ${importedSongName} detenida.`);
        } else {
          updateSongImportStatus("Canción: sin archivo.", true);
        }
      }
    });

    registerListener("songVolumeRange", "input", (event) => {
      if (typeof setSongVolume === "function") setSongVolume(event.target.value);
    });

    registerListener("songEqLowRange", "input", (event) => {
      if (typeof setSongEqLow === "function") setSongEqLow(event.target.value);
    });

    registerListener("songEqMidRange", "input", (event) => {
      if (typeof setSongEqMid === "function") setSongEqMid(event.target.value);
    });

    registerListener("songEqHighRange", "input", (event) => {
      if (typeof setSongEqHigh === "function") setSongEqHigh(event.target.value);
    });

    registerListener("songSynthToggle", "click", () => {
      if (typeof songSynthEnabled !== "undefined" && typeof setSongSynthEnabled === "function") {
        setSongSynthEnabled(!songSynthEnabled);
      }
    });

    registerListener("songSynthType", "change", (event) => {
      if (typeof setSongSynthType === "function") setSongSynthType(event.target.value);
    });

    registerListener("songSynthDetuneRange", "input", (event) => {
      if (typeof setSongSynthDetune === "function") setSongSynthDetune(event.target.value);
    });

    registerListener("songSynthLevelRange", "input", (event) => {
      if (typeof setSongSynthLevel === "function") setSongSynthLevel(event.target.value);
    });

    registerListener("songSynthRootRange", "input", (event) => {
      if (typeof setSongSynthRoot === "function") setSongSynthRoot(event.target.value);
    });

    registerListener("songPlaybackRateRange", "input", (event) => {
      if (typeof setSongPlaybackRate === "function") setSongPlaybackRate(event.target.value);
    });

    registerListener("songFadeRange", "input", (event) => {
      if (typeof setSongFadeAmount === "function") setSongFadeAmount(event.target.value);
    });
  }

  // ============================================================
  // GRUPO 2: Clip Controls
  // ============================================================

  function setupClipControls() {
    registerListener("armClipBtn", "click", () => {
      if (typeof toggleClipArm === "function") toggleClipArm();
    });

    registerListener("clipToggleBtn", "click", () => {
      if (typeof toggleClipPlayback === "function") toggleClipPlayback();
    });

    registerListener("clipMuteBtn", "click", () => {
      if (typeof toggleInstrumentClipMute === "function") toggleInstrumentClipMute();
    });

    registerListener("clearClipBtn", "click", () => {
      if (typeof clearClipNotes === "function") clearClipNotes();
    });

    registerListener("clipModeToggleBtn", "click", () => {
      if (typeof toggleClipMode === "function") toggleClipMode();
    });
  }

  // ============================================================
  // GRUPO 3: Sonify / Lab Controls
  // ============================================================

  function setupSonifyControls() {
    const sonifyInputs = [
      "sonifyColor",
      "sonifyMaterial",
      "sonifyMaterialB",
      "sonifyMorph",
      "sonifyMacro",
      "sonifyVibe",
    ];

    sonifyInputs.forEach((inputId) => {
      registerListener(inputId, "input", () => {
        if (typeof mapMatterToSound === "function") mapMatterToSound();
      });
    });

    registerListener("sonifyApplyBtn", "click", () => {
      if (typeof mapMatterToSound === "function") mapMatterToSound();
    });

    registerListener("sonifyRandomBtn", "click", () => {
      if (typeof randomizeSonifyPro === "function") randomizeSonifyPro();
    });

    registerListener("sonifyDroneWave", "input", () => {
      if (typeof refreshSonifyDroneParams === "function") refreshSonifyDroneParams();
    });

    registerListener("sonifyDroneLevel", "input", () => {
      if (typeof refreshSonifyDroneParams === "function") refreshSonifyDroneParams();
    });

    registerListener("sonifyDroneBtn", "click", () => {
      if (typeof toggleSonifyDrone === "function") toggleSonifyDrone();
    });

    registerListener("sonifyPauseBtn", "click", () => {
      if (typeof sonifyPaused !== "undefined" && typeof setSonifyPaused === "function") {
        setSonifyPaused(!sonifyPaused);
      }
    });

    registerListener("sonifyStopBtn", "click", () => {
      if (typeof stopSonifyLabAudio === "function") {
        stopSonifyLabAudio({ hardMute: true });
      }
    });
  }

  // ============================================================
  // GRUPO 4: Tutorial Controls
  // ============================================================

  function setupTutorialControls() {
    registerListener("tutorialPrevBtn", "click", () => {
      if (typeof renderTutorialStep === "function" && typeof tutorialCurrentIndex !== "undefined") {
        renderTutorialStep(Math.max(0, tutorialCurrentIndex - 1));
      }
    });

    registerListener("tutorialNextBtn", "click", () => {
      if (typeof tutorialCurrentIndex === "undefined" || typeof TUTORIAL_STEPS === "undefined") return;
      if (typeof isTutorialStepCompleted === "function" && !isTutorialStepCompleted(tutorialCurrentIndex)) return;
      if (tutorialCurrentIndex >= TUTORIAL_STEPS.length - 1) {
        if (typeof closeTutorial === "function") closeTutorial();
      } else {
        if (typeof renderTutorialStep === "function") renderTutorialStep(tutorialCurrentIndex + 1);
      }
    });

    registerListener("tutorialCloseBtn", "click", () => {
      if (typeof closeTutorial === "function") closeTutorial();
    });

    registerListener("tutorialOverlay", "click", (event) => {
      if (event.target.id === "tutorialOverlay") {
        if (typeof closeTutorial === "function") closeTutorial();
      }
    });
  }

  // ============================================================
  // GRUPO 5: Guide Controls
  // ============================================================

  function setupGuideControls() {
    registerListener("guideSelect", "input", (event) => {
      if (typeof renderGuide === "function") renderGuide(event.target.value);
    });

    registerListener("guideLoadBtn", "click", () => {
      const guideSelectEl = document.getElementById("guideSelect");
      if (guideSelectEl && typeof renderGuide === "function") {
        renderGuide(guideSelectEl.value);
      }
    });

    registerListener("guideApplyStyleBtn", "click", () => {
      const guideSelectEl = document.getElementById("guideSelect");
      if (guideSelectEl && typeof applyGuideStyle === "function") {
        applyGuideStyle(guideSelectEl.value);
      }
    });

    registerListener("nextGuideBtn", "click", () => {
      if (typeof nextGuide === "function") nextGuide();
    });

    registerListener("guideChallengeBtn", "click", () => {
      if (typeof state !== "undefined" && typeof setGuideChallenge === "function") {
        setGuideChallenge(!state.guideChallengeActive);
      }
    });

    registerListener("guideExpertBtn", "click", () => {
      if (typeof state !== "undefined" && typeof setGuideExpert === "function") {
        setGuideExpert(!state.guideExpertMode);
      }
    });

    registerListener("guideNextObjectiveBtn", "click", () => {
      if (typeof nextGuideObjective === "function") nextGuideObjective();
    });
  }

  // ============================================================
  // GRUPO 6: Automation Controls
  // ============================================================

  function setupAutomationControls() {
    registerListener("automationParamSelect", "change", (event) => {
      if (typeof state === "undefined" || !state.automation) return;
      state.automation.selectedParam = event.target.value;
      if (typeof ensureAutomationLane === "function") ensureAutomationLane(state.automation.selectedParam);
      if (typeof ensureAutomationMode === "function") ensureAutomationMode(state.automation.selectedParam);
      if (typeof refreshAutomationUi === "function") refreshAutomationUi();
    });

    registerListener("automationCurveSelect", "change", (event) => {
      if (typeof state === "undefined" || !state.automation) return;
      state.automation.modeByParam[state.automation.selectedParam] = event.target.value;
      if (typeof refreshAutomationUi === "function") refreshAutomationUi();
    });

    registerListener("automationWriteMode", "change", (event) => {
      if (typeof state === "undefined" || !state.automation) return;
      const modeValue = String(event.target.value || "write");
      state.automation.writeMode = ["write", "touch", "latch"].includes(modeValue) ? modeValue : "write";
      if (state.automation.writeMode !== "latch" && typeof automationWriteLatchedParams !== "undefined") {
        automationWriteLatchedParams.clear();
      }
      if (typeof refreshAutomationUi === "function") refreshAutomationUi();
    });

    registerListener("automationTrim", "input", (event) => {
      if (typeof state === "undefined" || !state.automation) return;
      const paramKey = state.automation.selectedParam;
      if (typeof ensureAutomationTrim === "function") ensureAutomationTrim(paramKey);
      state.automation.trimByParam[paramKey] = Math.max(-0.5, Math.min(0.5, Number(event.target.value)));
      if (typeof refreshAutomationUi === "function") refreshAutomationUi();
    });

    registerListener("automationWriteBtn", "click", () => {
      if (typeof toggleAutomationWrite === "function") toggleAutomationWrite();
    });

    registerListener("automationReadBtn", "click", () => {
      if (typeof toggleAutomationRead === "function") toggleAutomationRead();
    });

    registerListener("automationCaptureBtn", "click", () => {
      if (typeof state === "undefined" || !state.automation) return;
      const stepValue = state.playing ? state.step : 0;
      if (typeof captureAutomationPoint === "function") {
        captureAutomationPoint(state.automation.selectedParam, stepValue);
      }
    });

    registerListener("automationClearLatchBtn", "click", () => {
      if (typeof clearAutomationLatch === "function") clearAutomationLatch();
    });

    registerListener("automationClearBtn", "click", () => {
      if (typeof clearSelectedAutomationLane === "function") clearSelectedAutomationLane();
    });
  }

  // ============================================================
  // API PÚBLICA
  // ============================================================

  function init() {
    if (isInitialized) {
      console.warn("[LabControls] Ya inicializado, usa refresh() para reinicializar");
      return;
    }

    setupSongImportControls();
    setupClipControls();
    setupSonifyControls();
    setupTutorialControls();
    setupGuideControls();
    setupAutomationControls();

    isInitialized = true;
    console.log(`[LabControls] Inicializado: ${listenerRegistry.size} listeners registrados`);
  }

  function destroy() {
    removeAllListeners();
    isInitialized = false;
    console.log("[LabControls] Destruido: todos los listeners removidos");
  }

  function refresh() {
    destroy();
    init();
  }

  function getStats() {
    return {
      initialized: isInitialized,
      listenerCount: listenerRegistry.size,
      listeners: Array.from(listenerRegistry.keys()),
    };
  }

  window.LabControls = {
    init,
    destroy,
    refresh,
    getStats,
    get isActive() {
      return isInitialized;
    },
  };
})();
