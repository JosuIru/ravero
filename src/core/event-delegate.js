/**
 * Event Delegation Module
 * Centraliza el manejo de eventos usando delegación.
 * Un solo listener por tipo de evento en el documento.
 */

(function () {
  "use strict";

  const delegates = new Map(); // eventType -> Map<selector, handlers[]>
  const activeListeners = new Map(); // eventType -> listener
  let eventCount = 0;
  let delegateHits = 0;

  /**
   * Registra un handler delegado.
   * @param {string} eventType - Tipo de evento (click, input, change, etc.)
   * @param {string} selector - Selector CSS para filtrar elementos
   * @param {Function} handler - Función a ejecutar
   * @param {Object} options - Opciones adicionales
   * @returns {Function} Función para desregistrar
   */
  function on(eventType, selector, handler, options = {}) {
    // Crear mapa para este tipo de evento si no existe
    if (!delegates.has(eventType)) {
      delegates.set(eventType, new Map());
      attachRootListener(eventType, options);
    }

    const selectorMap = delegates.get(eventType);

    // Crear array de handlers para este selector si no existe
    if (!selectorMap.has(selector)) {
      selectorMap.set(selector, []);
    }

    const handlerEntry = {
      handler,
      once: options.once || false,
      capture: options.capture || false
    };

    selectorMap.get(selector).push(handlerEntry);
    eventCount++;

    // Retornar función de cleanup
    return () => off(eventType, selector, handler);
  }

  /**
   * Desregistra un handler.
   * @param {string} eventType - Tipo de evento
   * @param {string} selector - Selector CSS
   * @param {Function} handler - Handler a remover
   */
  function off(eventType, selector, handler) {
    const selectorMap = delegates.get(eventType);
    if (!selectorMap) return false;

    const handlers = selectorMap.get(selector);
    if (!handlers) return false;

    const index = handlers.findIndex(h => h.handler === handler);
    if (index === -1) return false;

    handlers.splice(index, 1);
    eventCount--;

    // Limpiar si no quedan handlers para este selector
    if (handlers.length === 0) {
      selectorMap.delete(selector);
    }

    // Limpiar si no quedan selectores para este evento
    if (selectorMap.size === 0) {
      removeRootListener(eventType);
      delegates.delete(eventType);
    }

    return true;
  }

  /**
   * Registra un handler que se ejecuta solo una vez.
   */
  function once(eventType, selector, handler, options = {}) {
    return on(eventType, selector, handler, { ...options, once: true });
  }

  /**
   * Adjunta el listener raíz al documento.
   */
  function attachRootListener(eventType, options = {}) {
    if (activeListeners.has(eventType)) return;

    const rootHandler = createRootHandler(eventType);
    const capturePhase = eventType === "focus" || eventType === "blur";

    document.addEventListener(eventType, rootHandler, {
      capture: capturePhase || options.capture,
      passive: eventType === "scroll" || eventType === "wheel"
    });

    activeListeners.set(eventType, rootHandler);
  }

  /**
   * Remueve el listener raíz.
   */
  function removeRootListener(eventType) {
    const listener = activeListeners.get(eventType);
    if (!listener) return;

    document.removeEventListener(eventType, listener, true);
    document.removeEventListener(eventType, listener, false);
    activeListeners.delete(eventType);
  }

  /**
   * Crea el handler raíz que delega a los handlers registrados.
   */
  function createRootHandler(eventType) {
    return function rootHandler(event) {
      const selectorMap = delegates.get(eventType);
      if (!selectorMap || selectorMap.size === 0) return;

      // Encontrar el elemento que coincide con algún selector
      let target = event.target;

      while (target && target !== document) {
        for (const [selector, handlers] of selectorMap) {
          if (target.matches && target.matches(selector)) {
            delegateHits++;

            // Clonar array para permitir modificaciones durante iteración
            const handlersToRun = [...handlers];

            for (const entry of handlersToRun) {
              try {
                entry.handler.call(target, event, target);

                // Remover si es once
                if (entry.once) {
                  off(eventType, selector, entry.handler);
                }
              } catch (error) {
                console.error(`[EventDelegate] Error en handler para "${selector}":`, error);
              }

              // Parar si el evento fue detenido
              if (event.cancelBubble) return;
            }
          }
        }

        target = target.parentElement;
      }
    };
  }

  /**
   * Helpers para eventos comunes.
   */
  const click = (selector, handler, options) => on("click", selector, handler, options);
  const input = (selector, handler, options) => on("input", selector, handler, options);
  const change = (selector, handler, options) => on("change", selector, handler, options);
  const submit = (selector, handler, options) => on("submit", selector, handler, options);
  const keydown = (selector, handler, options) => on("keydown", selector, handler, options);
  const keyup = (selector, handler, options) => on("keyup", selector, handler, options);

  /**
   * Registra múltiples handlers de una vez.
   * @param {Object} config - { eventType: { selector: handler } }
   */
  function registerMany(config) {
    const cleanups = [];

    for (const [eventType, selectors] of Object.entries(config)) {
      for (const [selector, handler] of Object.entries(selectors)) {
        cleanups.push(on(eventType, selector, handler));
      }
    }

    // Retornar función que limpia todos
    return () => cleanups.forEach(cleanup => cleanup());
  }

  /**
   * Obtiene estadísticas del sistema.
   */
  function getStats() {
    const byEvent = {};
    for (const [eventType, selectorMap] of delegates) {
      byEvent[eventType] = {
        selectors: selectorMap.size,
        handlers: Array.from(selectorMap.values())
          .reduce((sum, handlers) => sum + handlers.length, 0)
      };
    }

    return {
      totalHandlers: eventCount,
      rootListeners: activeListeners.size,
      delegateHits,
      byEvent
    };
  }

  /**
   * Limpia todos los handlers y listeners.
   */
  function clear() {
    for (const eventType of activeListeners.keys()) {
      removeRootListener(eventType);
    }
    delegates.clear();
    eventCount = 0;
  }

  // API pública
  window.EventDelegate = {
    on,
    off,
    once,
    // Helpers
    click,
    input,
    change,
    submit,
    keydown,
    keyup,
    // Bulk
    registerMany,
    // Utils
    getStats,
    clear
  };

  // Alias corto
  window.ED = window.EventDelegate;
})();
