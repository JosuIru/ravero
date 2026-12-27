/**
 * AUTO-MIGRATED: applyWorkspaceToolsSearchFilter (Fase 3)
 */
(function() {
  'use strict';

  function applyWorkspaceToolsSearchFilter(query = "") {
    const root = getCachedSelector(".workspace-tools");
    if (!root) return;
    const normalized = String(query || "").trim().toLowerCase();
    workspaceToolsSearchQuery = normalized;
    const sections = Array.from(root.querySelectorAll(".workspace-tools-section"));
    sections.forEach((section) => {
      const title = String(section.querySelector(".workspace-section-title")?.textContent || "").toLowerCase();
      const items = Array.from(section.querySelectorAll(".workspace-row > button, .workspace-row > label, .workspace-row > p"));
      let matchesInSection = 0;
      items.forEach((item) => {
        if (!normalized) {
          item.classList.remove("tool-search-hidden");
          matchesInSection += 1;
          return;
        }
        const text = String(item.textContent || "").trim().toLowerCase();
        const match = text.includes(normalized) || title.includes(normalized);
        item.classList.toggle("tool-search-hidden", !match);
        if (match) matchesInSection += 1;
      });
      section.classList.toggle("tool-search-hidden", Boolean(normalized) && matchesInSection === 0);
    });
  }

  window.applyWorkspaceToolsSearchFilter = applyWorkspaceToolsSearchFilter;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyWorkspaceToolsSearchFilter cargado');
})();
