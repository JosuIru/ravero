// Conversión de teclas/eventos de teclado a specs de atajo ("Ctrl+Alt+K").
// Migrados del monolito app.js (lote 6). Helpers puros, ya consumidos por
// src/ui/normalize-shortcut-spec.js y src/ui/attach-keyboard-shortcuts.js
// (antes llamaban a los globales de app.js).
(function () {
  "use strict";

  // Normaliza el nombre de una tecla: espacio→"Space", "Esc"→"Escape",
  // caracteres sueltos a mayúscula, y capitaliza la inicial del resto.
  function normalizeShortcutKey(key) {
    if (!key) return "";
    if (key === " ") return "Space";
    if (key === "Esc") return "Escape";
    if (key.length === 1) return key.toUpperCase();
    return `${key[0].toUpperCase()}${key.slice(1)}`;
  }

  // Convierte un KeyboardEvent a spec de atajo ("Ctrl+Alt+K"). Devuelve ""
  // si la tecla pulsada es solo un modificador (sin tecla principal).
  function eventToShortcutSpec(event) {
    const parts = [];
    if (event.ctrlKey) parts.push("Ctrl");
    if (event.metaKey) parts.push("Meta");
    if (event.altKey) parts.push("Alt");
    if (event.shiftKey) parts.push("Shift");
    const key = normalizeShortcutKey(event.key);
    if (!key || key === "Control" || key === "Shift" || key === "Alt" || key === "Meta") return "";
    parts.push(key);
    return parts.join("+");
  }

  window.normalizeShortcutKey = normalizeShortcutKey;
  window.eventToShortcutSpec = eventToShortcutSpec;
})();
