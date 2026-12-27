/**
 * ============================================================================
 *  NEON GRID MIXER - Core Utilities
 * ============================================================================
 *  Utilidades generales para la aplicación.
 *
 *  Responsabilidades:
 *  - Parseo seguro de JSON
 *  - Throttle y debounce de funciones
 *  - Utilidades de cleanup de recursos
 *  - Auto-cleanup con MutationObserver
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // PARSEO SEGURO DE JSON
  // ============================================

  /**
   * Parsea JSON de forma segura, retornando un valor por defecto si falla.
   * Útil para datos de localStorage que pueden estar corruptos.
   *
   * @param {string} jsonString - String JSON a parsear
   * @param {*} defaultValue - Valor a retornar si el parse falla (default: null)
   * @returns {*} El objeto parseado o el valor por defecto
   *
   * @example
   * const data = safeJsonParse(localStorage.getItem('key'), {});
   * const list = safeJsonParse(localStorage.getItem('list'), []);
   */
  function safeJsonParse(jsonString, defaultValue = null) {
    if (jsonString === null || jsonString === undefined) {
      return defaultValue;
    }
    try {
      return JSON.parse(jsonString);
    } catch (error) {
      console.warn('[safeJsonParse] Failed to parse JSON:', error.message);
      return defaultValue;
    }
  }

  // ============================================
  // THROTTLE Y DEBOUNCE
  // ============================================

  /**
   * Crea una versión throttled de una función (máx 1 llamada cada delayMs)
   * Ideal para mousemove, scroll, resize
   * @param {Function} fn - Función a throttlear
   * @param {number} delayMs - Mínimo tiempo entre llamadas (default 16ms = ~60fps)
   * @returns {Function} Función throttled
   */
  function createThrottledHandler(fn, delayMs = 16) {
    let lastCallTime = 0;
    let scheduledRafId = null;
    let lastEvent = null;
    let lastThis = null;

    return function throttledHandler(event) {
      const now = performance.now();
      const timeSinceLastCall = now - lastCallTime;
      // Guardar siempre el evento/contexto más reciente para el trailing call.
      lastEvent = event;
      lastThis = this;

      if (timeSinceLastCall >= delayMs) {
        lastCallTime = now;
        fn.call(this, event);
      } else if (!scheduledRafId) {
        // Programar la última llamada para no perder el evento final. FIX: antes el
        // RAF usaba el 'event' capturado al programarse (el primero descartado de la
        // ventana), no el último recibido → entregaba coordenadas obsoletas/saltos
        // en faders y automation.
        scheduledRafId = requestAnimationFrame(() => {
          scheduledRafId = null;
          lastCallTime = performance.now();
          fn.call(lastThis, lastEvent);
        });
      }
    };
  }

  /**
   * Crea una versión debounced de una función (ejecuta después de delay sin llamadas)
   * Ideal para input de texto, búsquedas
   * @param {Function} fn - Función a debouncear
   * @param {number} delayMs - Tiempo de espera (default 150ms)
   * @returns {Function} Función debounced
   */
  function createDebouncedHandler(fn, delayMs = 150) {
    let timeoutId = null;

    return function debouncedHandler(...args) {
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        timeoutId = null;
        fn.apply(this, args);
      }, delayMs);
    };
  }

  /**
   * Wrapper para añadir listener de mousemove throttled automáticamente
   * @param {Function} handler - Handler del mousemove
   * @param {Function} cleanupCallback - Función a llamar con el cleanup handler
   * @param {number} throttleMs - Intervalo de throttle (default 16ms)
   * @returns {Function} Handler throttled
   */
  function addThrottledMouseMove(handler, cleanupCallback, throttleMs = 16) {
    const throttledHandler = createThrottledHandler(handler, throttleMs);
    document.addEventListener("mousemove", throttledHandler);

    if (typeof cleanupCallback === "function") {
      cleanupCallback(() => {
        document.removeEventListener("mousemove", throttledHandler);
      });
    }

    return throttledHandler;
  }

  // ============================================
  // CLEANUP DE RECURSOS
  // ============================================

  /**
   * Función de cleanup global que limpia timers y listeners por categoría.
   * Útil para limpiar recursos al cerrar modales, paneles, etc.
   * @param {string} category - Categoría a limpiar
   * @returns {Object} Conteo de recursos limpiados
   */
  function cleanupCategory(category) {
    let timersCleaned = 0;
    let listenersCleaned = 0;

    if (typeof TimerRegistry !== 'undefined' && TimerRegistry.clearCategory) {
      timersCleaned = TimerRegistry.clearCategory(category);
    }
    if (typeof ListenerRegistry !== 'undefined' && ListenerRegistry.removeCategory) {
      listenersCleaned = ListenerRegistry.removeCategory(category);
    }

    console.log(`[Cleanup] Categoría "${category}": ${timersCleaned} timers, ${listenersCleaned} listeners limpiados`);
    return { timers: timersCleaned, listeners: listenersCleaned };
  }

  /**
   * Obtiene diagnóstico completo de recursos activos (para debugging).
   * @returns {Object} Diagnóstico de recursos
   */
  function getResourceDiagnostics() {
    return {
      timers: typeof TimerRegistry !== 'undefined' ? TimerRegistry.getStats() : { total: 0 },
      listeners: typeof ListenerRegistry !== 'undefined' ? ListenerRegistry.getStats() : { total: 0 },
      timestamp: Date.now()
    };
  }

  // ============================================
  // AUTO-CLEANUP CON MUTATION OBSERVER
  // ============================================

  /**
   * Mapa de elementos observados para auto-cleanup.
   * Almacena elemento -> categoría de listeners.
   */
  const observedElementsForCleanup = new WeakMap();

  /**
   * Registra un elemento para auto-cleanup cuando sea removido del DOM.
   * @param {HTMLElement} element - Elemento a observar
   * @param {string} category - Categoría de ListenerRegistry a limpiar
   */
  function registerElementForAutoCleanup(element, category) {
    if (element && category) {
      observedElementsForCleanup.set(element, category);
    }
  }

  /**
   * MutationObserver que detecta elementos removidos y limpia sus listeners.
   */
  let domCleanupObserver = null;

  /**
   * Inicializa el observer de cleanup del DOM
   */
  function initDomCleanupObserver() {
    if (domCleanupObserver) return; // Ya inicializado

    domCleanupObserver = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const removedNode of mutation.removedNodes) {
          if (removedNode.nodeType === Node.ELEMENT_NODE) {
            // Verificar si el elemento tiene categoría registrada
            const category = observedElementsForCleanup.get(removedNode);
            if (category) {
              cleanupCategory(category);
              observedElementsForCleanup.delete(removedNode);
            }

            // También verificar elementos hijos
            if (removedNode.querySelectorAll) {
              const childElements = removedNode.querySelectorAll('*');
              for (const childElement of childElements) {
                const childCategory = observedElementsForCleanup.get(childElement);
                if (childCategory) {
                  cleanupCategory(childCategory);
                  observedElementsForCleanup.delete(childElement);
                }
              }
            }
          }
        }
      }
    });

    // Iniciar observación del DOM cuando esté listo
    if (document.body) {
      domCleanupObserver.observe(document.body, {
        childList: true,
        subtree: true
      });
      console.log('[DOMCleanup] MutationObserver para auto-cleanup activo');
    } else {
      document.addEventListener('DOMContentLoaded', () => {
        domCleanupObserver.observe(document.body, {
          childList: true,
          subtree: true
        });
        console.log('[DOMCleanup] MutationObserver para auto-cleanup activo');
      });
    }
  }

  // ============================================
  // DEFENSIVE HELPERS
  // ============================================

  /**
   * Llama a una función solo si existe, retornando undefined si no.
   * Elimina la necesidad de repetir `typeof fn === 'function' ? fn(...) : undefined`
   *
   * @param {*} fn - Potencial función a llamar
   * @param {...*} args - Argumentos a pasar a la función
   * @returns {*} El resultado de fn(...args) o undefined si fn no es función
   *
   * @example
   * // Antes:
   * if (typeof callback === 'function') callback(data);
   *
   * // Después:
   * safeCall(callback, data);
   *
   * // Con retorno:
   * const result = safeCall(maybeGetter, arg1, arg2) ?? defaultValue;
   */
  function safeCall(fn, ...args) {
    return typeof fn === 'function' ? fn(...args) : undefined;
  }

  /**
   * Versión de safeCall que preserva el contexto `this`
   *
   * @param {Object} context - Contexto (this) para la llamada
   * @param {*} fn - Potencial función a llamar
   * @param {...*} args - Argumentos a pasar a la función
   * @returns {*} El resultado de fn.call(context, ...args) o undefined
   *
   * @example
   * safeCallWith(this, this.onUpdate, newValue);
   */
  function safeCallWith(context, fn, ...args) {
    return typeof fn === 'function' ? fn.call(context, ...args) : undefined;
  }

  /**
   * Obtiene un valor de un objeto de forma segura, soportando paths anidados
   *
   * @param {Object} obj - Objeto del cual obtener el valor
   * @param {string} path - Path separado por puntos (e.g., 'a.b.c')
   * @param {*} defaultValue - Valor por defecto si no existe
   * @returns {*} El valor encontrado o defaultValue
   *
   * @example
   * safeGet(state, 'transport.playing', false);
   * safeGet(clip, 'audio.buffer.duration', 0);
   */
  function safeGet(obj, path, defaultValue = undefined) {
    if (obj == null || typeof path !== 'string') return defaultValue;

    const keys = path.split('.');
    let current = obj;

    for (const key of keys) {
      if (current == null || typeof current !== 'object') {
        return defaultValue;
      }
      current = current[key];
    }

    return current !== undefined ? current : defaultValue;
  }

  // ============================================
  // UTILIDADES ADICIONALES
  // ============================================

  /**
   * Clamp un valor entre min y max
   * @param {number} value - Valor a restringir
   * @param {number} min - Valor mínimo
   * @param {number} max - Valor máximo
   * @returns {number} Valor restringido
   */
  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  /**
   * Genera un ID único
   * @param {string} prefix - Prefijo opcional
   * @returns {string} ID único
   */
  function generateUniqueId(prefix = 'id') {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Convierte un valor a un rango diferente (mapeo lineal)
   * @param {number} value - Valor a mapear
   * @param {number} fromMin - Mínimo del rango original
   * @param {number} fromMax - Máximo del rango original
   * @param {number} toMin - Mínimo del rango destino
   * @param {number} toMax - Máximo del rango destino
   * @returns {number} Valor mapeado
   */
  function mapRange(value, fromMin, fromMax, toMin, toMax) {
    const normalized = (value - fromMin) / (fromMax - fromMin);
    return toMin + normalized * (toMax - toMin);
  }

  /**
   * Interpolación lineal entre dos valores
   * @param {number} a - Valor inicial
   * @param {number} b - Valor final
   * @param {number} t - Factor de interpolación (0-1)
   * @returns {number} Valor interpolado
   */
  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  // Inicializar observer
  initDomCleanupObserver();

  // ============================================
  // EXPORTACIÓN
  // ============================================

  const Utils = {
    // Parseo
    safeJsonParse,

    // Defensive helpers
    safeCall,
    safeCallWith,
    safeGet,

    // Throttle/Debounce
    createThrottledHandler,
    createDebouncedHandler,
    addThrottledMouseMove,

    // Cleanup
    cleanupCategory,
    getResourceDiagnostics,
    registerElementForAutoCleanup,

    // Utilidades generales
    clamp,
    generateUniqueId,
    mapRange,
    lerp,
  };

  // Exportación dual
  window.Utils = Utils;

  // Compatibilidad con uso directo
  window.safeJsonParse = safeJsonParse;
  window.safeCall = safeCall;
  window.safeCallWith = safeCallWith;
  window.safeGet = safeGet;
  window.createThrottledHandler = createThrottledHandler;
  window.createDebouncedHandler = createDebouncedHandler;
  window.addThrottledMouseMove = addThrottledMouseMove;
  window.cleanupCategory = cleanupCategory;
  window.getResourceDiagnostics = getResourceDiagnostics;
  window.registerElementForAutoCleanup = registerElementForAutoCleanup;
  // Congela en profundidad una tabla de configuración declarativa. El porqué:
  // en este código un pisotón accidental a una tabla viva es un no-op silencioso
  // (o peor, un cambio de mezcla sin autor); congelada, el escritor accidental
  // FALLA RUIDOSAMENTE en modo estricto — que es justo lo que queremos. El A/B
  // legítimo sigue funcionando: se REEMPLAZA el objeto entero (window.X = {…}),
  // no se muta la tabla por dentro. Solo para tablas declarativas de src/config/,
  // nunca para estado vivo.
  function congelarTablaConfig(tabla) {
    if (tabla && typeof tabla === 'object' && !Object.isFrozen(tabla)) {
      Object.freeze(tabla);
      for (const valor of Object.values(tabla)) congelarTablaConfig(valor);
    }
    return tabla;
  }
  window.congelarTablaConfig = congelarTablaConfig;

  window.clamp = clamp;
  window.generateUniqueId = generateUniqueId;
  window.mapRange = mapRange;
  window.lerp = lerp;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Utils;
  }

  console.log('[Utils] Módulo cargado');

})();
