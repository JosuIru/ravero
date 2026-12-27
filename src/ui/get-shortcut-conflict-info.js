/**
 * AUTO-MIGRATED: getShortcutConflictInfo (Fase 3)
 */
(function() {
  'use strict';

  function getShortcutConflictInfo() {
    const bySpec = {};
    SHORTCUT_COMMANDS.forEach((command) => {
      const spec = normalizeShortcutSpec(shortcutBindings[command.id] || "");
      if (!spec) return;
      if (!bySpec[spec]) bySpec[spec] = [];
      bySpec[spec].push(command.id);
    });
    const conflictSpecs = Object.fromEntries(Object.entries(bySpec).filter(([, ids]) => ids.length > 1));
    const commandConflictMap = {};
    Object.values(conflictSpecs).forEach((ids) => {
      ids.forEach((id) => {
        commandConflictMap[id] = ids.filter((otherId) => otherId !== id);
      });
    });
    return { conflictSpecs, commandConflictMap };
  }

  window.getShortcutConflictInfo = getShortcutConflictInfo;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getShortcutConflictInfo cargado');
})();
