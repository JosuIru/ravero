/**
 * AUTO-MIGRATED: importControlProfilesPack (Fase 3)
 */
(function() {
  'use strict';

  function importControlProfilesPack(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.addEventListener("load", () => {
      try {
        const parsed = JSON.parse(String(reader.result || "{}"));
        if (!parsed || typeof parsed !== "object") throw new Error("invalid");
        if (parsed.shortcuts && typeof parsed.shortcuts === "object") {
          const next = { ...SHORTCUT_DEFAULTS };
          Object.entries(parsed.shortcuts).forEach(([id, spec]) => {
            if (!SHORTCUT_COMMANDS.some((entry) => entry.id === id)) return;
            const normalized = normalizeShortcutSpec(String(spec || ""));
            if (normalized) next[id] = normalized;
          });
          if (shortcutStrictMode && hasShortcutConflicts(next)) {
            if (shortcutStrictAutofix) {
              shortcutBindings = makeShortcutBindingsConflictFree(next);
              saveShortcutBindings();
              updateShortcutStatus("importado con auto-fix (strict)");
            } else {
              updateShortcutStatus("import rechazado: conflictos con strict activo");
              return;
            }
          } else {
            shortcutBindings = next;
            saveShortcutBindings();
          }
        }
        if (parsed.workspaceLayouts && typeof parsed.workspaceLayouts === "object") {
          workspaceLayoutSlots = parsed.workspaceLayouts;
          saveWorkspaceLayoutSlots();
        }
        refreshShortcutEditorUi();
        refreshWorkspaceLayoutStatus("importado");
        updateShortcutStatus("perfil importado");
      } catch {
        updateShortcutStatus("error importando perfil");
      }
    });
    reader.readAsText(file);
  }

  window.importControlProfilesPack = importControlProfilesPack;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] importControlProfilesPack cargado');
})();
