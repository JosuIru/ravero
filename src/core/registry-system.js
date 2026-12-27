/**
 * ============================================================================
 * REGISTRY SYSTEM
 * Registros centralizados para timers y listeners - Evita fugas de memoria
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // TIMER REGISTRY
  // ============================================

  const TimerRegistry = {
    _timers: new Map(),
    _idCounter: 0,

    /**
     * Registra un setInterval y devuelve un ID único para rastrearlo
     * @param {Function} callback - Función a ejecutar
     * @param {number} intervalMs - Intervalo en milisegundos
     * @param {string} category - Categoría para agrupar timers
     * @returns {string} ID único del timer
     */
    setInterval(callback, intervalMs, category = "general") {
      // COMPUERTA DE EXPORT OFFLINE (2026-09-17): los temporizadores de audio y efectos modulan
      // parámetros con el reloj del contexto y con azar, y en un render offline el reloj avanza a
      // la velocidad de la CPU: cada render caía distinto (cazado con traza de AudioParam: el
      // jitter del disperser a 0,061 s en una pasada y 0,102 s en otra) y ningún wav salía dos
      // veces igual. Mientras dura un export, los ticks de esas dos categorías no hacen nada.
      const conCompuerta = (category === "audio" || category === "effects")
        ? function () { if (window.__exportOfflineEnCurso === true) return undefined; return callback.apply(this, arguments); }
        : callback;
      const timerId = window.setInterval(conCompuerta, intervalMs);
      const registryId = `timer_${++this._idCounter}_${category}`;
      this._timers.set(registryId, {
        type: "interval",
        nativeId: timerId,
        category,
        createdAt: Date.now()
      });
      return registryId;
    },

    /**
     * Registra un setTimeout y devuelve un ID único
     */
    setTimeout(callback, delayMs, category = "general") {
      const registryId = `timeout_${++this._idCounter}_${category}`;
      const timerId = window.setTimeout(() => {
        // Se borra aunque el callback lance (02-10): si no, la entrada se quedaba para siempre.
        try {
          callback();
        } finally {
          this._timers.delete(registryId);
        }
      }, delayMs);
      this._timers.set(registryId, {
        type: "timeout",
        nativeId: timerId,
        category,
        createdAt: Date.now()
      });
      return registryId;
    },

    /**
     * Limpia un timer específico por su ID de registro
     */
    clear(registryId) {
      const timerInfo = this._timers.get(registryId);
      if (!timerInfo) return false;
      if (timerInfo.type === "interval") {
        window.clearInterval(timerInfo.nativeId);
      } else {
        window.clearTimeout(timerInfo.nativeId);
      }
      this._timers.delete(registryId);
      return true;
    },

    /**
     * Limpia todos los timers de una categoría específica
     */
    clearCategory(category) {
      let clearedCount = 0;
      for (const [registryId, timerInfo] of this._timers) {
        if (timerInfo.category === category) {
          this.clear(registryId);
          clearedCount++;
        }
      }
      return clearedCount;
    },

    /**
     * Limpia TODOS los timers registrados
     */
    clearAll() {
      const count = this._timers.size;
      for (const [registryId] of this._timers) {
        this.clear(registryId);
      }
      return count;
    },

    /**
     * Obtiene estadísticas de timers activos
     */
    getStats() {
      const stats = { total: this._timers.size, byCategory: {} };
      for (const [, timerInfo] of this._timers) {
        stats.byCategory[timerInfo.category] = (stats.byCategory[timerInfo.category] || 0) + 1;
      }
      return stats;
    },

    /**
     * Lista timers activos (para debugging)
     */
    list() {
      return Array.from(this._timers.entries()).map(([id, info]) => ({
        id,
        ...info,
        age: Date.now() - info.createdAt
      }));
    }
  };

  // ============================================
  // LISTENER REGISTRY
  // ============================================

  const ListenerRegistry = {
    _listeners: new Map(),
    _idCounter: 0,

    /**
     * Registra un event listener y devuelve un ID único para rastrearlo
     * @param {EventTarget} target - Elemento o objeto donde añadir el listener
     * @param {string} eventType - Tipo de evento
     * @param {Function} handler - Función manejadora
     * @param {Object|boolean} options - Opciones del listener
     * @param {string} category - Categoría para agrupar listeners
     * @returns {string} ID único del listener
     */
    add(target, eventType, handler, options = false, category = "general") {
      if (!target || typeof target.addEventListener !== "function") {
        console.warn("ListenerRegistry: target inválido", target);
        return null;
      }
      target.addEventListener(eventType, handler, options);
      const registryId = `listener_${++this._idCounter}_${category}_${eventType}`;
      this._listeners.set(registryId, {
        target,
        eventType,
        handler,
        options,
        category,
        createdAt: Date.now()
      });
      return registryId;
    },

    /**
     * Elimina un listener específico por su ID de registro
     */
    remove(registryId) {
      const listenerInfo = this._listeners.get(registryId);
      if (!listenerInfo) return false;
      try {
        listenerInfo.target.removeEventListener(
          listenerInfo.eventType,
          listenerInfo.handler,
          listenerInfo.options
        );
      } catch (e) {
        // Target puede haber sido removido del DOM
      }
      this._listeners.delete(registryId);
      return true;
    },

    /**
     * Elimina todos los listeners de una categoría específica
     */
    removeCategory(category) {
      let removedCount = 0;
      for (const [registryId, listenerInfo] of this._listeners) {
        if (listenerInfo.category === category) {
          this.remove(registryId);
          removedCount++;
        }
      }
      return removedCount;
    },

    /**
     * Elimina todos los listeners de un target específico
     */
    removeByTarget(target) {
      let removedCount = 0;
      for (const [registryId, listenerInfo] of this._listeners) {
        if (listenerInfo.target === target) {
          this.remove(registryId);
          removedCount++;
        }
      }
      return removedCount;
    },

    /**
     * Elimina TODOS los listeners registrados
     */
    removeAll() {
      const count = this._listeners.size;
      for (const [registryId] of this._listeners) {
        this.remove(registryId);
      }
      return count;
    },

    /**
     * Obtiene estadísticas de listeners activos
     */
    getStats() {
      const stats = { total: this._listeners.size, byCategory: {}, byEventType: {} };
      for (const [, listenerInfo] of this._listeners) {
        stats.byCategory[listenerInfo.category] = (stats.byCategory[listenerInfo.category] || 0) + 1;
        stats.byEventType[listenerInfo.eventType] = (stats.byEventType[listenerInfo.eventType] || 0) + 1;
      }
      return stats;
    },

    /**
     * Lista listeners activos (para debugging)
     */
    list() {
      return Array.from(this._listeners.entries()).map(([id, info]) => ({
        id,
        eventType: info.eventType,
        category: info.category,
        age: Date.now() - info.createdAt
      }));
    }
  };

  // ============================================
  // MANAGED LISTENER HELPERS
  // ============================================

  /**
   * Wrapper para addEventListener que registra automáticamente para cleanup
   */
  function addManagedListener(element, eventType, handler, category = "managed", options = false) {
    return ListenerRegistry.add(element, eventType, handler, options, category);
  }

  /**
   * Crea un modal con cleanup automático de listeners
   */
  function createManagedModal({ html, className = "modal", setup }) {
    const modalId = `modal_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const category = `modal:${modalId}`;

    const modal = document.createElement("div");
    modal.className = className;
    modal.innerHTML = html;
    modal.dataset.modalId = modalId;

    const close = () => {
      const removedCount = ListenerRegistry.removeCategory(category);
      if (removedCount > 0) {
        console.debug(`[Modal Cleanup] Removed ${removedCount} listeners for ${modalId}`);
      }
      modal.classList.remove("open");
      setTimeout(() => modal.remove(), 200);
    };

    const addListener = (element, eventType, handler, options = false) => {
      if (!element) return null;
      return addManagedListener(element, eventType, handler, category, options);
    };

    if (typeof setup === "function") {
      setup(modal, addListener, close);
    }

    document.body.appendChild(modal);
    requestAnimationFrame(() => modal.classList.add("open"));

    return modal;
  }

  // ============================================
  // EXPORTACIÓN
  // ============================================

  const RegistrySystem = {
    TimerRegistry,
    ListenerRegistry,
    addManagedListener,
    createManagedModal,
  };

  window._registrySystem = RegistrySystem;
  window.TimerRegistry = TimerRegistry;
  window.ListenerRegistry = ListenerRegistry;
  window.addManagedListener = addManagedListener;
  window.createManagedModal = createManagedModal;

  console.log('[RegistrySystem] Módulo cargado');

})();
