/**
 * ============================================================================
 * LOGGER - Sistema de logging centralizado
 * ============================================================================
 * Permite activar/desactivar logs desde la interfaz.
 * Guarda la preferencia en localStorage.
 * ============================================================================
 */

(function() {
  'use strict';

  // MARCADOR DE BUILD GLOBAL (07-21): comprobable desde la consola en CUALQUIER modo
  // (AutoDJ, Radio, directo) — el marcador de la Radio solo se ve en su panel. Sirve
  // para confirmar que el hosting/navegador sirve el código actual (no un bundle rancio
  // cacheado). En consola: window.__BUILD__  → debe coincidir con el commit desplegado.
  //
  // NO SE EDITA A MANO (07-26). Se escribía a mano y se quedó clavado en 'r256+wip'
  // durante 22 revisiones: el panel de la radio decía r256 con el código de r278 ya
  // cargado, o sea que la señal apuntaba justo al revés de la realidad y mandaba a
  // depurar una caché que no era el problema. Ahora lo genera scripts/build/stamp-build.js
  // (revisión rNN del último commit + hash del ÁRBOL, que cambia con cualquier edición sin
  // commitear) y lo inyectan EN LA RESPUESTA el dev-server y build-web-bundle, así que el
  // valor de aquí abajo es solo el respaldo para quien sirva src/ por otra vía.
  // Refrescarlo en el fuente: npm run stamp
  window.__BUILD__ = 'r414+2692·b048bde+wip';
  try {
    console.log('%c[NGM] build ' + window.__BUILD__, 'color:#6cf;font-weight:700');
  } catch (e) { window.RedDeFallos?.anotar(e, 'logger.js · arranque'); /* noop */ }

  const STORAGE_KEY = 'neonGridMixer_devMode';

  // Estado inicial desde localStorage.
  // Producción: OFF por defecto (consola limpia). El modo dev es opt-in:
  // se activa con window.Logger.toggleDevMode() o el botón Dev en body.debug-mode.
  let devMode = localStorage.getItem(STORAGE_KEY) === 'true';

  // Guardar referencias originales
  const originalConsole = {
    log: console.log.bind(console),
    info: console.info.bind(console),
    debug: console.debug.bind(console),
    warn: console.warn.bind(console),
    error: console.error.bind(console)
  };

  /**
   * Logger centralizado
   */
  const Logger = {
    /**
     * Activa/desactiva modo desarrollo
     */
    setDevMode(enabled) {
      devMode = enabled;
      localStorage.setItem(STORAGE_KEY, enabled ? 'true' : 'false');

      if (enabled) {
        originalConsole.log('[Logger] Modo desarrollo ACTIVADO');
      } else {
        originalConsole.log('[Logger] Modo desarrollo DESACTIVADO - Solo se mostrarán errores');
      }

      // Actualizar UI si existe
      const toggle = document.getElementById('devModeToggle');
      if (toggle) {
        toggle.classList.toggle('active', enabled);
        toggle.setAttribute('aria-pressed', enabled);
        toggle.title = enabled ? 'Modo Dev: ON - Click para desactivar logs' : 'Modo Dev: OFF - Click para activar logs';
      }
    },

    /**
     * Obtiene estado actual
     */
    isDevMode() {
      return devMode;
    },

    /**
     * Toggle del modo
     */
    toggleDevMode() {
      this.setDevMode(!devMode);
      return devMode;
    },

    /**
     * Log normal (solo en dev mode)
     */
    log(...args) {
      if (devMode) {
        originalConsole.log(...args);
      }
    },

    /**
     * Info (solo en dev mode)
     */
    info(...args) {
      if (devMode) {
        originalConsole.info(...args);
      }
    },

    /**
     * Debug (solo en dev mode)
     */
    debug(...args) {
      if (devMode) {
        originalConsole.debug(...args);
      }
    },

    /**
     * Warn (siempre visible)
     */
    warn(...args) {
      originalConsole.warn(...args);
    },

    /**
     * Error (siempre visible)
     */
    error(...args) {
      originalConsole.error(...args);
    },

    /**
     * Log con prefijo de módulo (solo en dev mode)
     */
    module(moduleName, ...args) {
      if (devMode) {
        originalConsole.log(`[${moduleName}]`, ...args);
      }
    },

    /**
     * Acceso a console original (siempre funciona)
     */
    raw: originalConsole
  };

  // Sobrescribir console global para capturar todos los logs
  if (typeof window !== 'undefined') {
    // Proxy para console.log
    console.log = function(...args) {
      if (devMode) {
        originalConsole.log(...args);
      }
    };

    console.info = function(...args) {
      if (devMode) {
        originalConsole.info(...args);
      }
    };

    console.debug = function(...args) {
      if (devMode) {
        originalConsole.debug(...args);
      }
    };

    // warn y error siempre visibles
    // console.warn y console.error no se modifican
  }

  // Inicializar UI cuando el DOM esté listo
  function initUI() {
    const toggle = document.getElementById('devModeToggle');
    if (toggle) {
      toggle.classList.toggle('active', devMode);
      toggle.setAttribute('aria-pressed', devMode);
      toggle.title = devMode ? 'Modo Dev: ON - Click para desactivar logs' : 'Modo Dev: OFF - Click para activar logs';

      toggle.addEventListener('click', () => {
        Logger.toggleDevMode();
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initUI);
  } else {
    initUI();
  }

  // Exportar
  window.Logger = Logger;

  // Log inicial (usando raw para que siempre se vea)
  originalConsole.log('[Logger] Módulo cargado - Dev mode:', devMode ? 'ON' : 'OFF');

})();
