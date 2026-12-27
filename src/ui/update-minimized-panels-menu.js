/**
 * AUTO-MIGRATED: updateMinimizedPanelsMenu (Fase 3)
 */
(function() {
  'use strict';

  // Crea el contenedor del menú (una vez) y cablea los botones del sidebar. El
  // CONTENIDO lo construye toggleSidebarPanelsMenu con el estado vivo, por eso no
  // necesita recibir minimizedByTabGroup (2026-08-17: se pasaba y se ignoraba).
  function updateMinimizedPanelsMenu() {
    // Crear menú si no existe
    if (!sidebarPanelsMenu) {
      sidebarPanelsMenu = document.createElement("div");
      sidebarPanelsMenu.className = "sidebar-panels-menu glass";
      sidebarPanelsMenu.hidden = true;
      document.body.appendChild(sidebarPanelsMenu);
  
      // Cerrar menú al hacer click fuera
      document.addEventListener("click", (e) => {
        if (sidebarPanelsMenu && !sidebarPanelsMenu.contains(e.target) && !e.target.closest(".sidebar-btn[data-tab]")) {
          closeSidebarPanelsMenu();
        }
      });
    }
  
    // Añadir listeners a TODOS los botones del sidebar (no solo los minimizados)
    document.querySelectorAll(".app-sidebar .sidebar-btn[data-tab]").forEach((btn) => {
      if (btn._panelsMenuHandler) return;
      btn._panelsMenuHandler = (e) => {
        const tab = btn.dataset.tab;
        if (tab === "all") return; // El botón "Todo" tiene su propio comportamiento
        e.stopPropagation();
        toggleSidebarPanelsMenu(btn, tab);
      };
      btn.addEventListener("click", btn._panelsMenuHandler);
    });
  }

  window.updateMinimizedPanelsMenu = updateMinimizedPanelsMenu;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] updateMinimizedPanelsMenu cargado');
})();
