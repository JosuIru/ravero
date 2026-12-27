/**
 * AUTO-MIGRATED: initWorkspacePanels (Fase 3)
 */
(function() {
  'use strict';

  function initWorkspacePanels() {
    const panels = Array.from(document.querySelectorAll(".workspace-panel[data-panel]"));
    panels.forEach((panel) => {
      if (panel.querySelector(".panel-toolbar")) return;
      const key = panel.dataset.panel;
      const toolbar = document.createElement("div");
      toolbar.className = "panel-toolbar";
      toolbar.innerHTML = `
        <span class="panel-title">${getWorkspacePanelTitle(key)}</span>
        <button class="panel-action" data-action="minimize" type="button" title="${tUi("panelMinimize")}">-</button>
        <button class="panel-action panel-action-docs" data-action="panel-docs" type="button" title="${tUi("panelDocs")}">?</button>
        <button class="panel-action" data-action="up" type="button" title="${tUi("panelMoveUp")}">↑</button>
        <button class="panel-action" data-action="down" type="button" title="${tUi("panelMoveDown")}">↓</button>
        <button class="panel-action" data-action="pin" type="button" title="${tUi("panelPinHint")}">P</button>
        <button class="panel-action" data-action="home" type="button" title="${tUi("panelHome")}">HM</button>
        <button class="panel-action panel-action-transport" data-action="panel-play" type="button" title="${tUi("panelPlay")}">▶</button>
        <button class="panel-action panel-action-transport" data-action="panel-pause" type="button" title="${tUi("panelPause")}">⏸</button>
        <button class="panel-action" data-action="panel-basic" type="button" title="${tUi("panelBasic")}">B</button>
        <button class="panel-action" data-action="fullscreen" type="button" title="${tUi("panelFullscreen")}">[ ]</button>
        <button class="panel-action" data-action="reset-size" type="button" title="${tUi("panelResetSize")}" aria-label="${tUi("panelResetSize")}">RS</button>
      `;
      panel.prepend(toolbar);
      // UN SOLO TÍTULO (auditoría de interfaz 12-15): los paneles que traen su propia cabecera salían con
      // el nombre dos veces, «GESTOR DE PISTAS» en la barra y «Gestor de Pistas» debajo, «MASTER FX» y
      // «Efectos Master». Manda la cabecera del panel (lleva icono y se traduce); la barra queda para mover.
      if (panel.querySelector(":scope > h2, :scope > header h2")) toolbar.classList.add("panel-toolbar-sin-titulo");
      if (!panel.querySelector(".panel-mobile-minimize")) {
        const mobileMinimize = document.createElement("button");
        mobileMinimize.type = "button";
        mobileMinimize.className = "panel-mobile-minimize";
        mobileMinimize.dataset.action = "minimize";
        mobileMinimize.title = tUi("panelMinimize");
        mobileMinimize.textContent = "-";
        panel.appendChild(mobileMinimize);
      }
    });
  
    document.querySelectorAll(".workspace-panel .panel-toolbar").forEach((toolbar) => {
      toolbar.addEventListener("mousedown", (event) => {
        const panel = toolbar.closest(".workspace-panel");
        startWorkspacePanelDrag(panel, event);
      });
  
      toolbar.addEventListener("click", (event) => {
        const btn = event.target.closest(".panel-action");
        if (!btn) return;
        const panel = btn.closest(".workspace-panel");
        const key = panel?.dataset.panel;
        if (!key) return;
        const action = btn.dataset.action;
        if (action === "up") moveWorkspacePanel(key, "up");
        if (action === "down") moveWorkspacePanel(key, "down");
        if (action === "pin") {
          if (event.altKey) cycleWorkspacePanelPin(key);
          else openWorkspacePanelInNewWindow(key);
        }
        if (action === "home") restoreWorkspacePanelInitialPosition(key);
        if (action === "panel-docs") openWorkspacePanelDoc(key);
        if (action === "panel-play") handleWorkspacePanelPlayPauseAction(key, "play");
        if (action === "panel-pause") handleWorkspacePanelPlayPauseAction(key, "pause");
        if (action === "panel-basic") toggleWorkspacePanelBasic(key);
        if (action === "minimize") toggleWorkspacePanelMinimize(key);
        if (action === "fullscreen") toggleWorkspacePanelFullscreen(key);
        if (action === "reset-size") {
          panel.style.height = "";
          delete state.panelHeights[key];
          saveWorkspaceUiState();
        }
        setWorkspaceFocusPanel(key);
      });
    });
  
    panels.forEach((panel) => {
      panel.addEventListener("mousedown", () => {
        const key = panel.dataset.panel;
        if (!key) return;
        setWorkspaceFocusPanel(key);
      });
    });
  
    panels.forEach((panel) => {
      const handle = panel.querySelector(".panel-mobile-minimize");
      if (!handle || handle.dataset.mobileHandlerAttached) return;
      handle.addEventListener("click", (event) => {
        event.stopPropagation();
        const key = panel.dataset.panel;
        if (!key) return;
        toggleWorkspacePanelMinimize(key);
      });
      handle.dataset.mobileHandlerAttached = "1";
    });
  
    if (typeof ResizeObserver !== "undefined") {
      // Desconectar observer anterior si existe
      if (panelResizeObserver) {
        panelResizeObserver.disconnect();
      }
      panelResizeObserver = new ResizeObserver((entries) => {
        let changed = false;
        entries.forEach((entry) => {
          const panel = entry.target;
          const key = panel.dataset.panel;
          if (!key || panel.classList.contains("panel-minimized")) return;
          const explicitHeight = Number.parseInt(panel.style.height || "0", 10);
          if (Number.isFinite(explicitHeight) && explicitHeight > 0) {
            if (state.panelHeights[key] !== explicitHeight) {
              state.panelHeights[key] = explicitHeight;
              changed = true;
            }
          }
        });
        if (!changed) return;
        if (workspacePanelStateSaveTimerId) TimerRegistry.clear(workspacePanelStateSaveTimerId);
        workspacePanelStateSaveTimerId = TimerRegistry.setTimeout(() => {
          workspacePanelStateSaveTimerId = null;
          saveWorkspaceUiState();
        }, 220, "workspace");
      });
      document.querySelectorAll(".workspace-panel[data-panel]").forEach((panel) => panelResizeObserver.observe(panel));
    }
  
    document.addEventListener("fullscreenchange", refreshWorkspacePanelControls);
    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      if (panelDocsOpenKey) {
        closeWorkspacePanelDoc();
        return;
      }
      const fallbackPanel = document.querySelector(".workspace-panel.panel-fullscreen-fallback");
      if (!fallbackPanel) return;
      clearWorkspacePanelFullscreenState(fallbackPanel);
      refreshWorkspacePanelControls();
      window.dispatchEvent(new Event("resize"));
    });
    if (!workspacePanelsResizeListenerBound) {
      window.addEventListener("resize", handleWorkspacePanelsResize);
      workspacePanelsResizeListenerBound = true;
    }
    applyWorkspacePanelState();
    refreshWorkspacePanelDetailClasses();
    refreshWorkspacePanelFocusClasses();
    refreshWorkspacePanelControls();
  }

  window.initWorkspacePanels = initWorkspacePanels;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] initWorkspacePanels cargado');
})();
