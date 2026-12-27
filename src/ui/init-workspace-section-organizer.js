/**
 * AUTO-MIGRATED: initWorkspacePanelSectionOrganizer (Fase 3)
 */
(function() {
  'use strict';

  function initWorkspacePanelSectionOrganizer(panelKey) {
    const defs = WORKSPACE_PANEL_SECTION_DEFS[panelKey];
    if (!Array.isArray(defs) || defs.length === 0) return;
    const panel = document.querySelector(`.workspace-panel[data-panel="${panelKey}"]`);
    if (!panel) return;
    defs.forEach((entry) => {
      const body = panel.querySelector(entry.selector);
      if (!body) return;
      body.dataset.workspaceSectionBody = entry.key;
      if (panel.querySelector(`[data-workspace-section-toggle="${entry.key}"]`)) return;
      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "workspace-section-toggle";
      toggle.dataset.workspaceSectionToggle = entry.key;
      toggle.innerHTML = `<span>${entry.label}</span><span class="workspace-section-chevron">▾</span>`;
      toggle.addEventListener("click", () => {
        const stateKey = getWorkspaceSectionStateKey(panelKey, entry.key);
        const collapsed = !state.panelSectionCollapsed?.[stateKey];
        state.panelSectionCollapsed = {
          ...(state.panelSectionCollapsed || {}),
          [stateKey]: collapsed,
        };
        applyWorkspacePanelSectionOrganizerState(panelKey);
        saveWorkspaceUiState();
      });
      body.parentNode?.insertBefore(toggle, body);
    });
  }

  window.initWorkspacePanelSectionOrganizer = initWorkspacePanelSectionOrganizer;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] initWorkspacePanelSectionOrganizer cargado');
})();
