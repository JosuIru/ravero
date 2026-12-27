/**
 * AUTO-MIGRATED: refreshWorkspacePanelSidebarDock (Fase 3)
 */
(function() {
  'use strict';

  function refreshWorkspacePanelSidebarDock() {
    const floatingDock = document.getElementById("panelSidebarDock");
    const minimizedKeys = state.panelOrder.filter((key) => state.panelMinimized.has(key));
    const mobile = window.innerWidth <= 900;
    const mobileDockHost = document.getElementById("sidebarMinimizedPanelsHost");
  
    // Limpiar dock flotante
    if (floatingDock) {
      floatingDock.innerHTML = "";
      floatingDock.hidden = true;
      floatingDock.style.display = "none";
    }
  
    // El dock flotante se mantiene exclusivo de escritorio.
    if (floatingDock && floatingDock.parentElement !== document.body) {
      document.body.appendChild(floatingDock);
    }
  
    // En escritorio: actualizar botones del sidebar con indicador de paneles minimizados
    if (!mobile) {
      // Obtener qué tab-groups tienen paneles minimizados
      const minimizedByTabGroup = {};
      minimizedKeys.forEach((key) => {
        const panel = getWorkspacePanelElement(key);
        if (panel) {
          const tabGroup = panel.dataset.tabGroup;
          if (tabGroup) {
            if (!minimizedByTabGroup[tabGroup]) minimizedByTabGroup[tabGroup] = [];
            minimizedByTabGroup[tabGroup].push(key);
          }
        }
      });
  
      // Actualizar cada botón del sidebar
      document.querySelectorAll(".app-sidebar .sidebar-btn[data-tab]").forEach((btn) => {
        const tab = btn.dataset.tab;
        const hasMinimized = minimizedByTabGroup[tab] && minimizedByTabGroup[tab].length > 0;
        btn.classList.toggle("has-minimized", hasMinimized);
  
        // Guardar título original
        if (!btn._originalTitle) btn._originalTitle = btn.title;
  
        // Añadir contador de paneles minimizados
        let badge = btn.querySelector(".minimized-badge");
        if (hasMinimized) {
          const count = minimizedByTabGroup[tab].length;
          if (!badge) {
            badge = document.createElement("span");
            badge.className = "minimized-badge";
            btn.appendChild(badge);
          }
          badge.textContent = count;
          btn.title = `${count} panel(es) minimizado(s) - Click para ver`;
        } else {
          if (badge) badge.remove();
          if (btn._originalTitle) btn.title = btn._originalTitle;
        }
      });
  
      // Crear/actualizar menú de paneles minimizados
      updateMinimizedPanelsMenu();
  
      document.body.classList.toggle("has-panel-dock", minimizedKeys.length > 0);
      return;
    }
    document.body.classList.remove("has-panel-dock");
  
    if (!mobileDockHost) return;
    mobileDockHost.innerHTML = "";
    mobileDockHost.hidden = minimizedKeys.length === 0;
    if (minimizedKeys.length === 0) return;
  
    minimizedKeys.forEach((key) => {
      const panelTitle = getWorkspacePanelTitle(key);
      const compactLabel = WORKSPACE_PANEL_SHORT[key] || key.slice(0, 3);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "sidebar-btn sidebar-btn-mini panel-restore-btn";
      btn.dataset.short = compactLabel;
      btn.dataset.panel = key;
      btn.innerHTML = `<span class="panel-restore-label">${compactLabel}</span>`;
      btn.title = `Restaurar ${panelTitle}`;
      btn.setAttribute("aria-label", `Restaurar panel ${panelTitle}`);
      btn.addEventListener("click", () => {
        if (state.panelMinimized.has(key)) {
          state.panelMinimized.delete(key);
          applyWorkspacePanelState();
          refreshWorkspacePanelControls();
          saveWorkspaceUiState();
        }
        const panel = getWorkspacePanelElement(key);
        panel?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
      mobileDockHost.appendChild(btn);
    });
  }

  window.refreshWorkspacePanelSidebarDock = refreshWorkspacePanelSidebarDock;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] refreshWorkspacePanelSidebarDock cargado');
})();
