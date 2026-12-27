/**
 * ============================================================================
 * DOM CACHE SYSTEM
 * Sistema de caché para elementos DOM y gestión de event listeners
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // DOM ELEMENT CACHE
  // ============================================

  const domElementCache = new Map();
  const domSelectorCache = new Map();
  const domSelectorAllCache = new Map();
  let domCacheVersion = 0;

  /**
   * Obtiene un elemento por ID con caché
   */
  function getEl(id) {
    // Hit válido: devolver directo (mismo coste que antes).
    const cached = domElementCache.get(id);
    if (cached) return cached;
    // No cacheamos null: si el elemento aún no existe (paneles lazy,
    // subsistemas que arrancan con setTimeout), re-resolvemos en la próxima
    // llamada en vez de dejarlo inalcanzable hasta un invalidateDomCache global.
    const el = document.getElementById(id);
    if (el) domElementCache.set(id, el);
    return el;
  }

  /**
   * querySelector con caché.
   */
  function getCachedSelector(selector, refresh = false) {
    if (refresh || !domSelectorCache.has(selector)) {
      domSelectorCache.set(selector, document.querySelector(selector));
    }
    return domSelectorCache.get(selector);
  }

  /**
   * querySelectorAll con caché. Devuelve array.
   */
  function getCachedSelectorAll(selector, refresh = false) {
    if (refresh || !domSelectorAllCache.has(selector)) {
      domSelectorAllCache.set(selector, Array.from(document.querySelectorAll(selector)));
    }
    return domSelectorAllCache.get(selector);
  }

  /**
   * Invalida todo el caché de selectores
   */
  function invalidateDomCache() {
    domElementCache.clear();
    domSelectorCache.clear();
    domSelectorAllCache.clear();
    domCacheVersion++;
  }

  /**
   * Invalida solo un selector específico
   */
  function invalidateCachedSelector(selector) {
    domSelectorCache.delete(selector);
    domSelectorAllCache.delete(selector);
  }

  function clearElCache(id) {
    if (id) domElementCache.delete(id);
    else domElementCache.clear();
  }

  function getDomCacheVersion() {
    return domCacheVersion;
  }

  // ============================================
  // RAF DEBOUNCED HANDLER
  // ============================================

  function createRafDebouncedHandler(fn, delayMs = 120) {
    let timer = null;
    let raf = 0;
    return () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        if (raf) cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => {
          raf = 0;
          fn();
        });
      }, Math.max(40, Number(delayMs) || 120));
    };
  }

  // ============================================
  // EVENT LISTENER MANAGER
  // ============================================

  const EventListenerManager = {
    contexts: new Map(),

    add(contextId, target, type, handler, options = false) {
      if (!this.contexts.has(contextId)) {
        this.contexts.set(contextId, []);
      }
      target.addEventListener(type, handler, options);
      this.contexts.get(contextId).push({ target, type, handler, options });
    },

    cleanup(contextId) {
      const listeners = this.contexts.get(contextId);
      if (!listeners) return;
      listeners.forEach(({ target, type, handler, options }) => {
        try { target.removeEventListener(type, handler, options); } catch {}
      });
      this.contexts.delete(contextId);
      if (typeof window.devLog === 'function') {
        window.devLog("EventListenerManager", ` Cleaned up ${listeners.length} listeners for: ${contextId}`);
      }
    },

    hasContext(contextId) {
      return this.contexts.has(contextId) && this.contexts.get(contextId).length > 0;
    },

    getStats() {
      const stats = {};
      this.contexts.forEach((listeners, contextId) => { stats[contextId] = listeners.length; });
      return stats;
    }
  };

  // ============================================
  // ELEMENT VALUE HELPERS
  // ============================================

  function setElementValue(id, value) {
    const el = document.getElementById(id);
    if (el) { el.value = value; return true; }
    return false;
  }

  function getElementValue(id, defaultValue = '') {
    const el = document.getElementById(id);
    return el ? el.value : defaultValue;
  }

  // ============================================
  // EXPORTACIÓN
  // ============================================

  const DomCache = {
    domElementCache, domSelectorCache, domSelectorAllCache,
    getEl, getCachedSelector, getCachedSelectorAll,
    invalidateDomCache, invalidateCachedSelector, clearElCache,
    getDomCacheVersion, createRafDebouncedHandler,
    EventListenerManager, setElementValue, getElementValue,
  };

  window._domCache = DomCache;
  window.domElementCache = domElementCache;
  window.getEl = getEl;
  window.getCachedSelector = getCachedSelector;
  window.getCachedSelectorAll = getCachedSelectorAll;
  window.invalidateDomCache = invalidateDomCache;
  window.invalidateCachedSelector = invalidateCachedSelector;
  window.clearElCache = clearElCache;
  window.createRafDebouncedHandler = createRafDebouncedHandler;
  window.EventListenerManager = EventListenerManager;
  window.setElementValue = setElementValue;
  window.getElementValue = getElementValue;

  console.log('[DomCache] Módulo cargado');

})();
