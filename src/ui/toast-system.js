/**
 * ============================================================================
 * TOAST NOTIFICATION SYSTEM
 * Sistema de notificaciones toast
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // TOAST STATE
  // ============================================

  let toastStackElement = null;
  let toastSerialCounter = 0;
  const toastDeduplicationMap = new Map();

  // ============================================
  // TOAST FUNCTIONS
  // ============================================

  /**
   * Asegura que existe el contenedor de toasts
   * @returns {HTMLElement|null}
   */
  function ensureToastStack() {
    if (toastStackElement) return toastStackElement;
    toastStackElement = document.getElementById("toastStack");
    if (!toastStackElement) {
      toastStackElement = document.createElement("div");
      toastStackElement.id = "toastStack";
      toastStackElement.className = "toast-stack";
      toastStackElement.setAttribute("aria-live", "polite");
      toastStackElement.setAttribute("aria-atomic", "false");
      document.body.appendChild(toastStackElement);
    }
    return toastStackElement;
  }

  /**
   * Muestra un toast de notificación
   * @param {string} message - Mensaje a mostrar
   * @param {Object} options - Opciones del toast
   * @param {string} options.severity - Severidad: info, ok, warn, error
   * @param {string} options.key - Clave de deduplicación
   * @param {number} options.autoCloseMs - Tiempo de cierre automático en ms
   */
  function showToast(message, options = {}) {
    const text = String(message || "").trim();
    if (!text) return;

    // Muchos llamantes escriben «success» / «warning» (y algún «danger»): caían a «info» sin color.
    const SINONIMOS_DE_SEVERIDAD = { success: "ok", warning: "warn", danger: "error" };
    const pedida = SINONIMOS_DE_SEVERIDAD[options.severity] || options.severity;
    const severity = ["info", "ok", "warn", "error"].includes(pedida) ? pedida : "info";
    const dedupeKey = String(options.key || `${severity}:${text.slice(0, 120)}`);
    const now = Date.now();
    const lastAt = Number(toastDeduplicationMap.get(dedupeKey) || 0);

    // Evitar duplicados en ventana de 1.4s
    if (now - lastAt < 1400) return;
    toastDeduplicationMap.set(dedupeKey, now);
    // Quien quiera llevar la cuenta (la caja negra del audio) escucha esto en vez de envolver showToast.
    try { document.dispatchEvent(new CustomEvent("ravero:toast", { detail: { text, severity, key: dedupeKey } })); } catch (_e) { window.RedDeFallos?.anotar(_e, 'toast: sin DOM para avisar'); }

    // Limpiar mapa si crece demasiado
    if (toastDeduplicationMap.size > 96) {
      for (const [key, stamp] of toastDeduplicationMap.entries()) {
        if (now - stamp > 120000) toastDeduplicationMap.delete(key);
        if (toastDeduplicationMap.size <= 64) break;
      }
    }

    const stack = ensureToastStack();
    if (!stack) return;

    const toast = document.createElement("div");
    toast.className = `toast-item toast-${severity}`;
    toast.dataset.toastId = String(++toastSerialCounter);
    toast.textContent = text;
    stack.appendChild(toast);

    const timeoutMs = Math.max(1200, Math.min(8000, Number(options.autoCloseMs) || 2800));
    window.setTimeout(() => {
      if (!toast.parentElement) return;
      toast.parentElement.removeChild(toast);
    }, timeoutMs);

    // Mantener máximo 5 toasts visibles
    while (stack.childElementCount > 5) {
      stack.removeChild(stack.firstElementChild);
    }
  }

  /**
   * Limpia el estado del sistema de toasts
   */
  function clearToastState() {
    toastStackElement = null;
    toastSerialCounter = 0;
    toastDeduplicationMap.clear();
  }

  // ============================================
  // EXPORTACIÓN
  // ============================================

  const ToastSystem = {
    ensureToastStack,
    showToast,
    clearToastState,
  };

  window.ensureToastStack = ensureToastStack;
  window.showToast = showToast;

  console.log('[ToastSystem] Módulo cargado');

})();
