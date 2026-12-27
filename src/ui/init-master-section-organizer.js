/**
 * AUTO-MIGRATED: initMasterSectionOrganizer (Fase 3)
 */
(function() {
  'use strict';

  function initMasterSectionOrganizer() {
    const master = document.querySelector('.master.workspace-panel[data-panel="master"]');
    if (!master) return;
    MASTER_SECTION_DEFS.forEach((entry) => {
      const body = master.querySelector(entry.selector);
      if (!body) return;
      body.dataset.masterSectionBody = entry.key;
      if (master.querySelector(`[data-master-section-toggle="${entry.key}"]`)) return;
      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "master-section-toggle";
      toggle.dataset.masterSectionToggle = entry.key;
      toggle.innerHTML = `<span>${entry.label}</span><span class="master-section-chevron">▾</span>`;
      toggle.addEventListener("click", () => {
        const collapsed = !state.masterSectionCollapsed?.[entry.key];
        state.masterSectionCollapsed = {
          ...(state.masterSectionCollapsed || {}),
          [entry.key]: collapsed,
        };
        applyMasterSectionOrganizerState();
        saveWorkspaceUiState();
      });
      body.parentNode?.insertBefore(toggle, body);
    });
  }

  window.initMasterSectionOrganizer = initMasterSectionOrganizer;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] initMasterSectionOrganizer cargado');
})();
