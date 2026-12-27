/**
 * AUTO-MIGRATED: resolveSpecificShortcutConflict (Fase 3)
 */
(function() {
  'use strict';

  function resolveSpecificShortcutConflict(spec, strategy = "keep-first", preferredId = "") {
    const normalizedSpec = normalizeShortcutSpec(spec || "");
    if (!normalizedSpec) return { changed: 0, ids: [] };
    const { conflictSpecs } = getShortcutConflictInfo();
    const ids = conflictSpecs[normalizedSpec] || [];
    if (ids.length < 2) return { changed: 0, ids };
    let changed = 0;
    if (strategy === "defaults") {
      ids.forEach((id) => {
        const next = SHORTCUT_DEFAULTS[id] || "";
        if ((shortcutBindings[id] || "") !== next) {
          shortcutBindings[id] = next;
          changed += 1;
        }
      });
    } else {
      const keeper = strategy === "keep-selected" && ids.includes(preferredId) ? preferredId : ids[0];
      ids.forEach((id) => {
        if (id === keeper) return;
        if (shortcutBindings[id] !== "") {
          shortcutBindings[id] = "";
          changed += 1;
        }
      });
    }
    if (changed > 0) saveShortcutBindings();
    return { changed, ids };
  }

  window.resolveSpecificShortcutConflict = resolveSpecificShortcutConflict;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] resolveSpecificShortcutConflict cargado');
})();
