/**
 * AUTO-MIGRATED: makeShortcutBindingsConflictFree (Fase 3)
 */
(function() {
  'use strict';

  function makeShortcutBindingsConflictFree(bindings) {
    const next = { ...bindings };
    const used = new Set();
    SHORTCUT_COMMANDS.forEach((command) => {
      const id = command.id;
      const spec = normalizeShortcutSpec(next[id] || "");
      if (!spec) {
        next[id] = "";
        return;
      }
      if (used.has(spec)) {
        next[id] = "";
        return;
      }
      used.add(spec);
      next[id] = spec;
    });
    return next;
  }

  window.makeShortcutBindingsConflictFree = makeShortcutBindingsConflictFree;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] makeShortcutBindingsConflictFree cargado');
})();
