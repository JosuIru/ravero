// Sincroniza el botón de colapsar/expandir la barra lateral con el estado actual,
// migrado del monolito (lote 82). Actualiza title y atributos ARIA según si .app
// tiene la clase sidebar-collapsed. No hace nada en viewports estrechos (<=900px),
// donde el sidebar usa otro modo. Deps en src/: getCachedSelector (dom-cache).
(function () {
  "use strict";

  function updateSidebarCollapseUi() {
    const collapseBtn = document.getElementById("sidebarCollapseBtn");
    const appRoot = getCachedSelector(".app");
    if (!collapseBtn || !appRoot || window.innerWidth <= 900) return;
    const collapsed = appRoot.classList.contains("sidebar-collapsed");
    collapseBtn.title = collapsed ? "Expandir navegación" : "Colapsar navegación";
    collapseBtn.setAttribute("aria-label", collapsed ? "Expandir barra lateral" : "Colapsar barra lateral");
    collapseBtn.setAttribute("aria-expanded", collapsed ? "false" : "true");
  }

  window.updateSidebarCollapseUi = updateSidebarCollapseUi;
})();
