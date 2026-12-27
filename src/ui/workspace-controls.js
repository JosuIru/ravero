/**
 * Workspace Controls Module
 * Centraliza event listeners de: Live Control, MIDI, Style Presets, View/Workflow,
 * Workspace Settings, Performance, Mobile Tools, Shortcuts y Dock.
 * Implementa cleanup automático para evitar memory leaks.
 */

(function () {
  "use strict";

  // ============================================================
  // LISTENER REGISTRY - Tracking y cleanup automático
  // ============================================================

  const listenerRegistry = new Map();
  let isInitialized = false;

  /**
   * Registra un listener con tracking automático para cleanup.
   */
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

  /**
   * Remueve todos los listeners registrados
   */
  function removeAllListeners() {
    listenerRegistry.forEach(({ element, handler, eventType }) => {
      element.removeEventListener(eventType, handler);
    });
    listenerRegistry.clear();
  }

  // ============================================================
  // GRUPO 1: Live Control & MIDI
  // ============================================================

  function setupLiveControlMidi() {
    registerListener("liveWsConnectBtn", "click", () => {
      if (typeof externalLiveControl !== "undefined") {
        if (externalLiveControl.ws) {
          if (typeof disconnectLiveWebSocket === "function") disconnectLiveWebSocket();
        } else {
          if (typeof connectLiveWebSocket === "function") connectLiveWebSocket();
        }
      }
    });

    registerListener("liveMidiEnableBtn", "click", () => {
      if (typeof toggleMidiLiveControl === "function") toggleMidiLiveControl();
    });

    registerListener("liveMidiInput", "change", () => {
      if (typeof externalLiveControl === "undefined") return;
      if (!externalLiveControl.midiEnabled || !externalLiveControl.midiAccess) return;
      const inputId = document.getElementById("liveMidiInput")?.value;
      const nextInput = externalLiveControl.midiAccess.inputs.get(inputId);
      if (!nextInput) return;
      if (externalLiveControl.midiInput) externalLiveControl.midiInput.onmidimessage = null;
      externalLiveControl.midiInput = nextInput;
      if (typeof handleMidiMessage === "function") {
        externalLiveControl.midiInput.onmidimessage = handleMidiMessage;
      }
      if (typeof updateLiveControlStatus === "function") {
        updateLiveControlStatus(`MIDI activo (${nextInput.name || nextInput.id})`);
      }
    });

    registerListener("midiMapSaveBtn", "click", () => {
      if (typeof externalLiveControl !== "undefined" && typeof saveStoredMidiCcMap === "function") {
        saveStoredMidiCcMap(externalLiveControl.midiCcMap);
        if (typeof updateMidiMapStatus === "function") updateMidiMapStatus("guardado");
      }
    });

    registerListener("midiMapResetBtn", "click", () => {
      if (typeof externalLiveControl !== "undefined" && typeof DEFAULT_MIDI_CC_MAP !== "undefined") {
        externalLiveControl.midiCcMap = { ...DEFAULT_MIDI_CC_MAP };
        if (typeof renderMidiMappingUi === "function") renderMidiMappingUi();
        if (typeof saveStoredMidiCcMap === "function") saveStoredMidiCcMap(externalLiveControl.midiCcMap);
        if (typeof updateMidiMapStatus === "function") updateMidiMapStatus("reseteado");
      }
    });

    registerListener("midiLearnTarget", "change", (event) => {
      if (typeof setMidiLearnTarget === "function") {
        setMidiLearnTarget(event.target.value, "selector");
      }
    });

    registerListener("midiLearnArmBtn", "click", () => {
      if (typeof externalLiveControl === "undefined") return;
      if (!externalLiveControl.midiEnabled) {
        if (typeof updateMidiMapStatus === "function") updateMidiMapStatus("Activa MIDI antes de Learn");
        return;
      }
      externalLiveControl.midiLearnArmed = !externalLiveControl.midiLearnArmed;
      if (!externalLiveControl.midiLearnArmed) {
        if (typeof clearMidiLearnOneShotTimer === "function") clearMidiLearnOneShotTimer();
        if (typeof clearMidiLearnHighlight === "function") clearMidiLearnHighlight();
      }
      if (typeof refreshMidiLearnControls === "function") refreshMidiLearnControls();
      if (externalLiveControl.midiLearnArmed && typeof updateMidiMapStatus === "function") {
        updateMidiMapStatus("Learn armado: mueve un knob/fader");
      }
    });
  }

  // ============================================================
  // GRUPO 2: Style Presets
  // ============================================================

  function setupStylePresets() {
    const stylePresets = [
      { id: "styleIndustrialBtn", preset: "industrial" },
      { id: "styleHardTechnoBtn", preset: "hardTechno" },
      { id: "styleElectroBtn", preset: "electro" },
      { id: "styleGoaBtn", preset: "goa" },
      { id: "styleAcidGoaBtn", preset: "acidGoa" },
      { id: "styleAmbientBtn", preset: "ambient" },
      { id: "styleRitualDroneBtn", preset: "ritualDrone" },
    ];

    stylePresets.forEach(({ id, preset }) => {
      registerListener(id, "click", () => {
        if (typeof applyStylePreset === "function") applyStylePreset(preset);
      });
    });
  }

  // ============================================================
  // GRUPO 3: View & Workflow Modes
  // ============================================================

  function setupViewWorkflowModes() {
    registerListener("arrangementToggleBtn", "click", () => {
      if (typeof toggleArrangement === "function") toggleArrangement();
    });

    // View modes
    registerListener("viewFullBtn", "click", () => {
      if (typeof setViewMode === "function") setViewMode("full");
    });
    registerListener("viewCompactBtn", "click", () => {
      if (typeof setViewMode === "function") setViewMode("compact");
    });
    registerListener("viewStepsBtn", "click", () => {
      if (typeof setViewMode === "function") setViewMode("steps");
    });

    // Workflow modes
    registerListener("workflowCreateBtn", "click", () => {
      if (typeof setWorkspaceWorkflowMode === "function") setWorkspaceWorkflowMode("create");
    });
    registerListener("workflowConfigBtn", "click", () => {
      if (typeof setWorkspaceWorkflowMode === "function") setWorkspaceWorkflowMode("config");
    });
    registerListener("workflowMixedBtn", "click", () => {
      if (typeof setWorkspaceWorkflowMode === "function") setWorkspaceWorkflowMode("mixed");
    });

    // Workspace mode presets
    registerListener("workspaceModeProductionBtn", "click", () => {
      if (typeof applyWorkspaceModePreset === "function") applyWorkspaceModePreset("production");
    });
    registerListener("workspaceModePerformanceBtn", "click", () => {
      if (typeof applyWorkspaceModePreset === "function") applyWorkspaceModePreset("performance");
    });
    registerListener("workspaceModeEditBtn", "click", () => {
      if (typeof applyWorkspaceModePreset === "function") applyWorkspaceModePreset("edit");
    });

    registerListener("toggleDetailModeBtn", "click", () => {
      if (typeof toggleWorkspaceDetailMode === "function") toggleWorkspaceDetailMode();
    });
  }

  // ============================================================
  // GRUPO 4: UI Settings
  // ============================================================

  function setupUiSettings() {
    registerListener("uiTierSelect", "change", (event) => {
      if (typeof state === "undefined") return;
      state.uiTier = typeof isValidUiTier === "function" && isValidUiTier(event.target.value)
        ? event.target.value : "essential";
      if (typeof applyWorkspaceUiState === "function") applyWorkspaceUiState();
      if (typeof saveWorkspaceUiState === "function") saveWorkspaceUiState();
    });

    registerListener("toggleTooltipsBtn", "click", () => {
      if (typeof state !== "undefined") {
        state.tooltipEnabled = !state.tooltipEnabled;
        if (typeof applyWorkspaceUiState === "function") applyWorkspaceUiState();
        if (typeof saveWorkspaceUiState === "function") saveWorkspaceUiState();
      }
    });

    registerListener("tooltipDensitySelect", "change", (event) => {
      if (typeof state === "undefined") return;
      state.tooltipDensity = typeof isValidTooltipDensity === "function" && isValidTooltipDensity(event.target.value)
        ? event.target.value : "pro";
      if (typeof applyWorkspaceUiState === "function") applyWorkspaceUiState();
      if (typeof saveWorkspaceUiState === "function") saveWorkspaceUiState();
    });

    registerListener("uiLanguageSelect", "change", (event) => {
      if (typeof state === "undefined") return;
      if (window.IdiomaRavero) window.IdiomaRavero.poner(event.target.value);
    });
    // El idioma se elige en cualquier selector de la web (cabecera, menú, este): el Estudio se entera aquí.
    document.addEventListener("ravero:idioma", (event) => {
      if (typeof state === "undefined") return;
      state.uiLanguage = event.detail;
      if (typeof applyWorkspaceUiState === "function") applyWorkspaceUiState();
    });

    registerListener("toggleCalmModeBtn", "click", () => {
      if (typeof toggleCalmMode === "function") toggleCalmMode();
    });

    registerListener("toggleHoverAssistBtn", "click", () => {
      if (typeof state !== "undefined") {
        state.hoverAssistEnabled = !state.hoverAssistEnabled;
        if (typeof applyWorkspaceUiState === "function") applyWorkspaceUiState();
        if (typeof saveWorkspaceUiState === "function") saveWorkspaceUiState();
      }
    });

    registerListener("hoverAssistScaleSelect", "change", (event) => {
      if (typeof state === "undefined") return;
      const nextScale = typeof clamp === "function"
        ? clamp(Number(event.target.value) || 1.22, 1, 1.6)
        : Math.max(1, Math.min(1.6, Number(event.target.value) || 1.22));
      state.hoverAssistScale = nextScale;
      if (typeof applyWorkspaceUiState === "function") applyWorkspaceUiState();
      if (typeof saveWorkspaceUiState === "function") saveWorkspaceUiState();
    });

    registerListener("toggleContrastThemeBtn", "click", () => {
      if (typeof toggleUiTheme === "function") toggleUiTheme();
    });

    registerListener("themePresetSelect", "change", (event) => {
      if (typeof setUiTheme === "function") {
        setUiTheme(String(event.target.value || "default"));
      }
    });
  }

  // ============================================================
  // GRUPO 5: Section Toggles & Focus
  // ============================================================

  function setupSectionControls() {
    registerListener("toggleMasterSectionBtn", "click", () => {
      if (typeof toggleWorkspaceSection === "function") toggleWorkspaceSection("master");
    });
    registerListener("toggleInstrumentSectionBtn", "click", () => {
      if (typeof toggleWorkspaceSection === "function") toggleWorkspaceSection("instrument");
    });
    registerListener("toggleLabSectionBtn", "click", () => {
      if (typeof toggleWorkspaceSection === "function") toggleWorkspaceSection("lab");
    });

    registerListener("focusMasterBtn", "click", () => {
      if (typeof focusSection === "function") focusSection(".master");
    });
    registerListener("focusPerfBtn", "click", () => {
      if (typeof revealPerformanceSection === "function") revealPerformanceSection();
    });
    registerListener("focusInstrumentBtn", "click", () => {
      if (typeof focusSection === "function") focusSection(".instrument");
    });
    registerListener("focusLabBtn", "click", () => {
      if (typeof focusSection === "function") focusSection(".sonify");
    });
    registerListener("quickOpenPerfPanelBtn", "click", () => {
      if (typeof revealPerformanceSection === "function") revealPerformanceSection();
    });
    registerListener("quickTogglePerfHudBtn", "click", () => {
      if (typeof togglePerformanceHud === "function") togglePerformanceHud();
    });
  }

  // ============================================================
  // GRUPO 6: Performance Controls
  // ============================================================

  function setupPerformanceControls() {
    registerListener("quickPerfSmartBtn", "click", () => {
      if (typeof applyManualPerformanceMode === "function") applyManualPerformanceMode("auto");
    });
    registerListener("quickPerfQualityBtn", "click", () => {
      if (typeof applyManualPerformanceMode === "function") applyManualPerformanceMode("quality");
    });
    registerListener("quickPerfCpuBtn", "click", () => {
      if (typeof applyManualPerformanceMode === "function") applyManualPerformanceMode("cpu");
    });

    registerListener("quickRecalibrateAudioBtn", "click", () => {
      if (typeof recalibrateAudioEngineSoft === "function") recalibrateAudioEngineSoft();
    });

    registerListener("quickVisualStressGuardBtn", "click", () => {
      if (typeof visualStressGuardEnabled !== "undefined" && typeof setVisualStressGuardEnabled === "function") {
        setVisualStressGuardEnabled(!visualStressGuardEnabled);
      }
    });
    registerListener("quickRiskSnapshotBtn", "click", () => {
      if (typeof riskRecoveryAutoSnapshotEnabled !== "undefined" && typeof setRiskRecoveryAutoSnapshotEnabled === "function") {
        setRiskRecoveryAutoSnapshotEnabled(!riskRecoveryAutoSnapshotEnabled);
      }
    });
    registerListener("quickLongSessionModeBtn", "click", () => {
      if (typeof longSessionModeEnabled !== "undefined" && typeof setLongSessionModeEnabled === "function") {
        setLongSessionModeEnabled(!longSessionModeEnabled);
      }
    });
    registerListener("quickAudioDiagTopBtn", "click", () => {
      if (typeof runQuickAudioDiagnostic === "function") runQuickAudioDiagnostic();
    });

    registerListener("quickPerfProfileSelect", "change", (event) => {
      if (typeof setPerformanceProfile === "function") setPerformanceProfile(event.target.value);
      if (typeof refreshWorkspaceButtons === "function") refreshWorkspaceButtons();
    });
    registerListener("quickAudioTimingSelect", "change", (event) => {
      if (typeof setAudioTimingMode === "function") setAudioTimingMode(event.target.value, { save: true });
      if (typeof refreshWorkspaceButtons === "function") refreshWorkspaceButtons();
    });
    registerListener("topAudioHealthBadge", "click", () => {
      if (typeof revealPerformanceSection === "function") revealPerformanceSection();
    });
  }

  // ============================================================
  // GRUPO 7: Workspace Integrity Tools
  // ============================================================

  function setupIntegrityTools() {
    const integrityActions = [
      { id: "toolsDiagnoseArrangementBtn", action: "diag-arrangement" },
      { id: "toolsRepairArrangementBtn", action: "repair-arrangement" },
      { id: "toolsDiagnoseMidiBtn", action: "diag-midi" },
      { id: "toolsRepairMidiBtn", action: "repair-midi" },
      { id: "toolsDiagnosePatternBankBtn", action: "diag-pattern-bank" },
      { id: "toolsRepairPatternBankBtn", action: "repair-pattern-bank" },
      { id: "toolsDiagnosePatternWorkspaceBtn", action: "diag-pattern-workspace" },
      { id: "toolsRepairPatternWorkspaceBtn", action: "repair-pattern-workspace" },
      { id: "toolsInspectRoutingBtn", action: "inspect-routing" },
      { id: "toolsRepairRoutingBtn", action: "repair-routing" },
      { id: "toolsRunAllSafeRepairsBtn", action: "repair-all-safe" },
      { id: "toolsExportIntegritySnapshotBtn", action: "export-snapshot" },
    ];

    integrityActions.forEach(({ id, action }) => {
      registerListener(id, "click", () => {
        if (typeof runWorkspaceIntegrityAction === "function") {
          void runWorkspaceIntegrityAction(action);
        }
      });
    });

    registerListener("workspaceIntegrityDetailModeBtn", "click", () => {
      const btn = document.getElementById("workspaceIntegrityDetailModeBtn");
      if (!btn) return;
      btn.dataset.mode = btn.dataset.mode === "full" ? "compact" : "full";
      if (typeof refreshWorkspaceIntegrityDetailMode === "function") refreshWorkspaceIntegrityDetailMode();
    });

    registerListener("workspaceIntegrityClearLogBtn", "click", () => {
      if (typeof clearWorkspaceIntegrityLog === "function") clearWorkspaceIntegrityLog();
    });
  }

  // ============================================================
  // GRUPO 8: Mobile Tools
  // ============================================================

  function setupMobileTools() {
    registerListener("mobileToolFocusMaster", "click", () => {
      if (typeof focusSection === "function") focusSection(".master");
    });
    registerListener("mobileToolFocusAutoDj", "click", () => {
      if (typeof revealAutoDjSection === "function") revealAutoDjSection();
    });
    registerListener("mobileToolTransportMode", "click", () => {
      if (typeof mobileTransportOnlyMode !== "undefined" && typeof setMobileTransportOnlyMode === "function") {
        setMobileTransportOnlyMode(!mobileTransportOnlyMode);
      }
    });
    registerListener("mobileToolPerfBalanced", "click", () => {
      if (typeof setPerformanceProfile === "function") setPerformanceProfile("balanced");
      if (typeof setAudioTimingMode === "function") setAudioTimingMode("auto", { save: true });
    });
    registerListener("mobileToolPerfEco", "click", () => {
      if (typeof setPerformanceProfile === "function") setPerformanceProfile("eco");
      if (typeof setAudioTimingMode === "function") setAudioTimingMode("eco", { save: true });
    });
    registerListener("mobileToolAudioRecal", "click", () => {
      // FIX dead-call: recalibrateAudioSubsystem nunca existió (botón no-op).
      // La recalibración real es el mantenimiento de estabilidad (auto-curación).
      if (typeof runAudioStabilityMaintenanceGuarded === "function") {
        runAudioStabilityMaintenanceGuarded({ aggressive: true, force: true });
      }
    });
  }

  // ============================================================
  // GRUPO 9: Workspace Profiles & Visual Scenes
  // ============================================================

  function setupProfilesAndScenes() {
    registerListener("profileLiveBtn", "click", () => {
      if (typeof applyWorkspaceProfile === "function") applyWorkspaceProfile("live");
    });
    registerListener("profileLiveProBtn", "click", () => {
      if (typeof applyWorkspaceProfile === "function") applyWorkspaceProfile("live-pro");
    });
    registerListener("profileStudioBtn", "click", () => {
      if (typeof applyWorkspaceProfile === "function") applyWorkspaceProfile("studio");
    });
    registerListener("profileDesignBtn", "click", () => {
      if (typeof applyWorkspaceProfile === "function") applyWorkspaceProfile("mobile-fast");
    });

    registerListener("sceneMinimalBtn", "click", () => {
      if (typeof applyVisualScenePreset === "function") applyVisualScenePreset("minimal");
    });
    registerListener("sceneSoundDesignBtn", "click", () => {
      if (typeof applyVisualScenePreset === "function") applyVisualScenePreset("soundDesign");
    });
    registerListener("sceneStudioFocusBtn", "click", () => {
      if (typeof applyVisualScenePreset === "function") applyVisualScenePreset("studioFocus");
    });

    registerListener("startupVisualSceneSelect", "change", (event) => {
      if (typeof state === "undefined") return;
      const nextScene = String(event.target.value || "none");
      state.startupVisualScene = typeof isValidVisualSceneKey === "function" && isValidVisualSceneKey(nextScene)
        ? nextScene : "none";
    });
    registerListener("saveStartupVisualSceneBtn", "click", () => {
      if (typeof state === "undefined") return;
      if (typeof saveStartupVisualScenePreference === "function") saveStartupVisualScenePreference(state.startupVisualScene);
      if (typeof refreshStartupVisualSceneControls === "function") refreshStartupVisualSceneControls();
      if (typeof refreshWorkspaceLayoutStatus === "function" && typeof getVisualSceneLabel === "function") {
        refreshWorkspaceLayoutStatus(`inicio: ${getVisualSceneLabel(state.startupVisualScene)}`);
      }
    });
    registerListener("applyStartupVisualSceneBtn", "click", () => {
      if (typeof applySelectedStartupVisualSceneNow === "function") applySelectedStartupVisualSceneNow();
    });
  }

  // ============================================================
  // GRUPO 10: Workspace Layout
  // ============================================================

  function setupWorkspaceLayout() {
    registerListener("toggleToolsDockBtn", "click", () => {
      if (typeof toggleWorkspaceToolsDock === "function") toggleWorkspaceToolsDock();
    });
    registerListener("resetWorkspaceLayoutBtn", "click", () => {
      if (typeof resetWorkspacePanelsLayout === "function") resetWorkspacePanelsLayout();
    });
    registerListener("saveWorkspaceLayoutBtn", "click", () => {
      const slotValue = document.getElementById("workspaceLayoutSlot")?.value || "L1";
      if (typeof saveWorkspaceLayoutSlot === "function") saveWorkspaceLayoutSlot(slotValue);
    });
    registerListener("loadWorkspaceLayoutBtn", "click", () => {
      const slotValue = document.getElementById("workspaceLayoutSlot")?.value || "L1";
      if (typeof loadWorkspaceLayoutSlot === "function") loadWorkspaceLayoutSlot(slotValue);
    });
    registerListener("clearWorkspaceLayoutBtn", "click", () => {
      const slotValue = document.getElementById("workspaceLayoutSlot")?.value || "L1";
      if (typeof clearWorkspaceLayoutSlot === "function") clearWorkspaceLayoutSlot(slotValue);
    });
  }

  // ============================================================
  // GRUPO 11: Shortcut Editor
  // ============================================================

  function setupShortcutEditor() {
    registerListener("shortcutFilter", "input", () => {
      if (typeof refreshShortcutEditorUi === "function") refreshShortcutEditorUi();
    });
    registerListener("shortcutActionSelect", "change", () => {
      if (typeof refreshShortcutEditorUi === "function") refreshShortcutEditorUi();
    });
    registerListener("shortcutCaptureBtn", "click", () => {
      if (typeof shortcutCaptureArmed !== "undefined") {
        shortcutCaptureArmed = true;
      }
      if (typeof updateShortcutStatus === "function") updateShortcutStatus("pulsa una combinación...");
    });

    registerListener("shortcutStrictModeBtn", "click", () => {
      if (typeof shortcutStrictMode === "undefined") return;
      shortcutStrictMode = !shortcutStrictMode;
      if (typeof saveShortcutStrictMode === "function") saveShortcutStrictMode();
      if (!shortcutStrictMode && typeof shortcutStrictAutofix !== "undefined") {
        shortcutStrictAutofix = false;
        if (typeof saveShortcutStrictAutofix === "function") saveShortcutStrictAutofix();
      }
      if (typeof refreshShortcutEditorUi === "function") refreshShortcutEditorUi();
      if (typeof updateShortcutStatus === "function") {
        updateShortcutStatus(shortcutStrictMode ? "strict activo" : "strict desactivado");
      }
    });

    registerListener("shortcutStrictAutofixBtn", "click", () => {
      if (typeof shortcutStrictMode === "undefined" || typeof shortcutStrictAutofix === "undefined") return;
      if (!shortcutStrictMode) {
        if (typeof updateShortcutStatus === "function") updateShortcutStatus("activa strict para usar auto-fix");
        return;
      }
      shortcutStrictAutofix = !shortcutStrictAutofix;
      if (typeof saveShortcutStrictAutofix === "function") saveShortcutStrictAutofix();
      if (typeof refreshShortcutEditorUi === "function") refreshShortcutEditorUi();
      if (typeof updateShortcutStatus === "function") {
        updateShortcutStatus(shortcutStrictAutofix ? "auto-fix strict activo" : "auto-fix strict desactivado");
      }
    });

    registerListener("shortcutAssignBtn", "click", () => {
      if (typeof shortcutBindings === "undefined" || typeof SHORTCUT_COMMANDS === "undefined") return;
      const actionSelect = document.getElementById("shortcutActionSelect");
      const captureInput = document.getElementById("shortcutCapture");
      const commandId = actionSelect?.value || SHORTCUT_COMMANDS[0].id;
      const spec = typeof normalizeShortcutSpec === "function"
        ? normalizeShortcutSpec(captureInput?.value || "") : "";
      if (!spec) {
        if (typeof updateShortcutStatus === "function") updateShortcutStatus("atajo inválido");
        return;
      }
      const prevBinding = shortcutBindings[commandId] || "";
      shortcutBindings[commandId] = spec;

      if (typeof shortcutStrictMode !== "undefined" && shortcutStrictMode && typeof hasShortcutConflicts === "function" && hasShortcutConflicts(shortcutBindings)) {
        if (typeof shortcutStrictAutofix !== "undefined" && shortcutStrictAutofix && typeof resolveShortcutConflict === "function") {
          const result = resolveShortcutConflict(commandId, "keep-selected");
          if (typeof saveShortcutBindings === "function") saveShortcutBindings();
          if (typeof refreshShortcutEditorUi === "function") refreshShortcutEditorUi();
          if (typeof updateShortcutStatus === "function") {
            updateShortcutStatus(`atajo aplicado con auto-fix: ${commandId} → ${spec} (${result.changed} conflicto(s) limpiado(s))`);
          }
          return;
        }
        shortcutBindings[commandId] = prevBinding;
        if (typeof refreshShortcutEditorUi === "function") refreshShortcutEditorUi();
        if (typeof updateShortcutStatus === "function") updateShortcutStatus("atajo rechazado: conflicto (strict)");
        return;
      }
      if (typeof saveShortcutBindings === "function") saveShortcutBindings();
      if (typeof refreshShortcutEditorUi === "function") refreshShortcutEditorUi();
      if (typeof getShortcutConflictInfo === "function") {
        const conflictPeers = getShortcutConflictInfo().commandConflictMap[commandId] || [];
        if (conflictPeers.length > 0 && typeof getShortcutCommandLabel === "function") {
          if (typeof updateShortcutStatus === "function") {
            updateShortcutStatus(`${commandId} → ${spec} (conflicto con ${conflictPeers.map((id) => getShortcutCommandLabel(id)).join(", ")})`);
          }
        } else {
          if (typeof updateShortcutStatus === "function") updateShortcutStatus(`${commandId} → ${spec}`);
        }
      }
    });

    registerListener("shortcutResolveKeepBtn", "click", () => {
      const actionSelect = document.getElementById("shortcutActionSelect");
      const commandId = actionSelect?.value || "";
      if (typeof resolveShortcutConflict === "function") {
        const result = resolveShortcutConflict(commandId, "keep-selected");
        if (typeof refreshShortcutEditorUi === "function") refreshShortcutEditorUi();
        if (typeof updateShortcutStatus === "function") {
          if (result.changed > 0) {
            updateShortcutStatus(`conflicto resuelto: se limpió ${result.changed} atajo(s) duplicado(s)`);
          } else {
            updateShortcutStatus("sin conflictos para resolver");
          }
        }
      }
    });

    registerListener("shortcutResolveDefaultsBtn", "click", () => {
      const actionSelect = document.getElementById("shortcutActionSelect");
      const commandId = actionSelect?.value || "";
      if (typeof resolveShortcutConflict === "function") {
        const result = resolveShortcutConflict(commandId, "defaults-peers");
        if (typeof refreshShortcutEditorUi === "function") refreshShortcutEditorUi();
        if (typeof updateShortcutStatus === "function") {
          if (result.changed > 0) {
            updateShortcutStatus(`conflicto resuelto: ${result.changed} acción(es) pasaron a default`);
          } else {
            updateShortcutStatus("sin conflictos para resolver");
          }
        }
      }
    });

    registerListener("shortcutResetBtn", "click", () => {
      if (typeof shortcutBindings === "undefined" || typeof SHORTCUT_DEFAULTS === "undefined" || typeof SHORTCUT_COMMANDS === "undefined") return;
      const actionSelect = document.getElementById("shortcutActionSelect");
      const commandId = actionSelect?.value || SHORTCUT_COMMANDS[0].id;
      shortcutBindings[commandId] = SHORTCUT_DEFAULTS[commandId] || shortcutBindings[commandId];
      if (typeof saveShortcutBindings === "function") saveShortcutBindings();
      if (typeof refreshShortcutEditorUi === "function") refreshShortcutEditorUi();
      if (typeof updateShortcutStatus === "function") updateShortcutStatus(`${commandId} reseteado`);
    });

    registerListener("shortcutResetAllBtn", "click", () => {
      if (typeof SHORTCUT_DEFAULTS === "undefined") return;
      shortcutBindings = { ...SHORTCUT_DEFAULTS };
      if (typeof saveShortcutBindings === "function") saveShortcutBindings();
      if (typeof refreshShortcutEditorUi === "function") refreshShortcutEditorUi();
      if (typeof updateShortcutStatus === "function") updateShortcutStatus("todos reseteados");
    });

    registerListener("shortcutExportProfileBtn", "click", () => {
      if (typeof exportControlProfilesPack === "function") exportControlProfilesPack();
    });
    registerListener("shortcutImportProfileBtn", "click", () => {
      document.getElementById("shortcutImportProfileInput")?.click();
    });
    registerListener("shortcutImportProfileInput", "change", (event) => {
      const file = event.target?.files?.[0];
      if (typeof importControlProfilesPack === "function") importControlProfilesPack(file);
      event.target.value = "";
    });
  }

  // ============================================================
  // GRUPO 12: Quick Dock
  // ============================================================

  function setupQuickDock() {
    registerListener("dockPlayBtn", "click", () => {
      if (typeof state === "undefined") return;
      if (state.playing) {
        document.getElementById("stopBtn")?.click();
      } else {
        document.getElementById("playBtn")?.click();
      }
    });

    registerListener("dockRecBtn", "click", () => {
      document.getElementById("recBtn")?.click();
    });
    registerListener("dockAutoDjBtn", "click", () => {
      if (typeof revealAutoDjSection === "function") revealAutoDjSection();
    });
    registerListener("dockRecalibrateAudioBtn", "click", () => {
      if (typeof recalibrateAudioEngineSoft === "function") recalibrateAudioEngineSoft();
    });
    registerListener("dockRitualBtn", "click", () => {
      document.getElementById("styleRitualDroneBtn")?.click();
    });
    registerListener("dockMapBtn", "click", () => {
      document.getElementById("sonifyApplyBtn")?.click();
    });
    registerListener("dockDroneBtn", "click", () => {
      document.getElementById("sonifyDroneBtn")?.click();
    });

    registerListener("dockRandomBtn", "click", () => {
      if (typeof TRACKS === "undefined" || typeof STEPS === "undefined" || typeof state === "undefined") return;
      TRACKS.forEach(track => {
        if (state.lockedTracks?.has(track)) return;
        for (let i = 0; i < STEPS; i++) {
          state.patterns[track][i] = Math.random() > 0.65 ? 1 : 0;
        }
      });
      if (typeof requestStepGridVisualRefresh === "function") requestStepGridVisualRefresh();
      if (typeof pushUndoState === "function") pushUndoState("Random patterns");
    });

    registerListener("dockClearBtn", "click", () => {
      if (typeof TRACKS === "undefined" || typeof STEPS === "undefined" || typeof state === "undefined") return;
      TRACKS.forEach(track => {
        if (state.lockedTracks?.has(track)) return;
        for (let i = 0; i < STEPS; i++) {
          state.patterns[track][i] = 0;
        }
      });
      if (typeof requestStepGridVisualRefresh === "function") requestStepGridVisualRefresh();
      if (typeof pushUndoState === "function") pushUndoState("Clear patterns");
    });

    registerListener("dockBpmInput", "input", (event) => {
      if (typeof state === "undefined") return;
      const newBpm = Math.max(60, Math.min(200, Number(event.target.value) || 120));
      state.bpm = newBpm;
      if (typeof setElementValue === "function") setElementValue("tempo", newBpm);
      const tempoValueEl = document.getElementById("tempoValue");
      if (tempoValueEl) tempoValueEl.textContent = newBpm;
      if (typeof applyBpm === "function") applyBpm(newBpm);
    });

    registerListener("dockUndoBtn", "click", () => {
      document.getElementById("undoBtn")?.click();
    });
    registerListener("dockRedoBtn", "click", () => {
      document.getElementById("redoBtn")?.click();
    });
  }

  // ============================================================
  // API PÚBLICA
  // ============================================================

  function init() {
    if (isInitialized) {
      console.warn("[WorkspaceControls] Ya inicializado, usa refresh() para reinicializar");
      return;
    }

    setupLiveControlMidi();
    setupStylePresets();
    setupViewWorkflowModes();
    setupUiSettings();
    setupSectionControls();
    setupPerformanceControls();
    setupIntegrityTools();
    setupMobileTools();
    setupProfilesAndScenes();
    setupWorkspaceLayout();
    setupShortcutEditor();
    setupQuickDock();

    isInitialized = true;
    console.log(`[WorkspaceControls] Inicializado: ${listenerRegistry.size} listeners registrados`);
  }

  function destroy() {
    removeAllListeners();
    isInitialized = false;
    console.log("[WorkspaceControls] Destruido: todos los listeners removidos");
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

  window.WorkspaceControls = {
    init,
    destroy,
    refresh,
    getStats,
    get isActive() {
      return isInitialized;
    },
  };
})();
