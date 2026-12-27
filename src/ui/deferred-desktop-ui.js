/**
 * DIFERIDO DE UI DE ESCRITORIO EN MÓVIL — "el móvil carga todo por detrás".
 *
 * La fachada móvil (mobile-dj) tapa el DAW de escritorio pero éste se construía
 * entero en el boot: overlays de MIDI Learn, snap grid, zoom de timeline, compás…
 * pura UI que en un Redmi 8 solo aporta jank. Este helper deja que esos inits se
 * REGISTREN en vez de ejecutarse: en escritorio corren igual que antes (mismo
 * setTimeout); en móvil quedan en cola hasta que el usuario pide la UI completa
 * (botón "Avanzado" de la fachada), momento en que se ejecutan una única vez.
 *
 * Uso en el sitio del init:  deferDesktopUiInit(initMiSistema, 500)
 * Disparo manual:            window.ensureDesktopUiInitialized()
 */
(function() {
  'use strict';

  const pendingDesktopUiInits = [];
  let desktopUiInitialized = false;

  function shouldDefer() {
    if (desktopUiInitialized) return false;
    // Mismo criterio que la fachada móvil (mobile-dj isMobile): dispositivo móvil
    // o viewport estrecho. Si la fachada no va a mostrarse, no hay nada que diferir.
    const mobileDevice = typeof window.IS_MOBILE_DEVICE !== 'undefined' && window.IS_MOBILE_DEVICE;
    const narrowViewport = window.matchMedia && window.matchMedia('(max-width: 768px)').matches;
    return Boolean(mobileDevice || narrowViewport);
  }

  function deferDesktopUiInit(initFn, delayMs) {
    if (typeof initFn !== 'function') return;
    if (shouldDefer()) {
      pendingDesktopUiInits.push(initFn);
      return;
    }
    setTimeout(initFn, Number(delayMs) || 0);
  }

  function ensureDesktopUiInitialized() {
    desktopUiInitialized = true;
    while (pendingDesktopUiInits.length) {
      const initFn = pendingDesktopUiInits.shift();
      try { initFn(); } catch (e) {
        console.warn('[DeferredDesktopUi] init falló:', e && e.message);
      }
    }
  }

  window.deferDesktopUiInit = deferDesktopUiInit;
  window.ensureDesktopUiInitialized = ensureDesktopUiInitialized;
})();
