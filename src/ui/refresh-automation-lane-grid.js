/**
 * AUTO-MIGRATED: refreshAutomationLaneGrid (Fase 3)
 */
(function() {
  'use strict';

  function refreshAutomationLaneGrid() {
    const grid = document.getElementById("automationLaneGrid");
    if (!grid) return;
    const paramKey = state.automation.selectedParam;
    const lane = ensureAutomationLane(paramKey);
    const max = getAutomationParamMax(paramKey);
  
    if (grid.children.length !== STEPS) {
      grid.innerHTML = "";
      for (let step = 0; step < STEPS; step += 1) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "automation-step";
        btn.dataset.step = String(step);
        btn.addEventListener("pointerdown", (event) => {
          event.preventDefault();
          const erase = event.button === 2;
          automationLaneDragging = true;
          automationLaneDragValue = erase ? null : getAutomationCurrentValue(state.automation.selectedParam);
          paintAutomationLaneStep(step, erase);
        });
        btn.addEventListener("pointerenter", (event) => {
          if (!automationLaneDragging) return;
          const erase = event.buttons === 2;
          paintAutomationLaneStep(step, erase);
        });
        btn.addEventListener("contextmenu", (event) => {
          event.preventDefault();
          paintAutomationLaneStep(step, true);
        });
        grid.appendChild(btn);
      }
      document.addEventListener("pointerup", () => {
        automationLaneDragging = false;
        automationLaneDragValue = null;
        automationMiniDragging = false;
        automationMiniEraseMode = false;
      });
      invalidatePlayheadNodeCache();
    }
  
    Array.from(grid.children).forEach((node, idx) => {
      const btn = node;
      const value = lane[idx];
      const normalized = value == null ? 0 : Math.max(0, Math.min(1, Number(value) / max));
      btn.classList.toggle("has-value", value != null);
      btn.style.setProperty("--automation-level", normalized.toFixed(3));
      btn.title = value == null ? `Paso ${idx + 1}: vacío` : `Paso ${idx + 1}: ${Number(value).toFixed(2)}`;
    });
  }

  window.refreshAutomationLaneGrid = refreshAutomationLaneGrid;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] refreshAutomationLaneGrid cargado');
})();
