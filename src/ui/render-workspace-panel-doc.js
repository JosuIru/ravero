/**
 * AUTO-MIGRATED: renderWorkspacePanelDoc (Fase 3)
 */
(function() {
  'use strict';

  function renderWorkspacePanelDoc(key) {
    const titleEl = document.getElementById("panelDocsTitle");
    const summaryEl = document.getElementById("panelDocsSummary");
    const contentEl = document.getElementById("panelDocsContent");
    if (!titleEl || !summaryEl || !contentEl) return;
    const doc = getWorkspacePanelDoc(key);
    titleEl.textContent = `${tUi("docTitle")} · ${getWorkspacePanelTitle(key)}`;
    summaryEl.textContent = doc.summary;
    contentEl.innerHTML = "";
    doc.sections.forEach((section) => {
      const block = document.createElement("section");
      block.className = "panel-docs-section";
      const h4 = document.createElement("h4");
      h4.textContent = section.title;
      block.appendChild(h4);
      const ul = document.createElement("ul");
      (section.items || []).forEach((item) => {
        const li = document.createElement("li");
        li.textContent = item;
        ul.appendChild(li);
      });
      block.appendChild(ul);
      contentEl.appendChild(block);
    });
  }

  window.renderWorkspacePanelDoc = renderWorkspacePanelDoc;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] renderWorkspacePanelDoc cargado');
})();
