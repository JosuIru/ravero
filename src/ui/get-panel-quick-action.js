/**
 * AUTO-MIGRATED: getPanelQuickActionActive (Fase 3)
 */
(function() {
  'use strict';

  function getPanelQuickActionActive(panelKey, action) {
    const getCollapsed = (sectionKey) => {
      if (panelKey === "master") return Boolean(state.masterSectionCollapsed?.[sectionKey]);
      return Boolean(state.panelSectionCollapsed?.[getWorkspaceSectionStateKey(panelKey, sectionKey)]);
    };
    if (panelKey === "master") {
      if (action === "focus-essential") return !getCollapsed("mix") && getCollapsed("perf") && getCollapsed("utility") && getCollapsed("meters");
      if (action === "focus-performance") return getCollapsed("mix") && !getCollapsed("perf");
      if (action === "expand-all") return !getCollapsed("mix") && !getCollapsed("perf") && !getCollapsed("utility") && !getCollapsed("meters");
      return false;
    }
    if (panelKey === "autodj") {
      if (action === "focus-essential") return !getCollapsed("engine") && getCollapsed("mood") && getCollapsed("arrange");
      if (action === "focus-mood") return getCollapsed("engine") && !getCollapsed("mood");
      if (action === "expand-all") return !getCollapsed("engine") && !getCollapsed("mood") && !getCollapsed("arrange");
      return false;
    }
    if (panelKey === "instrument") {
      if (action === "focus-essential") return !getCollapsed("synth") && getCollapsed("sampler") && !getCollapsed("piano");
      if (action === "focus-sampler") return getCollapsed("synth") && !getCollapsed("sampler");
      if (action === "focus-clip") return getCollapsed("synth") && !getCollapsed("clip");
      return false;
    }
    if (panelKey === "visualizer") {
      if (action === "focus-essential") return !getCollapsed("surface") && getCollapsed("controls");
      if (action === "focus-media") return getCollapsed("surface") && !getCollapsed("controls");
      if (action === "expand-all") return !getCollapsed("surface") && !getCollapsed("controls");
      return false;
    }
    return false;
  }

  window.getPanelQuickActionActive = getPanelQuickActionActive;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getPanelQuickActionActive cargado');
})();
