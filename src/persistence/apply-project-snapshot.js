/**
 * AUTO-MIGRATED: applyProjectSnapshot (Fase 3)
 */
(function() {
  'use strict';

  function applyProjectSnapshot(snapshot, options = {}) {
    if (!snapshot) return;
    const { skipHistory = false } = options;
    applyingProjectSnapshot = true;
    try {
      if (snapshot.preset) applyPreset(snapshot.preset);
      if (snapshot.scenes && typeof snapshot.scenes === "object") {
        state.scenes = {
          A: snapshot.scenes.A ?? null,
          B: snapshot.scenes.B ?? null,
          C: snapshot.scenes.C ?? null,
        };
        refreshSceneButtons();
      }
  
      if (snapshot.clip && typeof snapshot.clip === "object") {
        if (typeof snapshot.clip.armed === "boolean") state.clipArmed = snapshot.clip.armed;
        if (typeof snapshot.clip.enabled === "boolean") state.clipEnabled = snapshot.clip.enabled;
        if (Array.isArray(snapshot.clip.notes) && snapshot.clip.notes.length === STEPS) {
          state.clipNotes = snapshot.clip.notes.map((note) => {
            if (!note || !Number.isFinite(note.midi)) return null;
            return {
              midi: Number(note.midi),
              notes: Array.isArray(note.notes)
                ? note.notes.filter((value) => Number.isFinite(value)).map((value) => Number(value))
                : null,
              velocity: Number.isFinite(note.velocity) ? Number(note.velocity) : 1,
              duration: Number.isFinite(note.duration) ? Number(note.duration) : 0.82,
              offset: Number.isFinite(note.offset) ? Number(note.offset) : 0,
            };
          });
        }
        if (typeof snapshot.clip.mode === "string") {
          state.clipMelodyDirectMode = snapshot.clip.mode === "melody";
        }
        refreshClipButtons();
        updateClipStatus();
      }
  
      if (snapshot.arrangement && typeof snapshot.arrangement === "object") {
        if (typeof snapshot.arrangement.enabled === "boolean") state.arrangementEnabled = snapshot.arrangement.enabled;
        if (typeof snapshot.arrangement.sectionName === "string") state.arrangementSectionName = snapshot.arrangement.sectionName;
        refreshArrangementButton();
        updateArrangementLabel(state.arrangementEnabled ? state.arrangementSectionName || "Loop" : "Loop");
      }

      if (snapshot.autoComposer && typeof snapshot.autoComposer === "object") {
        const composer = snapshot.autoComposer;
        if (typeof composer.enabled === "boolean") state.autoComposerEnabled = composer.enabled;
        if (typeof composer.genre === "string") window.setAutoComposerGenre(composer.genre, { mode: "system" });
        if (typeof composer.scale === "string") state.autoComposerScale = composer.scale;
        if (Number.isFinite(composer.intensity)) state.autoComposerIntensity = Number(composer.intensity);
        if (Number.isFinite(composer.energy)) state.autoComposerEnergy = Number(composer.energy);
        if (typeof composer.songForm === "string") state.autoComposerSongForm = composer.songForm;
        if (typeof composer.macroPhase === "string") state.autoComposerMacroPhase = composer.macroPhase;
        if (typeof composer.instrumentRole === "string") state.autoComposerInstrumentRole = composer.instrumentRole;
        if (composer.phrasePlan && typeof composer.phrasePlan === "object") {
          state.phrasePlan = structuredClone(composer.phrasePlan);
        }
        if (composer.activePhrase && typeof composer.activePhrase === "object") {
          state.autoComposerActivePhrase = structuredClone(composer.activePhrase);
        }
        if (composer.bandPhrasePlan && typeof composer.bandPhrasePlan === "object") {
          state.bandPhrasePlan = structuredClone(composer.bandPhrasePlan);
        }
        if (composer.songPlan && typeof composer.songPlan === "object") {
          state.autoComposerSongPlan = structuredClone(composer.songPlan);
        }
      }
  
      if (snapshot.status && typeof snapshot.status === "object") {
        if (typeof snapshot.status.styleLabel === "string") state.currentStyleLabel = snapshot.status.styleLabel;
        if (Number.isFinite(snapshot.status.lastSonifyPatchAt)) state.lastSonifyPatchAt = snapshot.status.lastSonifyPatchAt;
      }
  
      if (snapshot.channelFlags && typeof snapshot.channelFlags === "object") {
        if (Array.isArray(snapshot.channelFlags.muted)) {
          state.muted = new Set(
            snapshot.channelFlags.muted
              .map((t) => String(t || "").trim())
              .filter(Boolean),
          );
        }
        if (Array.isArray(snapshot.channelFlags.soloed)) {
          state.soloed = new Set(
            snapshot.channelFlags.soloed
              .map((t) => String(t || "").trim())
              .filter(Boolean),
          );
        }
        if (Array.isArray(snapshot.channelFlags.cueed)) {
          state.cueTracks = new Set(
            snapshot.channelFlags.cueed
              .map((t) => String(t || "").trim())
              .filter(Boolean),
          );
        }
        updateCueRouting();
      }
  
      if (snapshot.workspaceUi && typeof snapshot.workspaceUi === "object") {
        if (typeof snapshot.workspaceUi.workflowMode === "string") {
          workspaceWorkflowMode = ["mixed", "create", "config"].includes(snapshot.workspaceUi.workflowMode)
            ? snapshot.workspaceUi.workflowMode
            : "mixed";
        }
        if (typeof snapshot.workspaceUi.workspaceModePreset !== "string") {
          workspaceModePreset = workspaceWorkflowMode === "create"
            ? "edit"
            : (workspaceWorkflowMode === "config" ? "performance" : "production");
        }
        if (typeof snapshot.workspaceUi.workspaceProfilePreset === "string") {
          workspaceProfilePreset = ["live", "live-pro", "studio", "mobile-fast"].includes(snapshot.workspaceUi.workspaceProfilePreset)
            ? snapshot.workspaceUi.workspaceProfilePreset
            : "studio";
        } else {
          workspaceProfilePreset = workspaceModePreset === "performance"
            ? "live"
            : (workspaceModePreset === "edit" ? "mobile-fast" : "studio");
        }
        if (typeof snapshot.workspaceUi.performanceProfile === "string") {
          setPerformanceProfile(snapshot.workspaceUi.performanceProfile);
        }
        if (typeof snapshot.workspaceUi.audioTimingMode === "string") {
          setAudioTimingMode(snapshot.workspaceUi.audioTimingMode);
        }
        if (typeof snapshot.workspaceUi.performanceManualMode === "string") {
          performanceManualMode = isValidPerformanceManualMode(snapshot.workspaceUi.performanceManualMode)
            ? snapshot.workspaceUi.performanceManualMode
            : "auto";
          performanceAutoOptimizeEnabled = performanceManualMode === "auto";
        }
        if (typeof snapshot.workspaceUi.visualStressGuardEnabled === "boolean") {
          visualStressGuardEnabled = snapshot.workspaceUi.visualStressGuardEnabled;
        }
        if (typeof snapshot.workspaceUi.riskRecoveryAutoSnapshotEnabled === "boolean") {
          riskRecoveryAutoSnapshotEnabled = snapshot.workspaceUi.riskRecoveryAutoSnapshotEnabled;
        }
        if (typeof snapshot.workspaceUi.longSessionModeEnabled === "boolean") {
          longSessionModeEnabled = snapshot.workspaceUi.longSessionModeEnabled;
        }
        if (typeof snapshot.workspaceUi.workspaceModePreset === "string") {
          workspaceModePreset = ["production", "performance", "edit"].includes(snapshot.workspaceUi.workspaceModePreset)
            ? snapshot.workspaceUi.workspaceModePreset
            : "production";
        }
        if (typeof snapshot.workspaceUi.performanceMonitorHubTab === "string") {
          performanceMonitorHubTab = ["audio", "cpu", "guard"].includes(snapshot.workspaceUi.performanceMonitorHubTab)
            ? snapshot.workspaceUi.performanceMonitorHubTab
            : "audio";
        }
        if (Number.isFinite(snapshot.workspaceUi.workspaceToolsDockWidth)) {
          workspaceToolsDockWidth = Math.max(320, Math.min(920, Number(snapshot.workspaceUi.workspaceToolsDockWidth)));
        }
        if (typeof snapshot.workspaceUi.workspaceToolsSearchQuery === "string") {
          workspaceToolsSearchQuery = snapshot.workspaceUi.workspaceToolsSearchQuery.slice(0, 80);
        }
        if (typeof snapshot.workspaceUi.performanceDiagnosticsExpanded === "boolean") {
          performanceDiagnosticsExpanded = snapshot.workspaceUi.performanceDiagnosticsExpanded;
        }
        if (typeof snapshot.workspaceUi.autoDjDiagnosticsExpanded === "boolean") {
          autoDjDiagnosticsExpanded = snapshot.workspaceUi.autoDjDiagnosticsExpanded;
        }
        if (typeof snapshot.workspaceUi.liveControlDiagnosticsExpanded === "boolean") {
          liveControlDiagnosticsExpanded = snapshot.workspaceUi.liveControlDiagnosticsExpanded;
        }
        if (typeof snapshot.workspaceUi.instrumentDiagnosticsExpanded === "boolean") {
          instrumentDiagnosticsExpanded = snapshot.workspaceUi.instrumentDiagnosticsExpanded;
        }
        if (snapshot.workspaceUi.viewMode === "full" || snapshot.workspaceUi.viewMode === "compact" || snapshot.workspaceUi.viewMode === "steps") {
          state.viewMode = snapshot.workspaceUi.viewMode;
        }
        if (snapshot.workspaceUi.detailMode === "basic" || snapshot.workspaceUi.detailMode === "advanced") {
          state.detailMode = snapshot.workspaceUi.detailMode;
        }
        if (isValidUiTier(snapshot.workspaceUi.uiTier)) state.uiTier = snapshot.workspaceUi.uiTier;
        if (typeof snapshot.workspaceUi.tooltipEnabled === "boolean") state.tooltipEnabled = snapshot.workspaceUi.tooltipEnabled;
        if (isValidTooltipDensity(snapshot.workspaceUi.tooltipDensity)) state.tooltipDensity = snapshot.workspaceUi.tooltipDensity;
        if (typeof snapshot.workspaceUi.calmMode === "boolean") state.calmMode = snapshot.workspaceUi.calmMode;
        if (typeof snapshot.workspaceUi.hoverAssistEnabled === "boolean") state.hoverAssistEnabled = snapshot.workspaceUi.hoverAssistEnabled;
        if (Number.isFinite(snapshot.workspaceUi.hoverAssistScale)) state.hoverAssistScale = clamp(Number(snapshot.workspaceUi.hoverAssistScale), 1, 1.6);
        if (typeof snapshot.workspaceUi.showPerformanceHud === "boolean") state.showPerformanceHud = snapshot.workspaceUi.showPerformanceHud;
        if (typeof snapshot.workspaceUi.showMasterSection === "boolean") state.showMasterSection = snapshot.workspaceUi.showMasterSection;
        if (typeof snapshot.workspaceUi.showInstrumentSection === "boolean") state.showInstrumentSection = snapshot.workspaceUi.showInstrumentSection;
        if (typeof snapshot.workspaceUi.showLabSection === "boolean") state.showLabSection = snapshot.workspaceUi.showLabSection;
        if (typeof snapshot.workspaceUi.toolsDocked === "boolean") state.toolsDocked = snapshot.workspaceUi.toolsDocked;
        if (typeof snapshot.workspaceUi.focusedPanel === "string" && WORKSPACE_PANEL_KEYS_SET.has(snapshot.workspaceUi.focusedPanel)) {
          state.focusedPanel = snapshot.workspaceUi.focusedPanel;
        }
        if (Array.isArray(snapshot.workspaceUi.panelBasic)) {
          state.panelBasic = new Set(snapshot.workspaceUi.panelBasic.filter((key) => WORKSPACE_PANEL_KEYS_SET.has(key)));
        }
        if (snapshot.workspaceUi.panelPinned && typeof snapshot.workspaceUi.panelPinned === "object") {
          state.panelPinned = Object.fromEntries(
            Object.entries(snapshot.workspaceUi.panelPinned).filter(
              ([key, slot]) => WORKSPACE_PANEL_KEYS_SET.has(key) && WORKSPACE_PIN_SLOTS_SET.has(slot),
            ),
          );
        }
        if (snapshot.workspaceUi.masterSectionCollapsed && typeof snapshot.workspaceUi.masterSectionCollapsed === "object") {
          state.masterSectionCollapsed = Object.fromEntries(
            Object.entries(snapshot.workspaceUi.masterSectionCollapsed).filter(
              ([key, value]) => MASTER_SECTION_DEFS.some((entry) => entry.key === key) && typeof value === "boolean",
            ),
          );
        }
        if (snapshot.workspaceUi.panelSectionCollapsed && typeof snapshot.workspaceUi.panelSectionCollapsed === "object") {
          state.panelSectionCollapsed = Object.fromEntries(
            Object.entries(snapshot.workspaceUi.panelSectionCollapsed).filter(([key, value]) => {
              if (typeof value !== "boolean") return false;
              const [panelKey, sectionKey] = String(key).split(":");
              const defs = WORKSPACE_PANEL_SECTION_DEFS[panelKey];
              return Boolean(defs && defs.some((entry) => entry.key === sectionKey));
            }),
          );
        }
        if (isValidVisualSceneKey(snapshot.workspaceUi.startupVisualScene)) {
          state.startupVisualScene = snapshot.workspaceUi.startupVisualScene;
        }
        if (isValidUiTheme(snapshot.workspaceUi.uiTheme)) {
          state.uiTheme = snapshot.workspaceUi.uiTheme;
        }
        if (Array.isArray(snapshot.workspaceUi.panelOrder)) {
          const filtered = snapshot.workspaceUi.panelOrder.filter((key) => WORKSPACE_PANEL_KEYS_SET.has(key));
          if (filtered.length > 0) {
            const missing = WORKSPACE_PANEL_KEYS.filter((key) => !filtered.includes(key));
            state.panelOrder = [...filtered, ...missing];
          }
        }
        if (Array.isArray(snapshot.workspaceUi.panelMinimized)) {
          state.panelMinimized = new Set(snapshot.workspaceUi.panelMinimized.filter((key) => WORKSPACE_PANEL_KEYS_SET.has(key)));
        }
        if (snapshot.workspaceUi.panelHeights && typeof snapshot.workspaceUi.panelHeights === "object") {
          state.panelHeights = Object.fromEntries(
            Object.entries(snapshot.workspaceUi.panelHeights).filter(([key, value]) => WORKSPACE_PANEL_KEYS_SET.has(key) && Number(value) > 0),
          );
        }
        if (typeof snapshot.workspaceUi.masterPanelMuted === "boolean") state.masterPanelMuted = snapshot.workspaceUi.masterPanelMuted;
        applyWorkspacePanelState();
        refreshWorkspacePanelControls();
        applyWorkspaceUiState();
      }
  
      if (snapshot.modules && typeof snapshot.modules === "object") {
        pendingModuleSnapshot = structuredClone(snapshot.modules);
        if (pendingModuleSnapshot.sceneRecall && typeof pendingModuleSnapshot.sceneRecall === "object") {
          if (typeof pendingModuleSnapshot.sceneRecall.smooth === "boolean") state.sceneRecallSmooth = pendingModuleSnapshot.sceneRecall.smooth;
          if (Number.isFinite(pendingModuleSnapshot.sceneRecall.transitionMs)) state.sceneTransitionMs = Number(pendingModuleSnapshot.sceneRecall.transitionMs);
        }
        if (pendingModuleSnapshot.external && typeof pendingModuleSnapshot.external === "object") {
          if (typeof pendingModuleSnapshot.external.wsUrl === "string") {
            externalLiveControl.wsUrl = pendingModuleSnapshot.external.wsUrl;
            const wsInput = document.getElementById("liveWsUrl");
            if (wsInput) wsInput.value = externalLiveControl.wsUrl;
          }
          if (typeof pendingModuleSnapshot.external.midiLearnTarget === "string") {
            setMidiLearnTarget(pendingModuleSnapshot.external.midiLearnTarget, "snapshot");
          }
        }
        if (moduleStatesReady) applyPendingModuleSnapshot();
      }
      refreshSceneRecallControls();
  
      TRACKS.forEach((track) => updateChannelButtonState(track));
      updateStatusStrip();
    } finally {
      applyingProjectSnapshot = false;
    }
  
    if (!skipHistory) pushHistorySnapshot(true);
  }

  window.applyProjectSnapshot = applyProjectSnapshot;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyProjectSnapshot cargado');
})();
