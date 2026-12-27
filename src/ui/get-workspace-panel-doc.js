/**
 * AUTO-MIGRATED: getWorkspacePanelDoc (Fase 3)
 */
(function() {
  'use strict';

  function getWorkspacePanelDoc(key) {
    const base = WORKSPACE_PANEL_DOCS[key] || {
      summary: tUi("docMissingSummary"),
      sections: [{ title: tUi("docMissingSection"), items: [tUi("docMissingItem")] }],
    };
    const lang = getUiLanguage();
    if (lang === "es") return base;
    return {
      summary: tDocText(base.summary),
      sections: (base.sections || []).map((section) => ({
        title: tDocText(section.title),
        items: Array.isArray(section.items) ? section.items.map((item) => tDocText(item)) : [],
      })),
    };
  }

  window.getWorkspacePanelDoc = getWorkspacePanelDoc;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getWorkspacePanelDoc cargado');
})();
