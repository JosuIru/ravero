/**
 * AUTO-MIGRATED: applyWorkspaceUiPayload (Fase 3)
 */
(function() {
  'use strict';

  function applyWorkspaceUiPayload(payload) {
    if (!payload || typeof payload !== "object") return;
    if (typeof payload.performanceProfile === "string") {
      setPerformanceProfile(payload.performanceProfile);
    }
    if (typeof payload.audioTimingMode === "string") {
      setAudioTimingMode(payload.audioTimingMode);
    }
    if (typeof payload.performanceManualMode === "string") {
      performanceManualMode = isValidPerformanceManualMode(payload.performanceManualMode) ? payload.performanceManualMode : "auto";
      performanceAutoOptimizeEnabled = performanceManualMode === "auto";
    }
    if (typeof payload.visualStressGuardEnabled === "boolean") {
      visualStressGuardEnabled = payload.visualStressGuardEnabled;
    }
    if (typeof payload.riskRecoveryAutoSnapshotEnabled === "boolean") {
      riskRecoveryAutoSnapshotEnabled = payload.riskRecoveryAutoSnapshotEnabled;
    }
    if (typeof payload.longSessionModeEnabled === "boolean") {
      longSessionModeEnabled = payload.longSessionModeEnabled;
    }
    if (typeof payload.workspaceModePreset === "string") {
      workspaceModePreset = ["production", "performance", "edit"].includes(payload.workspaceModePreset)
        ? payload.workspaceModePreset
        : "production";
    }
    if (typeof payload.workspaceProfilePreset === "string") {
      workspaceProfilePreset = ["live", "live-pro", "studio", "mobile-fast"].includes(payload.workspaceProfilePreset)
        ? payload.workspaceProfilePreset
        : "studio";
    }
    if (typeof payload.mobileTransportOnlyMode === "boolean") {
      mobileTransportOnlyMode = payload.mobileTransportOnlyMode;
    }
    if (Number.isFinite(payload.workspaceToolsDockWidth)) {
      workspaceToolsDockWidth = Math.max(320, Math.min(920, Number(payload.workspaceToolsDockWidth)));
    }
    if (typeof payload.workspaceToolsSearchQuery === "string") {
      workspaceToolsSearchQuery = payload.workspaceToolsSearchQuery.slice(0, 80);
    }
    if (typeof payload.performanceMonitorHubTab === "string") {
      performanceMonitorHubTab = ["audio", "cpu", "guard"].includes(payload.performanceMonitorHubTab)
        ? payload.performanceMonitorHubTab
        : "audio";
    }
    if (typeof payload.performanceDiagnosticsExpanded === "boolean") {
      performanceDiagnosticsExpanded = payload.performanceDiagnosticsExpanded;
    }
    if (typeof payload.autoDjDiagnosticsExpanded === "boolean") {
      autoDjDiagnosticsExpanded = payload.autoDjDiagnosticsExpanded;
    }
    if (typeof payload.liveControlDiagnosticsExpanded === "boolean") {
      liveControlDiagnosticsExpanded = payload.liveControlDiagnosticsExpanded;
    }
    if (typeof payload.instrumentDiagnosticsExpanded === "boolean") {
      instrumentDiagnosticsExpanded = payload.instrumentDiagnosticsExpanded;
    }
    if (typeof payload.workflowMode === "string") {
      workspaceWorkflowMode = ["mixed", "create", "config"].includes(payload.workflowMode) ? payload.workflowMode : "mixed";
    }
    if (typeof payload.workspaceModePreset !== "string") {
      workspaceModePreset = workspaceWorkflowMode === "create"
        ? "edit"
        : (workspaceWorkflowMode === "config" ? "performance" : "production");
    }
    if (typeof payload.workspaceProfilePreset !== "string") {
      workspaceProfilePreset = workspaceModePreset === "performance"
        ? "live"
        : (workspaceModePreset === "edit" ? "mobile-fast" : "studio");
    }
    if (payload.viewMode === "full" || payload.viewMode === "compact" || payload.viewMode === "steps") state.viewMode = payload.viewMode;
    if (payload.detailMode === "basic" || payload.detailMode === "advanced") state.detailMode = payload.detailMode;
    if (isValidUiTier(payload.uiTier)) state.uiTier = payload.uiTier;
    if (typeof payload.tooltipEnabled === "boolean") state.tooltipEnabled = payload.tooltipEnabled;
    if (isValidTooltipDensity(payload.tooltipDensity)) state.tooltipDensity = payload.tooltipDensity;
    if (typeof payload.calmMode === "boolean") state.calmMode = payload.calmMode;
    if (typeof payload.hoverAssistEnabled === "boolean") state.hoverAssistEnabled = payload.hoverAssistEnabled;
    if (Number.isFinite(payload.hoverAssistScale)) state.hoverAssistScale = clamp(Number(payload.hoverAssistScale), 1, 1.6);
    if (typeof payload.showPerformanceHud === "boolean") state.showPerformanceHud = payload.showPerformanceHud;
    if (typeof payload.showMasterSection === "boolean") state.showMasterSection = payload.showMasterSection;
    if (typeof payload.showInstrumentSection === "boolean") state.showInstrumentSection = payload.showInstrumentSection;
    if (typeof payload.showLabSection === "boolean") state.showLabSection = payload.showLabSection;
    if (typeof payload.toolsDocked === "boolean") state.toolsDocked = payload.toolsDocked;
    if (typeof payload.focusedPanel === "string" && WORKSPACE_PANEL_KEYS_SET.has(payload.focusedPanel)) {
      state.focusedPanel = payload.focusedPanel;
    }
    if (Array.isArray(payload.panelBasic)) {
      state.panelBasic = new Set(payload.panelBasic.filter((key) => WORKSPACE_PANEL_KEYS_SET.has(key)));
    }
    if (payload.panelPinned && typeof payload.panelPinned === "object") {
      state.panelPinned = Object.fromEntries(
        Object.entries(payload.panelPinned).filter(
          ([key, slot]) => WORKSPACE_PANEL_KEYS_SET.has(key) && WORKSPACE_PIN_SLOTS_SET.has(slot),
        ),
      );
    }
    if (payload.masterSectionCollapsed && typeof payload.masterSectionCollapsed === "object") {
      state.masterSectionCollapsed = Object.fromEntries(
        Object.entries(payload.masterSectionCollapsed).filter(
          ([key, value]) => MASTER_SECTION_DEFS.some((entry) => entry.key === key) && typeof value === "boolean",
        ),
      );
    }
    if (payload.panelSectionCollapsed && typeof payload.panelSectionCollapsed === "object") {
      state.panelSectionCollapsed = Object.fromEntries(
        Object.entries(payload.panelSectionCollapsed).filter(([key, value]) => {
          if (typeof value !== "boolean") return false;
          const [panelKey, sectionKey] = String(key).split(":");
          const defs = WORKSPACE_PANEL_SECTION_DEFS[panelKey];
          return Boolean(defs && defs.some((entry) => entry.key === sectionKey));
        }),
      );
    }
    if (isValidVisualSceneKey(payload.startupVisualScene)) {
      state.startupVisualScene = payload.startupVisualScene;
    }
    if (isValidUiTheme(payload.uiTheme)) state.uiTheme = payload.uiTheme;
    if (Array.isArray(payload.panelOrder)) {
      const filtered = payload.panelOrder.filter((key) => WORKSPACE_PANEL_KEYS_SET.has(key));
      if (filtered.length) {
        const missing = WORKSPACE_PANEL_KEYS.filter((key) => !filtered.includes(key));
        state.panelOrder = [...filtered, ...missing];
      }
    }
    if (Array.isArray(payload.panelMinimized)) {
      state.panelMinimized = new Set(payload.panelMinimized.filter((key) => WORKSPACE_PANEL_KEYS_SET.has(key)));
    }
    if (payload.panelHeights && typeof payload.panelHeights === "object") {
      state.panelHeights = Object.fromEntries(
        Object.entries(payload.panelHeights).filter(([key, value]) => WORKSPACE_PANEL_KEYS_SET.has(key) && Number(value) > 0),
      );
    }
    if (typeof payload.masterPanelMuted === "boolean") state.masterPanelMuted = payload.masterPanelMuted;
    if (typeof payload.harmonyApplyMixerBase === "boolean") state.harmonyApplyMixerBase = payload.harmonyApplyMixerBase;
  }

  window.applyWorkspaceUiPayload = applyWorkspaceUiPayload;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyWorkspaceUiPayload cargado');
})();
