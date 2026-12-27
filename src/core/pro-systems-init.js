// Inicializadores LAZY de los sistemas "Pro" (metering, multibanda, export, MIDI pro, transient
// shaper, preset browser, AI Music Creator). Migrados del monolito app.js (lote 122). Son
// idempotentes (guardados por flags) y se invocan on-demand desde navegación/workspace; mover su
// definición no cambia CUÁNDO se llaman (callers intactos), solo dónde viven.
// Deps globales (runtime): los flags proSystemsInitialized / aiMusicCreatorInitialized (let de
// app.js, REASIGNADOS aquí vía el global lexical scope), las init* (window.* en src/), initPresetBrowser,
// AIMusicCreator (var global de app.js), devLog (src/core/debug-logging.js, lote 111).
(function () {
  "use strict";

  // Inicializa todos los sistemas profesionales una sola vez.
  function initAllProSystems() {
    if (proSystemsInitialized) return;
    initProfessionalMetering();
    initMultibandControls();
    initExportControls();
    initProMidiControls();
    proSystemsInitialized = true;
    devLog("ProSystems", " All professional systems initialized");
  }

  // Garantiza que los sistemas Pro están inicializados.
  function ensureProSystemsInitialized() {
    initAllProSystems();
  }

  // Garantiza que el preset browser está inicializado.
  function ensurePresetBrowserInitialized() {
    initPresetBrowser();
  }

  // Garantiza que el AI Music Creator está inicializado (reintenta si la clase aún no existe).
  function ensureAiMusicCreatorInitialized() {
    if (aiMusicCreatorInitialized) return;
    try {
      if (AIMusicCreator && typeof AIMusicCreator.init === "function") {
        AIMusicCreator.init();
        aiMusicCreatorInitialized = true;
      }
    } catch (error) {
      window.RedDeFallos?.anotar(error, 'pro-systems-init.js · ensureAiMusicCreatorInitialized');
      // Si todavía no existe AIMusicCreator, se reintentará más tarde.
    }
  }

  window.initAllProSystems = initAllProSystems;
  window.ensureProSystemsInitialized = ensureProSystemsInitialized;
  window.ensurePresetBrowserInitialized = ensurePresetBrowserInitialized;
  window.ensureAiMusicCreatorInitialized = ensureAiMusicCreatorInitialized;
})();
