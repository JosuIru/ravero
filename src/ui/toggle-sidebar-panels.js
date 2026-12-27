/**
 * AUTO-MIGRATED: toggleSidebarPanelsMenu (Fase 3)
 */
(function() {
  'use strict';

  function toggleSidebarPanelsMenu(btn, tab) {
    if (activeMenuBtn === btn && !sidebarPanelsMenu.hidden) {
      closeSidebarPanelsMenu();
      return;
    }
  
    // Obtener todos los paneles de este tab-group
    const panelsInGroup = state.panelOrder.filter((key) => {
      const panel = getWorkspacePanelElement(key);
      return panel && panel.dataset.tabGroup === tab;
    });
  
    if (panelsInGroup.length === 0) {
      closeSidebarPanelsMenu();
      return;
    }
  
    activeMenuBtn = btn;
    sidebarPanelsMenu.innerHTML = "";
  
    // Header con título del grupo
    const groupNames = { mixer: "Mixer", tracks: "Tracks", sound: "Sound Design", create: "Creación", control: "Control", visual: "Visual" };
    const header = document.createElement("div");
    header.className = "sidebar-menu-header";
    header.innerHTML = `<span>${groupNames[tab] || tab}</span>`;
  
    // Botones de acción rápida
    const actions = document.createElement("div");
    actions.className = "sidebar-menu-actions";
  
    const minimizedCount = panelsInGroup.filter((k) => state.panelMinimized.has(k)).length;
  
    if (minimizedCount > 0) {
      const restoreBtn = document.createElement("button");
      restoreBtn.className = "mini";
      restoreBtn.textContent = `↑ ${minimizedCount}`;
      restoreBtn.title = "Restaurar todos";
      restoreBtn.addEventListener("click", () => {
        panelsInGroup.forEach((key) => state.panelMinimized.delete(key));
        applyWorkspacePanelState();
        refreshWorkspacePanelControls();
        saveWorkspaceUiState();
        toggleSidebarPanelsMenu(btn, tab);
      });
      actions.appendChild(restoreBtn);
    }
  
    if (minimizedCount < panelsInGroup.length) {
      const minimizeBtn = document.createElement("button");
      minimizeBtn.className = "mini";
      minimizeBtn.textContent = `↓ ${panelsInGroup.length - minimizedCount}`;
      minimizeBtn.title = "Minimizar todos";
      minimizeBtn.addEventListener("click", () => {
        panelsInGroup.forEach((key) => state.panelMinimized.add(key));
        applyWorkspacePanelState();
        refreshWorkspacePanelControls();
        saveWorkspaceUiState();
        toggleSidebarPanelsMenu(btn, tab);
      });
      actions.appendChild(minimizeBtn);
    }
  
    header.appendChild(actions);
    sidebarPanelsMenu.appendChild(header);
  
    // Lista de paneles
    panelsInGroup.forEach((key) => {
      const panelTitle = getWorkspacePanelTitle(key);
      const isMinimized = state.panelMinimized.has(key);
      const item = document.createElement("button");
      item.className = `sidebar-panel-item ${isMinimized ? "minimized" : "visible"}`;
      item.innerHTML = `
        <span class="panel-status">${isMinimized ? "○" : "●"}</span>
        <span class="panel-name">${panelTitle}</span>
        <span class="panel-actions">
          <span class="action-toggle" title="${isMinimized ? "Restaurar" : "Minimizar"}">${isMinimized ? "↑" : "↓"}</span>
          <span class="action-goto" title="Ir al panel">→</span>
        </span>
      `;
  
      // Click en toggle (minimizar/restaurar)
      item.querySelector(".action-toggle").addEventListener("click", (e) => {
        e.stopPropagation();
        if (isMinimized) {
          state.panelMinimized.delete(key);
        } else {
          state.panelMinimized.add(key);
        }
        applyWorkspacePanelState();
        refreshWorkspacePanelControls();
        saveWorkspaceUiState();
        toggleSidebarPanelsMenu(btn, tab);
      });
  
      // Click en ir al panel
      item.querySelector(".action-goto").addEventListener("click", (e) => {
        e.stopPropagation();
        if (isMinimized) {
          state.panelMinimized.delete(key);
          applyWorkspacePanelState();
          refreshWorkspacePanelControls();
          saveWorkspaceUiState();
        }
        const panel = getWorkspacePanelElement(key);
        panel?.scrollIntoView({ behavior: "smooth", block: "start" });
        closeSidebarPanelsMenu();
      });
  
      // Click en el item completo = ir al panel
      item.addEventListener("click", () => {
        if (isMinimized) {
          state.panelMinimized.delete(key);
          applyWorkspacePanelState();
          refreshWorkspacePanelControls();
          saveWorkspaceUiState();
        }
        const panel = getWorkspacePanelElement(key);
        panel?.scrollIntoView({ behavior: "smooth", block: "start" });
        closeSidebarPanelsMenu();
      });
  
      sidebarPanelsMenu.appendChild(item);
    });
  
    // Posicionar menú junto al botón
    const rect = btn.getBoundingClientRect();
    const menuHeight = panelsInGroup.length * 36 + 50;
    let top = rect.top;
  
    // Ajustar si se sale de la pantalla
    if (top + menuHeight > window.innerHeight - 20) {
      top = Math.max(20, window.innerHeight - menuHeight - 20);
    }
  
    sidebarPanelsMenu.style.top = `${top}px`;
    sidebarPanelsMenu.style.left = `${rect.right + 8}px`;
    sidebarPanelsMenu.hidden = false;
  }

  // Cierra el menú de paneles del sidebar (lote 82, migrado del monolito). Comparte
  // con toggleSidebarPanelsMenu los lets globales sidebarPanelsMenu y activeMenuBtn
  // (declarados en app.js); la escritura cruzada de activeMenuBtn funciona por el
  // entorno léxico global compartido (ya en uso por toggle* en este mismo módulo).
  function closeSidebarPanelsMenu() {
    if (sidebarPanelsMenu) {
      sidebarPanelsMenu.hidden = true;
    }
    activeMenuBtn = null;
  }

  window.toggleSidebarPanelsMenu = toggleSidebarPanelsMenu;
  window.closeSidebarPanelsMenu = closeSidebarPanelsMenu;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] toggleSidebarPanelsMenu cargado');
})();
