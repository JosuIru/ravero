/**
 * AUTO-MIGRATED: refreshMobileToolsToggleUi (Fase 3)
 */
(function() {
  'use strict';

  function refreshMobileToolsToggleUi() {
    const btn = document.getElementById("toggleToolsDockBtn");
    const sidebar = getCachedSelector(".app-sidebar");
    const inlineTools = document.getElementById("sidebarToolsInline");
    if (!btn || !sidebar) return;
    const label = btn.querySelector("span");
    const expanded = sidebar.classList.contains("mobile-open") && sidebar.classList.contains("tools-expanded");
    if (window.innerWidth > 900) {
      if (inlineTools) {
        inlineTools.classList.remove("is-open");
        inlineTools.hidden = false;
        inlineTools.setAttribute("aria-hidden", "false");
      }
      if (label) label.textContent = "Control";
      btn.setAttribute("aria-pressed", state.toolsDocked ? "false" : "true");
      btn.classList.toggle("active", !state.toolsDocked);
      btn.setAttribute("aria-label", state.toolsDocked ? "Mostrar centro de control" : "Ocultar centro de control");
      btn.title = state.toolsDocked ? "Mostrar centro de control" : "Ocultar centro de control";
      return;
    }
    if (inlineTools) {
      inlineTools.classList.toggle("is-open", expanded);
      inlineTools.hidden = !expanded;
      inlineTools.setAttribute("aria-hidden", expanded ? "false" : "true");
    }
    if (label) label.textContent = expanded ? "Control On" : "Control Off";
    btn.classList.toggle("active", expanded);
    btn.setAttribute("aria-pressed", expanded ? "true" : "false");
    btn.setAttribute("aria-label", expanded ? "Ocultar herramientas" : "Mostrar herramientas");
    btn.title = expanded ? "Ocultar herramientas" : "Mostrar herramientas";
  }

  window.refreshMobileToolsToggleUi = refreshMobileToolsToggleUi;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] refreshMobileToolsToggleUi cargado');
})();
