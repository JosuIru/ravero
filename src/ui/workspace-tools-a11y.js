/**
 * Accesibilidad del Centro de control (workspaceToolsPanel) — Fase 2 UX.
 *
 * Convierte el panel en un drawer accesible SIN reescribir el toggle existente:
 * observa la clase `.tools-hidden` (la fuente de verdad de visibilidad) y reacciona
 * a las transiciones abrir/cerrar las gestione quien las gestione.
 *
 * Comportamiento:
 *  - Al ABRIR: recuerda el elemento disparador y lleva el foco al buscador
 *    (el buscador es la columna vertebral del panel).
 *  - Al CERRAR: devuelve el foco al elemento que abrió el panel.
 *  - Escape: cierra el panel cuando está abierto y el foco está dentro.
 *
 * Es un drawer NO modal a propósito: el panel de ajustes coexiste con el trabajo,
 * así que NO se atrapa el foco (el usuario debe poder ver el efecto de lo que cambia).
 * Por eso es role="region", no un dialog modal.
 */
(function () {
  'use strict';

  function init() {
    const panel = document.getElementById('workspaceToolsPanel');
    if (!panel) return;

    const searchInput = document.getElementById('workspaceToolsSearch');
    let lastTriggerElement = null;

    const isPanelOpen = () => !panel.classList.contains('tools-hidden');

    function closePanel() {
      if (typeof window.toggleWorkspaceToolsPanel === 'function' && isPanelOpen()) {
        window.toggleWorkspaceToolsPanel();
      }
    }

    function moveFocusTo(element) {
      if (!element || typeof element.focus !== 'function') return;
      try {
        element.focus({ preventScroll: true });
      } catch {
        element.focus();
      }
    }

    // Estado inicial: el observer solo reacciona a CAMBIOS posteriores, así que si
    // el panel arranca abierto (restaurado de localStorage) no robamos el foco al cargar.
    let panelWasOpen = isPanelOpen();

    const visibilityObserver = new MutationObserver(() => {
      const panelIsOpen = isPanelOpen();
      if (panelIsOpen === panelWasOpen) return;
      panelWasOpen = panelIsOpen;

      if (panelIsOpen) {
        lastTriggerElement = document.activeElement;
        // requestAnimationFrame: tras quitar display:none el elemento aún no es
        // enfocable hasta el siguiente repaint.
        window.requestAnimationFrame(() => moveFocusTo(searchInput));
      } else {
        moveFocusTo(lastTriggerElement);
        lastTriggerElement = null;
      }
    });
    visibilityObserver.observe(panel, { attributes: true, attributeFilter: ['class'] });

    // Escape cierra el panel solo si está abierto y el foco vive dentro de él.
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || !isPanelOpen()) return;
      const activeElement = document.activeElement;
      if (panel.contains(activeElement)) {
        closePanel();
        event.stopPropagation();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
