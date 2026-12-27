/**
 * AUTO-MIGRATED: renderShortcutConflictInspector (Fase 3)
 */
(function() {
  'use strict';

  function renderShortcutConflictInspector() {
    const inspector = document.getElementById("shortcutConflictInspector");
    if (!inspector) return;
    const { conflictSpecs } = getShortcutConflictInfo();
    const entries = Object.entries(conflictSpecs);
    if (entries.length === 0) {
      inspector.innerHTML = "";
      return;
    }
    inspector.innerHTML = entries.map(([spec, ids]) => {
      const labels = ids.map((id) => getShortcutCommandLabel(id)).join(", ");
      return `
        <div class="shortcut-conflict-row" data-spec="${spec}">
          <span><strong>${spec}</strong> · ${labels}</span>
          <button type="button" class="mini" data-action="keep-selected">Keep Selected</button>
          <button type="button" class="mini" data-action="keep-first">Keep 1st</button>
          <button type="button" class="mini" data-action="defaults">Defaults</button>
        </div>
      `;
    }).join("");
    inspector.querySelectorAll(".shortcut-conflict-row").forEach((row) => {
      const spec = row.dataset.spec || "";
      row.querySelectorAll("button[data-action]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const action = btn.dataset.action === "defaults"
            ? "defaults"
            : btn.dataset.action === "keep-selected"
              ? "keep-selected"
              : "keep-first";
          const selectedId = document.getElementById("shortcutActionSelect")?.value || "";
          const result = resolveSpecificShortcutConflict(spec, action, selectedId);
          refreshShortcutEditorUi();
          if (result.changed > 0) {
            updateShortcutStatus(`conflicto ${spec} resuelto (${result.changed} cambio(s))`);
          } else {
            updateShortcutStatus(`sin cambios para ${spec}`);
          }
        });
      });
    });
  }

  window.renderShortcutConflictInspector = renderShortcutConflictInspector;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] renderShortcutConflictInspector cargado');
})();
