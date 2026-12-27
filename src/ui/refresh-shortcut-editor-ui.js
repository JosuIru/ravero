/**
 * AUTO-MIGRATED: refreshShortcutEditorUi (Fase 3)
 */
(function() {
  'use strict';

  function refreshShortcutEditorUi() {
    const actionSelect = document.getElementById("shortcutActionSelect");
    const captureInput = document.getElementById("shortcutCapture");
    const strictBtn = document.getElementById("shortcutStrictModeBtn");
    const strictAutofixBtn = document.getElementById("shortcutStrictAutofixBtn");
    if (!actionSelect || !captureInput) return;
    renderShortcutActionOptions();
    const commandId = actionSelect.value || SHORTCUT_COMMANDS[0].id;
    const current = shortcutBindings[commandId] || "";
    captureInput.value = current;
    if (strictBtn) {
      strictBtn.textContent = shortcutStrictMode ? "Modo estricto activo" : "Modo estricto inactivo";
      strictBtn.classList.toggle("active", shortcutStrictMode);
    }
    if (strictAutofixBtn) {
      strictAutofixBtn.textContent = shortcutStrictAutofix ? "Autoajuste activo" : "Autoajuste inactivo";
      strictAutofixBtn.classList.toggle("active", shortcutStrictAutofix);
      strictAutofixBtn.disabled = !shortcutStrictMode;
    }
    refreshShortcutConflictHint();
    renderShortcutConflictInspector();
    refreshShortcutResolveButtons(commandId);
  }

  window.refreshShortcutEditorUi = refreshShortcutEditorUi;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] refreshShortcutEditorUi cargado');
})();
