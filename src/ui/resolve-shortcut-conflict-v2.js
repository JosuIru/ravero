/**
 * AUTO-MIGRATED: resolveShortcutConflict (Fase 3)
 */
(function() {
  'use strict';

  function resolveShortcutConflict(commandId, strategy = "keep-selected") {
    if (!commandId) return { changed: 0, peers: [] };
    const { commandConflictMap } = getShortcutConflictInfo();
    const peers = commandConflictMap[commandId] || [];
    if (!peers.length) return { changed: 0, peers: [] };
    let changed = 0;
    if (strategy === "defaults-peers") {
      peers.forEach((peerId) => {
        const next = SHORTCUT_DEFAULTS[peerId] || "";
        if ((shortcutBindings[peerId] || "") !== next) {
          shortcutBindings[peerId] = next;
          changed += 1;
        }
      });
    } else {
      peers.forEach((peerId) => {
        if (shortcutBindings[peerId]) {
          shortcutBindings[peerId] = "";
          changed += 1;
        }
      });
    }
    if (changed > 0) saveShortcutBindings();
    return { changed, peers };
  }

  window.resolveShortcutConflict = resolveShortcutConflict;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] resolveShortcutConflict cargado');
})();
