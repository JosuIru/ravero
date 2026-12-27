/**
 * AUTO-MIGRATED: renderShortcutActionOptions (Fase 3)
 */
(function() {
  'use strict';

  function renderShortcutActionOptions() {
    const actionSelect = document.getElementById("shortcutActionSelect");
    const filterInput = document.getElementById("shortcutFilter");
    if (!actionSelect) return;
    const selected = actionSelect.value || SHORTCUT_COMMANDS[0].id;
    const query = String(filterInput?.value || "").trim().toLowerCase();
    const { commandConflictMap } = getShortcutConflictInfo();
    const filtered = SHORTCUT_COMMANDS.filter((command) => {
      if (!query) return true;
      return command.label.toLowerCase().includes(query) || command.id.toLowerCase().includes(query);
    });
  
    actionSelect.innerHTML = "";
    filtered.forEach((command) => {
      const option = document.createElement("option");
      option.value = command.id;
      const hasConflict = Array.isArray(commandConflictMap[command.id]) && commandConflictMap[command.id].length > 0;
      option.textContent = hasConflict ? `${command.label} [conflict]` : command.label;
      actionSelect.appendChild(option);
    });
    if (!filtered.length) {
      const option = document.createElement("option");
      option.value = "";
      option.textContent = "Sin resultados";
      actionSelect.appendChild(option);
    }
    actionSelect.value = filtered.some((command) => command.id === selected) ? selected : (filtered[0]?.id || "");
  }

  window.renderShortcutActionOptions = renderShortcutActionOptions;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] renderShortcutActionOptions cargado');
})();
