/**
 * AUTO-MIGRATED: loadShortcutBindings (Fase 3)
 */
(function() {
  'use strict';

  function loadShortcutBindings() {
    shortcutBindings = { ...SHORTCUT_DEFAULTS };
    try {
      const raw = localStorage.getItem(SHORTCUTS_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return;
      Object.entries(parsed).forEach(([id, spec]) => {
        if (!SHORTCUT_COMMANDS.some((entry) => entry.id === id)) return;
        const normalized = normalizeShortcutSpec(String(spec || ""));
        if (normalized) shortcutBindings[id] = normalized;
      });
    } catch {
      shortcutBindings = { ...SHORTCUT_DEFAULTS };
    }
  }

  window.loadShortcutBindings = loadShortcutBindings;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] loadShortcutBindings cargado');
})();
