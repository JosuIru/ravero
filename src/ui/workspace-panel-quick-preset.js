/**
 * AUTO-MIGRATED: applyWorkspacePanelQuickPreset (Fase 3)
 */
(function() {
  'use strict';

  function applyWorkspacePanelQuickPreset(panelKey, preset) {
    if (panelKey === "master") {
      if (preset === "focus-essential") {
        ["mix", "perf", "utility", "meters", "live", "pdc"].forEach((key) => {
          setWorkspacePanelSectionCollapsed("master", key, key !== "mix");
        });
      } else if (preset === "focus-performance") {
        ["mix", "perf", "utility", "meters", "live", "pdc"].forEach((key) => {
          setWorkspacePanelSectionCollapsed("master", key, key !== "perf");
        });
      } else if (preset === "expand-all") {
        ["mix", "perf", "utility", "meters", "live", "pdc"].forEach((key) => {
          setWorkspacePanelSectionCollapsed("master", key, false);
        });
      }
      saveWorkspaceUiState();
      refreshPanelQuickActionState();
      return;
    }
  
    const presets = {
      autodj: {
        "focus-essential": { engine: false, mood: true, arrange: true, debug: true },
        "focus-mood": { engine: true, mood: false, arrange: true, debug: true },
        "expand-all": { engine: false, mood: false, arrange: false, debug: false },
      },
      instrument: {
        "focus-essential": { synth: false, sampler: true, piano: false, clip: true },
        "focus-sampler": { synth: true, sampler: false, piano: true, clip: true },
        "focus-clip": { synth: true, sampler: true, piano: false, clip: false },
      },
      visualizer: {
        "focus-essential": { surface: false, controls: true },
        "focus-media": { surface: true, controls: false },
        "expand-all": { surface: false, controls: false },
      },
    };
  
    const panelPreset = presets[panelKey]?.[preset];
    if (!panelPreset) return;
    Object.entries(panelPreset).forEach(([sectionKey, collapsed]) => {
      setWorkspacePanelSectionCollapsed(panelKey, sectionKey, collapsed);
    });
    saveWorkspaceUiState();
    refreshPanelQuickActionState();
  }

  window.applyWorkspacePanelQuickPreset = applyWorkspacePanelQuickPreset;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyWorkspacePanelQuickPreset cargado');
})();
