/**
 * PODA DEL DOM DE ESCRITORIO EN MÓVIL — "en móvil sigue cargando el arrangement y todo".
 *
 * La fachada móvil (mobile-dj) solo OCULTA el DAW de escritorio (~440 paneles, 328 KB
 * de HTML): el árbol entero sigue en el documento consumiendo memoria, recálculos de
 * estilo y compositing en cada frame — el "va lentísimo TODO" de gama baja. La app DEBE
 * arrancar con el DOM completo (cientos de inits buscan sus elementos), así que la
 * estrategia es: arrancar normal → cuando la fachada está asentada, ELIMINAR el DOM de
 * escritorio del documento.
 *
 * Lo único que se conserva (movido a un holder display:none, SIGUE CONECTADO):
 *  - los controles que la fachada espeja con fire()/mirrorOptions — sus listeners están
 *    delegados en document y necesitan el bubbling (un nodo suelto no burbujea);
 *  - #toastStack (avisos) y todo lo dinámico añadido a <body> (badge de audio, etc.),
 *    que no está en la lista de poda.
 *
 * Escribir en refs cacheadas de nodos ya podados es inocuo (sin layout al estar
 * desconectados); los lectores del DOM de esta app van con guards de null.
 *
 * Tras podar NO se puede "des-podar": el botón Avanzado recarga con ?desktopmode=1
 * (shim del deploy) para obtener la UI completa. Opt-out: window.MOBILE_PRUNE_DOM=false
 * (o ?prune=0 en el deploy).
 */
(function() {
  'use strict';

  // IDs que mobile-dj espeja (ver byId() en mobile-dj.js) — deben seguir conectados —
  // MÁS la cadena de reenvío de los controles unificados: el handler de
  // autoDjGenreUnified reenvía a #autoComposerGenre (donde vive la lógica real del
  // cambio de género) y a #autoDjSimpleGenre; sin ellos el cambio era no-op silencioso
  // (guards de null). Análogo para secundario/intensidad (autodj-controls.js).
  const KEPT_CONTROL_IDS = [
    'autoDjGenreUnified',
    'autoDjSecondaryGenreUnified',
    'autoDjEnergyUnified',
    'autoDjBlendUnified',
    'autoDjPlayBtn',
    'autoDjScaleBadge',
    'autoDjSectionBadge',
    'autoComposerGenre',
    'autoComposerSecondaryGenre',
    'autoComposerIntensity',
    'autoDjSimpleGenre',
    'autoDjSimpleBars',
    'autoDjSimplePrompt',
    'autoDjSimpleBpm',
    // Knobs de máster que getMixSnapshot (autosave) lee del DOM como fuente de verdad.
    'drive',
    'delayMix',
    'masterVol',
    'masterFuzz',
    // Controles que applyAutoComposerGenreImmediate usa para APLICAR el perfil de tono
    // por género (el DOM es su fuente de verdad, patrón legacy): sin ellos, tras la
    // poda el cambio de género dejaba el tono a medias (guards de null silenciosos).
    'freeverbEnableBtn',
    'freeverbRoomSize',
    'freeverbDamping',
    'freeverbWet',
    'masterComp',
    'masterEqLow',
    'masterEqMid',
    'masterEqHigh',
    'swing',
    'humanize',
    'sidechain',
    'sidechainSource',
    'tempo',
  ];

  // Contenedores raíz del DAW de escritorio en index.html. #main-content es ~95% del
  // árbol; el resto son docks/overlays/paneles flotantes. Lista curada a propósito:
  // lo que no esté aquí (elementos dinámicos, #toastStack, #mobileDj) sobrevive.
  const PRUNE_SELECTORS = [
    '#main-content',
    '#panelSidebarDock',
    '#panelDock',
    '#panelDrawer',
    '#panelDrawerOverlay',
    '.quick-dock',
    '#performanceHud',
    '#tutorialOverlay',
    '#presetBrowserOverlay',
    '#presetBrowser',
    '#panelDocsOverlay',
    '#featurePanelOverlay',
    '.feature-panel',
    '.bg-shape',
  ];

  function pruneDesktopDomForMobile() {
    if (window.__desktopDomPruned) return 0;

    const keptControlsHolder = document.createElement('div');
    keptControlsHolder.id = 'mobileKeptControls';
    keptControlsHolder.style.display = 'none';
    for (const controlId of KEPT_CONTROL_IDS) {
      const control = document.getElementById(controlId);
      if (control) keptControlsHolder.appendChild(control);
    }
    document.body.appendChild(keptControlsHolder);

    let removedCount = 0;
    for (const selector of PRUNE_SELECTORS) {
      document.querySelectorAll(selector).forEach((element) => {
        // Nunca podar la propia fachada ni nada que viva dentro de ella.
        if (element.closest && element.closest('#mobileDj')) return;
        element.remove();
        removedCount += 1;
      });
    }

    window.__desktopDomPruned = true;
    if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) {
      console.log(`[MobileDomPrune] DOM de escritorio podado (${removedCount} contenedores)`);
    }
    return removedCount;
  }

  window.pruneDesktopDomForMobile = pruneDesktopDomForMobile;
})();
