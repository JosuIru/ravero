/**
 * AUTO-MIGRATED: getWorkspaceUiPayload (Fase 3)
 */
(function() {
  'use strict';

  function getWorkspaceUiPayload() {
    const panelState = captureWorkspacePanelState();
    return {
      performanceProfile,
      audioTimingMode,
      performanceManualMode,
      visualStressGuardEnabled,
      riskRecoveryAutoSnapshotEnabled,
      longSessionModeEnabled,
      workspaceModePreset,
      workspaceProfilePreset,
      mobileTransportOnlyMode,
      workspaceToolsDockWidth,
      workspaceToolsSearchQuery,
      performanceMonitorHubTab,
      performanceDiagnosticsExpanded,
      autoDjDiagnosticsExpanded,
      liveControlDiagnosticsExpanded,
      instrumentDiagnosticsExpanded,
      workflowMode: workspaceWorkflowMode,
      viewMode: state.viewMode,
      detailMode: state.detailMode,
      uiTier: state.uiTier,
      uiLanguage: state.uiLanguage,
      tooltipEnabled: Boolean(state.tooltipEnabled),
      tooltipDensity: state.tooltipDensity,
      calmMode: state.calmMode,
      hoverAssistEnabled: Boolean(state.hoverAssistEnabled),
      hoverAssistScale: clamp(Number(state.hoverAssistScale) || 1.22, 1, 1.6),
      showPerformanceHud: state.showPerformanceHud,
      showMasterSection: state.showMasterSection,
      showInstrumentSection: state.showInstrumentSection,
      showLabSection: state.showLabSection,
      toolsDocked: state.toolsDocked,
      focusedPanel: state.focusedPanel,
      panelBasic: Array.from(state.panelBasic),
      panelPinned: state.panelPinned,
      masterSectionCollapsed: state.masterSectionCollapsed,
      panelSectionCollapsed: state.panelSectionCollapsed,
      startupVisualScene: state.startupVisualScene,
      uiTheme: state.uiTheme,
      panelOrder: panelState.order,
      panelMinimized: panelState.minimized,
      panelHeights: panelState.heights,
      masterPanelMuted: Boolean(state.masterPanelMuted),
      harmonyApplyMixerBase: Boolean(state.harmonyApplyMixerBase),
    };
  }

  window.getWorkspaceUiPayload = getWorkspaceUiPayload;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getWorkspaceUiPayload cargado');
})();
