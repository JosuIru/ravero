/**
 * Recovery Manager Module
 * Gestión centralizada de snapshots de recuperación y autosave.
 * Extraído de app.js para mejor organización y mantenibilidad.
 */

(function () {
  "use strict";

  // ============================================
  // CONFIGURACIÓN
  // ============================================

  const CONFIG = {
    storageKey: "neon-grid-project-autosave-history-v1",
    maxEntries: 8,
    autosaveIntervalMs: 20000
  };

  // Estado interno
  let lastAutosaveAt = 0;

  // Callbacks externos (se configuran con init)
  let callbacks = {
    getProjectSnapshot: null,
    hashProjectSnapshot: null,
    applyProjectSnapshot: null,
    showToast: null,
    setThrottledStatusText: null
  };

  // ============================================
  // FUNCIONES DE STORAGE
  // ============================================

  /**
   * Carga las entradas de recovery desde localStorage.
   * @returns {Array} Array de entradas de recovery
   */
  function loadEntries() {
    try {
      const raw = localStorage.getItem(CONFIG.storageKey);
      if (!raw) return [];

      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];

      return parsed
        .filter((entry) => entry && typeof entry === "object" && entry.snapshot && Number.isFinite(entry.savedAt))
        .map((entry, idx) => ({
          ...entry,
          id: typeof entry.id === "string" ? entry.id : `${entry.savedAt}-${idx}`,
          label: typeof entry.label === "string" ? entry.label : "",
          pinned: Boolean(entry.pinned)
        }));
    } catch {
      return [];
    }
  }

  /**
   * Guarda las entradas de recovery en localStorage.
   * Respeta el límite máximo y prioriza las entradas fijadas.
   * @param {Array} entries - Entradas a guardar
   */
  function saveEntries(entries) {
    const normalized = Array.isArray(entries) ? entries : [];
    const pinned = normalized.filter((entry) => entry?.pinned);
    const unpinned = normalized.filter((entry) => !entry?.pinned);

    const kept = [];
    pinned.forEach((entry) => {
      if (kept.length < CONFIG.maxEntries) kept.push(entry);
    });
    unpinned.forEach((entry) => {
      if (kept.length < CONFIG.maxEntries) kept.push(entry);
    });

    try {
      localStorage.setItem(CONFIG.storageKey, JSON.stringify(kept));
    } catch (error) {
      // Cuota llena o almacenamiento bloqueado: el historial de recuperación no se guarda, pero no tumba el arranque.
      window.RedDeFallos?.anotar(error, 'historial de autoguardado (¿almacenamiento lleno?)');
    }
  }

  // ============================================
  // FUNCIONES DE FORMATO
  // ============================================

  /**
   * Formatea una fecha en formato legible.
   * @param {number} ms - Timestamp en milisegundos
   * @returns {string} Fecha formateada
   */
  function formatDate(ms) {
    const date = new Date(ms);
    if (Number.isNaN(date.getTime())) return "sin fecha";

    return date.toLocaleString("es-ES", {
      year: "2-digit",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit"
    });
  }

  /**
   * Sanitiza un label de recovery.
   * @param {string} value - Valor a sanitizar
   * @returns {string} Label sanitizado (max 40 chars)
   */
  function sanitizeLabel(value) {
    const text = String(value || "").trim().replace(/\s+/g, " ");
    if (!text) return "";
    return text.slice(0, 40);
  }

  /**
   * Obtiene el label completo de una entrada.
   * @param {Object} entry - Entrada de recovery
   * @returns {string} Label con fecha
   */
  function getEntryLabel(entry) {
    const base = formatDate(entry.savedAt);
    if (entry.label && entry.label.trim()) {
      return `${entry.label.trim()} · ${base}`;
    }
    return base;
  }

  // ============================================
  // FUNCIONES DE UI
  // ============================================

  /**
   * Actualiza el status de recovery en la UI.
   * @param {string} message - Mensaje a mostrar
   * @param {boolean} isError - Si es un error
   */
  function updateStatus(message, isError = false) {
    const el = document.getElementById("recoveryStatus");
    if (!el) return;

    const text = `Recovery: ${message}`;

    if (callbacks.setThrottledStatusText) {
      callbacks.setThrottledStatusText(
        "recovery-status",
        (nextText) => {
          const target = document.getElementById("recoveryStatus");
          if (!target) return;
          target.textContent = nextText;
          target.style.borderColor = isError
            ? "rgba(255, 93, 125, 0.5)"
            : "rgba(154, 255, 228, 0.22)";
        },
        text,
        180
      );
    } else {
      el.textContent = text;
      el.style.borderColor = isError
        ? "rgba(255, 93, 125, 0.5)"
        : "rgba(154, 255, 228, 0.22)";
    }

    if (isError && callbacks.showToast) {
      callbacks.showToast(text, { severity: "error", key: `recovery-error:${message}` });
    }
  }

  /**
   * Obtiene la entrada seleccionada en el select de recovery.
   * @returns {Object|null} Entrada seleccionada o null
   */
  function getSelectedEntry() {
    const select = document.getElementById("recoverySelect");
    if (!select) return null;

    const id = select.value;
    if (!id) return null;

    const entries = loadEntries();
    return entries.find((entry, idx) => (entry.id || String(idx)) === id) || null;
  }

  /**
   * Refresca la UI del select de recovery.
   */
  function refreshUi() {
    const select = document.getElementById("recoverySelect");
    const pinBtn = document.getElementById("toggleRecoveryPinBtn");
    if (!select) return;

    const entries = loadEntries();
    const previousValue = select.value;

    select.innerHTML = "";

    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = entries.length > 0 ? "Snapshots recovery" : "Sin snapshots";
    select.appendChild(placeholder);

    entries.forEach((entry, idx) => {
      const option = document.createElement("option");
      option.value = entry.id || String(idx);
      const pinMark = entry.pinned ? "★ " : "";
      option.textContent = `${idx + 1}. ${pinMark}${getEntryLabel(entry)}`;
      select.appendChild(option);
    });

    if (previousValue && [...select.options].some((opt) => opt.value === previousValue)) {
      select.value = previousValue;
    }

    if (pinBtn) {
      const selected = getSelectedEntry();
      const pinned = Boolean(selected?.pinned);
      pinBtn.textContent = pinned ? "Unpin" : "Pin";
      pinBtn.classList.toggle("active", pinned);
    }

    const nameInput = document.getElementById("recoveryName");
    const selected = getSelectedEntry();
    if (nameInput && selected && document.activeElement !== nameInput) {
      nameInput.value = selected.label || "";
    }
  }

  // ============================================
  // OPERACIONES CRUD
  // ============================================

  /**
   * Añade una nueva entrada de recovery.
   * @param {Object} snapshot - Snapshot del proyecto
   * @param {string} hash - Hash del snapshot
   * @param {boolean} force - Forzar guardado ignorando intervalo
   * @param {string} label - Label opcional
   * @param {boolean} pinned - Si está fijada
   */
  function pushEntry(snapshot, hash, force = false, label = "", pinned = false) {
    const now = Date.now();

    if (!force && now - lastAutosaveAt < CONFIG.autosaveIntervalMs) return;

    const entries = loadEntries();
    if (!force && entries[0]?.hash === hash) return;

    const id = `${snapshot.savedAt || now}-${Math.random().toString(36).slice(2, 8)}`;

    const next = [
      {
        id,
        savedAt: snapshot.savedAt || now,
        hash,
        snapshot,
        label,
        pinned
      },
      ...entries
    ];

    saveEntries(next);
    lastAutosaveAt = now;
    refreshUi();
  }

  /**
   * Guarda un snapshot manual.
   */
  function saveManual() {
    if (!callbacks.getProjectSnapshot || !callbacks.hashProjectSnapshot) {
      console.warn("[RecoveryManager] Callbacks no configurados");
      return;
    }

    const snapshot = callbacks.getProjectSnapshot();
    const hash = callbacks.hashProjectSnapshot(snapshot);

    const labelInput = document.getElementById("recoveryName");
    const label = sanitizeLabel(labelInput?.value || "");

    pushEntry(snapshot, hash, true, label || "Manual", true);

    if (labelInput) labelInput.value = "";
    updateStatus("snapshot guardado");
  }

  /**
   * Renombra un snapshot por su ID.
   * @param {string} id - ID del snapshot
   * @param {string} label - Nuevo label
   */
  function rename(id, label) {
    const safeLabel = sanitizeLabel(label);
    if (!id) return;

    const entries = loadEntries();
    const idx = entries.findIndex((entry, i) => (entry.id || String(i)) === id);

    if (idx < 0) {
      updateStatus("snapshot no encontrado", true);
      return;
    }

    entries[idx].label = safeLabel;
    saveEntries(entries);
    refreshUi();
    updateStatus(safeLabel ? "snapshot renombrado" : "nombre limpiado");
  }

  /**
   * Elimina un snapshot por su ID.
   * @param {string} id - ID del snapshot
   */
  function remove(id) {
    if (!id) return;

    const entries = loadEntries();
    const next = entries.filter((entry, i) => (entry.id || String(i)) !== id);

    if (next.length === entries.length) {
      updateStatus("snapshot no encontrado", true);
      return;
    }

    saveEntries(next);
    refreshUi();
    updateStatus("snapshot eliminado");
  }

  /**
   * Toggle del pin de un snapshot.
   * @param {string} id - ID del snapshot
   */
  function togglePin(id) {
    if (!id) return;

    const entries = loadEntries();
    const idx = entries.findIndex((entry, i) => (entry.id || String(i)) === id);

    if (idx < 0) {
      updateStatus("snapshot no encontrado", true);
      return;
    }

    entries[idx].pinned = !entries[idx].pinned;
    saveEntries(entries);
    refreshUi();
    updateStatus(entries[idx].pinned ? "snapshot fijado" : "snapshot desfijado");
  }

  /**
   * Restaura un snapshot por su ID.
   * @param {string} id - ID del snapshot
   */
  function restore(id) {
    if (!id) return;

    if (!callbacks.applyProjectSnapshot) {
      console.warn("[RecoveryManager] Callback applyProjectSnapshot no configurado");
      return;
    }

    const entries = loadEntries();
    const entry = entries.find((item, idx) => (item.id || String(idx)) === id);

    if (!entry?.snapshot) {
      updateStatus("snapshot no encontrado", true);
      return;
    }

    callbacks.applyProjectSnapshot(entry.snapshot, { skipHistory: true });
    refreshUi();
    updateStatus(`recuperado ${formatDate(entry.savedAt)}`);
  }

  /**
   * Obtiene el password del input de recovery.
   * @returns {string} Password
   */
  function getPassword() {
    const input = document.getElementById("recoveryPass");
    return String(input?.value || "").trim();
  }

  // ============================================
  // INICIALIZACIÓN
  // ============================================

  /**
   * Inicializa el módulo con callbacks externos.
   * @param {Object} options - Callbacks
   */
  function init(options = {}) {
    callbacks = {
      getProjectSnapshot: options.getProjectSnapshot || null,
      hashProjectSnapshot: options.hashProjectSnapshot || null,
      applyProjectSnapshot: options.applyProjectSnapshot || null,
      showToast: options.showToast || null,
      setThrottledStatusText: options.setThrottledStatusText || null
    };

    // Configuración personalizada
    if (options.storageKey) CONFIG.storageKey = options.storageKey;
    if (options.maxEntries) CONFIG.maxEntries = options.maxEntries;
    if (options.autosaveIntervalMs) CONFIG.autosaveIntervalMs = options.autosaveIntervalMs;

    refreshUi();
  }

  /**
   * Obtiene estadísticas del módulo.
   */
  function getStats() {
    const entries = loadEntries();
    const pinned = entries.filter((e) => e.pinned).length;

    return {
      totalEntries: entries.length,
      pinnedEntries: pinned,
      maxEntries: CONFIG.maxEntries,
      lastAutosaveAt: lastAutosaveAt > 0 ? new Date(lastAutosaveAt).toISOString() : "never",
      storageKey: CONFIG.storageKey
    };
  }

  // ============================================
  // API PÚBLICA
  // ============================================

  window.RecoveryManager = {
    // Inicialización
    init,
    getStats,

    // Storage
    loadEntries,
    saveEntries,

    // Formato
    formatDate,
    sanitizeLabel,
    getEntryLabel,

    // UI
    updateStatus,
    getSelectedEntry,
    refreshUi,

    // CRUD
    pushEntry,
    saveManual,
    rename,
    remove,
    togglePin,
    restore,
    getPassword,

    // Config
    CONFIG
  };

  // Alias para compatibilidad
  window.RM = window.RecoveryManager;
})();
