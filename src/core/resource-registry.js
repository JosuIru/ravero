/**
 * ============================================================================
 *  NEON GRID MIXER - Resource Registry
 * ============================================================================
 *  Registros centralizados para evitar fugas de memoria.
 *
 *  Responsabilidades:
 *  - TimerRegistry: Gestión de setInterval/setTimeout
 *  - ListenerRegistry: Gestión de event listeners
 *  - Utilidades para modales con cleanup automático
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // TIMER REGISTRY
  // ============================================

  /**
   * Registro centralizado de timers - Evita fugas de memoria por timers huérfanos
   */
  const TimerRegistry = {
    _timers: new Map(),
    _idCounter: 0,

    /**
     * Registra un setInterval y devuelve un ID único para rastrearlo
     * @param {Function} callback - Función a ejecutar
     * @param {number} intervalMs - Intervalo en milisegundos
     * @param {string} category - Categoría para agrupar timers (ej: "scheduler", "ui", "monitor")
     * @returns {string} ID único del timer
     */
    setInterval(callback, intervalMs, category = "general") {
      const timerId = window.setInterval(callback, intervalMs);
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
     * @param {Function} callback - Función a ejecutar
     * @param {number} delayMs - Delay en milisegundos
     * @param {string} category - Categoría para agrupar
     * @returns {string} ID único del timer
     */
    setTimeout(callback, delayMs, category = "general") {
      const registryId = `timeout_${++this._idCounter}_${category}`;
      const timerId = window.setTimeout(() => {
        callback();
        this._timers.delete(registryId);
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
     * @param {string} registryId - ID del timer a limpiar
     * @returns {boolean} True si se limpió correctamente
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
     * @param {string} category - Categoría a limpiar
     * @returns {number} Número de timers limpiados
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
     * Limpia TODOS los timers registrados (útil para cleanup general)
     * @returns {number} Número de timers limpiados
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
     * @returns {Object} Estadísticas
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
     * @returns {Object[]} Lista de timers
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
  // AUDIO NODE REGISTRY
  // ============================================

  /**
   * Registro centralizado de nodos de audio - Evita fugas de memoria por osciladores y buffers huérfanos
   */
  const AudioNodeRegistry = {
    _nodes: new Map(),
    _idCounter: 0,

    /**
     * Registra un OscillatorNode y devuelve un ID único para rastrearlo
     * @param {OscillatorNode} oscillator - Oscilador a registrar
     * @param {string} category - Categoría para agrupar (ej: "sawblade", "theremin")
     * @returns {string} ID único del nodo
     */
    registerOscillator(oscillator, category = "general") {
      const registryId = `osc_${++this._idCounter}_${category}`;
      this._nodes.set(registryId, {
        type: "oscillator",
        node: oscillator,
        category,
        started: false,
        stopped: false,
        createdAt: Date.now()
      });
      return registryId;
    },

    /**
     * Marca un oscilador como iniciado (después de llamar a .start())
     * @param {string} registryId - ID del oscilador
     */
    markStarted(registryId) {
      const info = this._nodes.get(registryId);
      if (info) info.started = true;
    },

    /**
     * Registra un AudioBufferSourceNode y devuelve un ID único
     * @param {AudioBufferSourceNode} source - BufferSource a registrar
     * @param {string} category - Categoría para agrupar
     * @returns {string} ID único del nodo
     */
    registerBufferSource(source, category = "general") {
      const registryId = `buffer_${++this._idCounter}_${category}`;
      this._nodes.set(registryId, {
        type: "bufferSource",
        node: source,
        category,
        createdAt: Date.now()
      });
      // Auto-cleanup cuando termine de reproducir
      source.onended = () => this._cleanupNode(registryId);
      return registryId;
    },

    /**
     * Registra un nodo de audio genérico (GainNode, BiquadFilterNode, etc.)
     * @param {AudioNode} node - Nodo a registrar
     * @param {string} category - Categoría para agrupar
     * @returns {string} ID único del nodo
     */
    registerNode(node, category = "general") {
      const registryId = `node_${++this._idCounter}_${category}`;
      this._nodes.set(registryId, {
        type: "generic",
        node,
        category,
        createdAt: Date.now()
      });
      return registryId;
    },

    /**
     * Libera un nodo específico por su ID de registro
     * @param {string} registryId - ID del nodo a liberar
     * @returns {boolean} True si se liberó correctamente
     */
    release(registryId) {
      return this._cleanupNode(registryId);
    },

    /**
     * Limpia un nodo (detiene si es oscilador, desconecta)
     * @private
     */
    _cleanupNode(registryId) {
      const info = this._nodes.get(registryId);
      if (!info) return false;

      try {
        // Si es un oscilador iniciado pero no detenido, detenerlo
        if (info.type === "oscillator" && info.started && !info.stopped) {
          info.node.stop();
          info.stopped = true;
        }
        // Desconectar el nodo
        info.node.disconnect();
      } catch (e) {
        window.RedDeFallos?.anotar(e, 'resource-registry.js · _cleanupNode');
        // Ignorar errores (ej: nodo ya desconectado o detenido)
      }

      this._nodes.delete(registryId);
      return true;
    },

    /**
     * Libera todos los nodos de una categoría específica
     * @param {string} category - Categoría a liberar
     * @returns {number} Número de nodos liberados
     */
    releaseCategory(category) {
      let releasedCount = 0;
      for (const [id, info] of this._nodes) {
        if (info.category === category) {
          this._cleanupNode(id);
          releasedCount++;
        }
      }
      return releasedCount;
    },

    /**
     * Libera TODOS los nodos registrados
     * @returns {number} Número de nodos liberados
     */
    releaseAll() {
      const count = this._nodes.size;
      for (const id of this._nodes.keys()) {
        this._cleanupNode(id);
      }
      return count;
    },

    /**
     * Obtiene estadísticas de nodos activos
     * @returns {Object} Estadísticas
     */
    getStats() {
      const stats = { total: this._nodes.size, byCategory: {}, byType: {} };
      for (const [, info] of this._nodes) {
        stats.byCategory[info.category] = (stats.byCategory[info.category] || 0) + 1;
        stats.byType[info.type] = (stats.byType[info.type] || 0) + 1;
      }
      return stats;
    },

    /**
     * Lista nodos activos (para debugging)
     * @returns {Object[]} Lista de nodos
     */
    list() {
      return Array.from(this._nodes.entries()).map(([id, info]) => ({
        id,
        type: info.type,
        category: info.category,
        started: info.started,
        stopped: info.stopped,
        age: Date.now() - info.createdAt
      }));
    }
  };

  // ============================================
  // LISTENER REGISTRY
  // ============================================

  /**
   * Registro centralizado de listeners - Evita fugas de memoria
   */
  const ListenerRegistry = {
    _listeners: new Map(),
    _idCounter: 0,

    /**
     * Registra un event listener y devuelve un ID único para rastrearlo
     * @param {EventTarget} target - Elemento o objeto donde añadir el listener
     * @param {string} eventType - Tipo de evento (click, keydown, etc.)
     * @param {Function} handler - Función manejadora
     * @param {Object|boolean} options - Opciones del listener
     * @param {string} category - Categoría para agrupar listeners (ej: "modal", "ui", "audio")
     * @returns {string|null} ID único del listener o null si falla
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
     * @param {string} registryId - ID del listener
     * @returns {boolean} True si se eliminó correctamente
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
     * @param {string} category - Categoría a eliminar
     * @returns {number} Número de listeners eliminados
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
     * @param {EventTarget} target - Target a limpiar
     * @returns {number} Número de listeners eliminados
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
     * @returns {number} Número de listeners eliminados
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
     * @returns {Object} Estadísticas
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
     * @returns {Object[]} Lista de listeners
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
  // UTILIDADES DE LISTENERS GESTIONADOS
  // ============================================

  /**
   * Wrapper para addEventListener que registra automáticamente para cleanup.
   * Usar en modales, paneles y elementos dinámicos que se crean/destruyen.
   *
   * @param {HTMLElement} element - Elemento donde añadir el listener
   * @param {string} eventType - Tipo de evento
   * @param {Function} handler - Handler del evento
   * @param {string} category - Categoría para agrupar (ej: "modal:effects", "panel:pianoroll")
   * @param {Object|boolean} options - Opciones del listener
   * @returns {string|null} ID del registro para cleanup manual si es necesario
   *
   * @example
   * const modalCategory = `modal:${Date.now()}`;
   * addManagedListener(closeBtn, 'click', closeModal, modalCategory);
   * addManagedListener(saveBtn, 'click', handleSave, modalCategory);
   * // Al cerrar: ListenerRegistry.removeCategory(modalCategory);
   */
  function addManagedListener(element, eventType, handler, category = "managed", options = false) {
    return ListenerRegistry.add(element, eventType, handler, options, category);
  }


  /**
   * Información de diagnóstico de todos los registros
   * @returns {Object} Estadísticas combinadas
   */
  function getResourceRegistryInfo() {
    return {
      timers: TimerRegistry.getStats(),
      listeners: ListenerRegistry.getStats(),
      audioNodes: AudioNodeRegistry.getStats(),
    };
  }

  /**
   * Limpieza general de todos los recursos
   * @returns {Object} Conteos de recursos limpiados
   */
  function cleanupAllResources() {
    const timersCleared = TimerRegistry.clearAll();
    const listenersRemoved = ListenerRegistry.removeAll();
    const audioNodesReleased = AudioNodeRegistry.releaseAll();
    console.log(`[ResourceRegistry] Cleanup: ${timersCleared} timers, ${listenersRemoved} listeners, ${audioNodesReleased} audio nodes`);
    return { timersCleared, listenersRemoved, audioNodesReleased };
  }

  // ============================================
  // EXPORTACIÓN
  // ============================================

  const ResourceRegistry = {
    // Registros
    TimerRegistry,
    ListenerRegistry,
    AudioNodeRegistry,

    // Utilidades
    addManagedListener,

    // Diagnóstico
    getResourceRegistryInfo,
    cleanupAllResources,
  };

  // Exportación dual
  window.ResourceRegistry = ResourceRegistry;

  // Compatibilidad con uso directo
  // exports retirados (duelo colisiones 2026-07-09): TimerRegistry,
  // ListenerRegistry, addManagedListener y createManagedModal — PISADOS por los
  // gemelos de registry-system.js (carga después, API idéntica verificada
  // método a método); todos los consumidores entran por window y usan aquéllos.
  // Los locales de aquí solo alimentan ResourceRegistry.cleanupAllResources /
  // getResourceRegistryInfo, que hoy NADIE llama (limpiarían registros vacíos).
  // AudioNodeRegistry SÍ es único de este módulo y está VIVO (gaita-drone,
  // orbita-ritual-layer, celtic-percussion).
  window.AudioNodeRegistry = AudioNodeRegistry;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = ResourceRegistry;
  }

  console.log('[ResourceRegistry] Módulo cargado');

})();
