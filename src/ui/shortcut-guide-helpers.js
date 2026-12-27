// Helpers de atajos de teclado y de la guía/tutorial. Migrados del monolito app.js
// (lote 23). Deps globales: shortcutBindings, SHORTCUT_COMMANDS, state y las funciones
// globales normalizeShortcutSpec / eventToShortcutSpec (esta última ya en src/).
// Consumidos por src/ui/{refresh-guide-challenge,next-guide-objective} y atajos.
(function () {
  "use strict";

  // Tiempo objetivo (ms) para completar una guía en modo experto: 45s por objetivo.
  function getGuideExpertTimeTargetMs(guide) {
    const objectiveCount = Math.max(1, (guide?.objectives || []).length);
    return objectiveCount * 45000;
  }

  // % de precisión de la guía (auto-completados / intentos).
  function getGuidePrecisionPercent() {
    if (state.guideAttempts <= 0) return 0;
    return Math.round((state.guideAutoCompletions / state.guideAttempts) * 100);
  }

  // Resuelve un KeyboardEvent al id de comando enlazado (o "").
  function resolveShortcutCommand(event) {
    const spec = normalizeShortcutSpec(eventToShortcutSpec(event));
    if (!spec) return "";
    return SHORTCUT_COMMANDS.find((entry) => shortcutBindings[entry.id] === spec)?.id || "";
  }

  // ¿Hay dos comandos enlazados al mismo atajo?
  function hasShortcutConflicts(bindings = shortcutBindings) {
    const bySpec = {};
    SHORTCUT_COMMANDS.forEach((command) => {
      const spec = normalizeShortcutSpec(bindings[command.id] || "");
      if (!spec) return;
      if (!bySpec[spec]) bySpec[spec] = 0;
      bySpec[spec] += 1;
    });
    return Object.values(bySpec).some((count) => count > 1);
  }

  // Carga el progreso de la guía desde localStorage a state (objeto vacío si falla). [lote 36]
  function loadGuideProgress() {
    try {
      const raw = localStorage.getItem(GUIDE_PROGRESS_STORAGE_KEY);
      state.guideProgress = raw ? JSON.parse(raw) : {};
    } catch (error) {
      console.debug("[Guide] Error loading progress from storage:", error.message);
      state.guideProgress = {};
    }
  }

  // --- Persistencia de atajos/guía (lote 37). Los load* escriben los let globales
  //     shortcutStrictMode/shortcutStrictAutofix (binding compartido en runtime). ---
  function saveGuideProgress() {
    localStorage.setItem(GUIDE_PROGRESS_STORAGE_KEY, JSON.stringify(state.guideProgress));
  }

  function saveShortcutBindings() {
    localStorage.setItem(SHORTCUTS_STORAGE_KEY, JSON.stringify(shortcutBindings));
  }

  function saveShortcutStrictMode() {
    localStorage.setItem(SHORTCUTS_STRICT_STORAGE_KEY, shortcutStrictMode ? "1" : "0");
  }

  function loadShortcutStrictMode() {
    shortcutStrictMode = localStorage.getItem(SHORTCUTS_STRICT_STORAGE_KEY) === "1";
  }

  function saveShortcutStrictAutofix() {
    localStorage.setItem(SHORTCUTS_STRICT_AUTOFIX_STORAGE_KEY, shortcutStrictAutofix ? "1" : "0");
  }

  function loadShortcutStrictAutofix() {
    shortcutStrictAutofix = localStorage.getItem(SHORTCUTS_STRICT_AUTOFIX_STORAGE_KEY) === "1";
  }

  window.getGuideExpertTimeTargetMs = getGuideExpertTimeTargetMs;
  window.getGuidePrecisionPercent = getGuidePrecisionPercent;
  // Muestra un mensaje de estado en la franja de atajos (lote 84, migrado del monolito).
  function updateShortcutStatus(message) {
    const status = document.getElementById("shortcutStatus");
    if (!status) return;
    status.textContent = `Shortcuts: ${message}`;
  }

  // Refresca la pista de conflictos de atajos: lista hasta 3 specs en conflicto con
  // las etiquetas de sus comandos, o el texto "sin conflictos" si no hay ninguno.
  function refreshShortcutConflictHint() {
    const hint = document.getElementById("shortcutConflictHint");
    if (!hint) return;
    const { conflictSpecs } = getShortcutConflictInfo();
    const entries = Object.entries(conflictSpecs);
    if (entries.length === 0) {
      hint.textContent = tUi("conflictsNone");
      return;
    }
    const labels = entries
      .slice(0, 3)
      .map(([spec, ids]) => `${spec} -> ${ids.map((id) => getShortcutCommandLabel(id)).join(", ")}`);
    hint.textContent = `Conflicts: ${labels.join(" | ")}`;
  }

  window.resolveShortcutCommand = resolveShortcutCommand;
  window.hasShortcutConflicts = hasShortcutConflicts;
  window.loadGuideProgress = loadGuideProgress;
  window.saveGuideProgress = saveGuideProgress;
  window.saveShortcutBindings = saveShortcutBindings;
  window.saveShortcutStrictMode = saveShortcutStrictMode;
  window.loadShortcutStrictMode = loadShortcutStrictMode;
  window.saveShortcutStrictAutofix = saveShortcutStrictAutofix;
  // Habilita/inhabilita los botones de resolución de conflicto de atajo según el comando. [lote 128]
  function refreshShortcutResolveButtons(commandId) {
    const keepBtn = document.getElementById("shortcutResolveKeepBtn");
    const defaultsBtn = document.getElementById("shortcutResolveDefaultsBtn");
    if (!keepBtn || !defaultsBtn) return;
    const conflictPeers = (commandId && getShortcutConflictInfo().commandConflictMap[commandId]) || [];
    const hasConflict = Array.isArray(conflictPeers) && conflictPeers.length > 0;
    keepBtn.disabled = !hasConflict;
    defaultsBtn.disabled = !hasConflict;
  }

  window.loadShortcutStrictAutofix = loadShortcutStrictAutofix;
  // Exporta atajos + layouts de workspace como JSON descargable. [lote 133]
  function exportControlProfilesPack() {
    const payload = {
      version: 1,
      savedAt: Date.now(),
      shortcuts: shortcutBindings,
      workspaceLayouts: workspaceLayoutSlots,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const stamp = new Date(payload.savedAt).toISOString().replace(/[:.]/g, "-");
    downloadBlob(blob, `neon-grid-controls-${stamp}.json`);
    updateShortcutStatus("perfil exportado");
  }

  window.updateShortcutStatus = updateShortcutStatus;
  window.refreshShortcutConflictHint = refreshShortcutConflictHint;
  window.refreshShortcutResolveButtons = refreshShortcutResolveButtons;
  window.exportControlProfilesPack = exportControlProfilesPack;
})();
