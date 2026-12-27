/**
 * AUTO-MIGRATED: normalizeShortcutSpec (Fase 3)
 */
(function() {
  'use strict';

  function normalizeShortcutSpec(spec) {
    if (!spec || typeof spec !== "string") return "";
    const parts = spec.split("+").map((part) => part.trim()).filter(Boolean);
    if (!parts.length) return "";
    const mods = new Set();
    let key = "";
    parts.forEach((part) => {
      const p = part.toLowerCase();
      if (p === "ctrl" || p === "control") mods.add("Ctrl");
      else if (p === "meta" || p === "cmd" || p === "command") mods.add("Meta");
      else if (p === "alt" || p === "option") mods.add("Alt");
      else if (p === "shift") mods.add("Shift");
      else key = normalizeShortcutKey(part);
    });
    if (!key) return "";
    const ordered = ["Ctrl", "Meta", "Alt", "Shift"].filter((mod) => mods.has(mod));
    ordered.push(key);
    return ordered.join("+");
  }

  window.normalizeShortcutSpec = normalizeShortcutSpec;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] normalizeShortcutSpec cargado');
})();
