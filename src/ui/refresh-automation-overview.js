/**
 * AUTO-MIGRATED: refreshAutomationOverview (Fase 3)
 */
(function() {
  'use strict';

  function refreshAutomationOverview() {
    const wrap = document.getElementById("automationOverview");
    if (!wrap) return;
    ensureAllAutomationLanes();
    const activeParams = AUTOMATION_PARAMS.filter((param) => state.automation.lanes[param.key]?.some((v) => v != null));
    if (activeParams.length === 0) {
      wrap.innerHTML = "";
      invalidatePlayheadNodeCache();
      return;
    }
  
    const rowsHtml = activeParams.map((param) => {
      const lane = state.automation.lanes[param.key];
      const max = getAutomationParamMax(param.key);
      const steps = lane
        .map((value, idx) => {
          const normalized = value == null ? 0 : Math.max(0, Math.min(1, Number(value) / max));
          const hasValue = value != null ? "has-value" : "";
          return `<button type="button" class="automation-mini-step ${hasValue}" data-param="${param.key}" data-step="${idx}" style="--automation-level:${normalized.toFixed(3)}" title="Paso ${idx + 1}"></button>`;
        })
        .join("");
      const selectedClass = state.automation.selectedParam === param.key ? "active" : "";
      return `
        <div class="automation-mini-row">
          <button type="button" class="automation-mini-label ${selectedClass}" data-select-param="${param.key}">${param.label}</button>
          <div class="automation-mini-grid">${steps}</div>
        </div>
      `;
    }).join("");
  
    wrap.innerHTML = rowsHtml;
    invalidatePlayheadNodeCache();
    wrap.querySelectorAll(".automation-mini-label").forEach((button) => {
      button.addEventListener("click", () => {
        const key = button.dataset.selectParam;
        if (!key) return;
        state.automation.selectedParam = key;
        refreshAutomationUi();
      });
    });
    wrap.querySelectorAll(".automation-mini-step").forEach((button) => {
      button.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        const paramKey = button.dataset.param;
        const step = Number(button.dataset.step);
        if (!paramKey || !Number.isFinite(step)) return;
        state.automation.selectedParam = paramKey;
        automationMiniDragging = true;
        automationMiniEraseMode = event.button === 2;
        paintAutomationMiniStep(paramKey, step, automationMiniEraseMode);
      });
      button.addEventListener("pointerenter", () => {
        if (!automationMiniDragging) return;
        const paramKey = button.dataset.param;
        const step = Number(button.dataset.step);
        if (!paramKey || !Number.isFinite(step)) return;
        paintAutomationMiniStep(paramKey, step, automationMiniEraseMode);
      });
      button.addEventListener("contextmenu", (event) => {
        event.preventDefault();
        const paramKey = button.dataset.param;
        const step = Number(button.dataset.step);
        if (!paramKey || !Number.isFinite(step)) return;
        state.automation.selectedParam = paramKey;
        paintAutomationMiniStep(paramKey, step, true);
      });
    });
  }

  window.refreshAutomationOverview = refreshAutomationOverview;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] refreshAutomationOverview cargado');
})();
