/**
 * ============================================================================
 * NAVIGATION SUBSYSTEM
 * Sistema de navegación Sidebar + Tabs
 * ============================================================================
 *
 * Exporta:
 * - SidebarNavigation
 * - WorkspaceManager
 * - initSidebarNavigation
 */

(function() {
  'use strict';

// ============================================================================
// === SISTEMA DE NAVEGACIÓN SIDEBAR + TABS ===
// ============================================================================

const SidebarNavigation = {
  currentTab: "mix",
  tabGroups: {
    mix: ["tracks", "master", "arrangement"],
    produce: ["pianoroll", "autodj", "harmony", "markov", "sonify", "guide", "aichat"],
    design: ["instrument", "theremin", "sawblade", "freeverb", "metering", "multiband", "recording", "loops", "smartinst", "drummerai", "amp", "pedalboard"],
    perform: ["visualizer", "midi", "automation", "livecontrol", "aiagent", "export", "promidi"]
  },

  init() {
    this.attachSidebarEvents();
    this.attachCollapseEvents();
    this.applyTab(this.currentTab);
    this.convertPanelsToCollapsible();
  },

  attachSidebarEvents() {
    // MIGRADO A src/ui/navigation-controls.js
    // Los listeners de sidebar-btn[data-tab] ahora son manejados por NavigationControls
  },

  attachCollapseEvents() {
    // MIGRADO A src/ui/navigation-controls.js
    // El listener de sidebarCollapseBtn ahora es manejado por NavigationControls

    // Restaurar estado (solo escritorio)
    if (window.innerWidth > 900 && localStorage.getItem("sidebarCollapsed") === "1") {
      getCachedSelector(".app")?.classList.add("sidebar-collapsed");
    }
    updateSidebarCollapseUi();
  },

  setActiveTab(tab) {
    this.currentTab = tab;

    // Actualizar botones del sidebar (visual y accesibilidad)
    document.querySelectorAll(".sidebar-btn[data-tab]").forEach(btn => {
      const isActive = btn.dataset.tab === tab;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-selected", String(isActive));
    });

    // Mostrar/ocultar paneles
    this.applyTab(tab);
    if (window.innerWidth <= 900) setMobileSidebarOpen(false);

    // Renderizar contenido específico del tab
    if (tab === "mix" && typeof renderTrackManager === "function") {
      renderTrackManager();
    }

    // Guardar preferencia
    localStorage.setItem("activeTab", tab);
  },

  applyTab(tab) {
    const panels = document.querySelectorAll("[data-tab-group]");
    const activePanels = this.tabGroups[tab] || [];

    panels.forEach(panel => {
      const panelName = panel.dataset.panel;
      const panelGroup = panel.dataset.tabGroup;

      // Paneles base siempre visibles (MIXER DESHABILITADO)
      if (panelName === "mixer") {
        panel.style.display = "none";
        panel.classList.add("tab-hidden");
        return;
      }
      if (panelGroup === "mix" || panelName === "arrangement") {
        panel.style.display = "";
        panel.classList.remove("tab-hidden");
        return;
      }

      // Tab "all" muestra todos los paneles
      if (tab === "all") {
        panel.style.display = "";
        panel.classList.remove("tab-hidden");
        return;
      }

      // Mostrar si pertenece al tab activo
      if (panelGroup === tab) {
        panel.style.display = "";
        panel.classList.remove("tab-hidden");
      } else {
        panel.style.display = "none";
        panel.classList.add("tab-hidden");
      }
    });

    // Scroll al inicio del contenedor
    const mainContent = getCachedSelector(".app-main-content");
    if (mainContent) {
      mainContent.scrollTop = 0;
    }
  },

  convertPanelsToCollapsible() {
    const panels = document.querySelectorAll(".workspace-panel:not(.mixer)");

    panels.forEach(panel => {
      const panelToolbar = panel.querySelector(".panel-toolbar");
      if (!panelToolbar) return;
      // Sistema legacy de colapsado desactivado: limpiar restos previos.
      panel.classList.remove("panel-collapsible", "collapsed");
      panel.querySelectorAll(".panel-collapsible-toggle").forEach((btn) => btn.remove());

      const bodyContent = panel.querySelector(":scope > .panel-collapsible-body");
      if (bodyContent) {
        const children = Array.from(bodyContent.children);
        children.forEach((child) => panel.insertBefore(child, bodyContent));
        bodyContent.remove();
      }
    });

    // Limpiar persistencia antigua de paneles colapsados.
    try {
      localStorage.removeItem("collapsedPanels");
    } catch {
      // ignore
    }
  },

  // Expandir todos los paneles de un tab
  expandAllInTab(tab) {
    // Colapsado de paneles desactivado.
  },

  // Colapsar todos los paneles de un tab
  collapseAllInTab(tab) {
    // Colapsado de paneles desactivado.
  }
};

// Bootstrap unificado de inicialización al cargar DOM.
function initFileProtocolNotice() {
  if (!IS_FILE_PROTOCOL || document.getElementById("fileProtocolNotice")) return;
  const notice = document.createElement("aside");
  notice.id = "fileProtocolNotice";
  notice.className = "file-protocol-notice";
  notice.setAttribute("role", "status");
  notice.setAttribute("aria-live", "polite");
  notice.innerHTML = `
    <p class="file-protocol-notice-title">Modo local detectado (file://)</p>
    <p class="file-protocol-notice-text">Worklet y bancos reales están limitados por CORS. Usa servidor local para audio completo.</p>
    <code class="file-protocol-notice-code">python3 -m http.server 8080</code>
    <div class="file-protocol-notice-actions">
      <button type="button" class="btn btn-small" id="fileProtocolOpenLocalhostBtn">Abrir localhost</button>
      <button type="button" class="btn btn-small" id="fileProtocolCopyCmdBtn">Copiar comando</button>
      <button type="button" class="btn btn-small" id="fileProtocolCloseBtn">Ocultar</button>
    </div>
  `;
  document.body.appendChild(notice);
  const style = document.createElement("style");
  style.textContent = `
    .file-protocol-notice {
      position: fixed;
      right: 0.8rem;
      bottom: 0.8rem;
      z-index: 180;
      max-width: min(30rem, calc(100vw - 1.6rem));
      padding: 0.75rem 0.85rem;
      border-radius: 0.65rem;
      border: 1px solid rgba(255, 180, 80, 0.5);
      background: rgba(16, 16, 18, 0.9);
      backdrop-filter: blur(8px);
      box-shadow: 0 0.8rem 2rem rgba(0, 0, 0, 0.35);
    }
    .file-protocol-notice-title {
      margin: 0;
      font-weight: 700;
      color: #ffd18a;
      font-size: 0.88rem;
    }
    .file-protocol-notice-text {
      margin: 0.4rem 0 0.5rem;
      color: #dfe3ef;
      font-size: 0.78rem;
      line-height: 1.25;
    }
    .file-protocol-notice-code {
      display: block;
      margin: 0 0 0.55rem;
      padding: 0.38rem 0.45rem;
      border-radius: 0.45rem;
      background: rgba(255, 255, 255, 0.08);
      color: #f4f6ff;
      font-size: 0.72rem;
      user-select: all;
    }
    .file-protocol-notice-actions {
      display: flex;
      gap: 0.35rem;
      flex-wrap: wrap;
    }
  `;
  document.head.appendChild(style);
  document.getElementById("fileProtocolOpenLocalhostBtn")?.addEventListener("click", () => {
    window.open("http://localhost:8080", "_blank", "noopener");
  });
  document.getElementById("fileProtocolCopyCmdBtn")?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText("python3 -m http.server 8080");
      showToast("Comando copiado: python3 -m http.server 8080", { severity: "ok", key: "file-protocol-copy-cmd" });
    } catch {
      showToast("No se pudo copiar el comando.", { severity: "warn", key: "file-protocol-copy-cmd-fail" });
    }
  });
  document.getElementById("fileProtocolCloseBtn")?.addEventListener("click", () => {
    notice.remove();
  });
}

// ============================================================================
// PANEL DOCK - Sistema de acceso rápido a paneles
// ============================================================================

const PanelDock = {
  drawer: null,
  drawerContent: null,
  drawerTitle: null,
  drawerOverlay: null,
  pinBtn: null,
  popoutBtn: null,
  closeBtn: null,
  activePanel: null,
  isPinned: false,
  floatingPanels: new Map(),
  movedPanelState: null,
  controlBridgeMaps: new Map(),
  controlBridgeSeq: 0,

  applyDrawerModeClass(panelId = null) {
    if (!this.drawer) return;
    this.drawer.classList.remove("drawer-mode-pianoroll");
    if (panelId === "pianoroll") {
      this.drawer.classList.add("drawer-mode-pianoroll");
    }
  },

  ensureDrawerRefs() {
    const liveDrawer = document.getElementById("panelDrawer");
    const liveDrawerContent = document.getElementById("panelDrawerContent");
    const liveDrawerTitle = document.getElementById("panelDrawerTitle");
    const liveOverlay = document.getElementById("panelDrawerOverlay");

    if (liveDrawer) this.drawer = liveDrawer;
    if (liveDrawerContent) this.drawerContent = liveDrawerContent;
    if (liveDrawerTitle) this.drawerTitle = liveDrawerTitle;
    if (liveOverlay) this.drawerOverlay = liveOverlay;
  },

  init() {
    this.drawer = document.getElementById("panelDrawer");
    this.drawerContent = document.getElementById("panelDrawerContent");
    this.drawerTitle = document.getElementById("panelDrawerTitle");
    this.drawerOverlay = document.getElementById("panelDrawerOverlay");
    this.pinBtn = document.getElementById("panelDrawerPin");
    this.popoutBtn = document.getElementById("panelDrawerPopout");
    this.closeBtn = document.getElementById("panelDrawerClose");
    if (this.drawer) {
      this.drawer.inert = this.drawer.getAttribute("aria-hidden") === "true";
    }

    const unavailablePanels = new Set(
      Array.from(document.querySelectorAll(".workspace-panel.panel-placeholder[data-panel]"))
        .map((el) => String(el.dataset.panel || "").trim())
        .filter(Boolean)
    );

    // UX-1: no mostrar accesos a paneles placeholder.
    document.querySelectorAll(".panel-dock-btn[data-panel]").forEach((btn) => {
      const panelId = String(btn.dataset.panel || "").trim();
      if (!panelId || !unavailablePanels.has(panelId)) return;
      btn.hidden = true;
      btn.setAttribute("aria-hidden", "true");
      btn.setAttribute("disabled", "disabled");
    });

    if (!this.drawer) {
      console.warn("[PanelDock] Drawer no encontrado, usando fallback para botones de paneles");
      // Fallback: abrir paneles directamente sin drawer
      document.querySelectorAll(".hub-panel-btn, .welcome-action-card, [data-open-panel]").forEach(btn => {
        btn.addEventListener("click", () => {
          const panelId = btn.dataset.openPanel || btn.dataset.panel;
          if (panelId) {
            // MIXER DESHABILITADO
            if (panelId === "mixer") return;
            if (unavailablePanels.has(panelId)) {
              showToast("Panel en desarrollo (próximamente).", { severity: "info" });
              return;
            }
            const panel = document.querySelector(`.workspace-panel[data-panel="${panelId}"]`);
            if (panel) {
              panel.style.display = "";
              panel.classList.remove("collapsed", "tab-hidden");
              panel.scrollIntoView({ behavior: "smooth", block: "start" });
            }
          }
        });
      });
      return;
    }

    // Event listeners para botones del dock
    document.querySelectorAll(".panel-dock-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const panelId = btn.dataset.panel;
        if (unavailablePanels.has(panelId)) {
          showToast("Panel en desarrollo (próximamente).", { severity: "info" });
          return;
        }
        this.togglePanel(panelId, btn);
      });
    });

    // Cerrar drawer
    this.closeBtn?.addEventListener("click", () => this.closeDrawer());
    this.drawerOverlay?.addEventListener("click", () => {
      if (!this.isPinned) this.closeDrawer();
    });

    // Pin drawer
    this.pinBtn?.addEventListener("click", () => this.togglePin());

    // Popout como ventana flotante
    this.popoutBtn?.addEventListener("click", () => this.popoutPanel());

    // Tecla Escape cierra drawer
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && this.drawer.classList.contains("open") && !this.isPinned) {
        this.closeDrawer();
      }
    });

    // Eventos de botones del hub toolbar
    document.querySelectorAll(".hub-panel-btn, .welcome-action-card").forEach(btn => {
      btn.addEventListener("click", () => {
        const panelId = btn.dataset.openPanel;
        if (panelId) {
          if (unavailablePanels.has(panelId)) {
            showToast("Panel en desarrollo (próximamente).", { severity: "info" });
            return;
          }
          const dockBtn = document.querySelector(`.panel-dock-btn[data-panel="${panelId}"]`);
          this.togglePanel(panelId, dockBtn);
        }
      });
    });

    // Inicializar hub toolbar transport
    this.initHubToolbar();

    // Inicializar collapse de arrangement
    this.initArrangementCollapse();

    console.log("PanelDock initialized");
  },

  initHubToolbar() {
    // ============================================
    // MIGRADO A src/ui/arrangement-controls.js
    // ============================================
    // Los siguientes controles ahora son manejados por ArrangementControls:
    // - hubPlayBtn, hubStopBtn, hubRecordBtn
    // - hubBpmInput, hubAutoDjToggle
    // ArrangementControls.init() se llama desde connectUIToHub() en app.js
  },

  initArrangementCollapse() {
    // Delegado a initArrangementDock en src/subsystems/arrangement/init.js
    // Esta función se mantiene por compatibilidad pero ya no duplica la lógica
    if (typeof window.initArrangementDock === "function") {
      window.initArrangementDock();
    }
  },

  resolvePanelElement(panelId) {
    if (!panelId) return null;
    if (panelId === "pianoroll") {
      return document.getElementById("pianoRollPanel")
        || document.querySelector(`section.workspace-panel[data-panel="${panelId}"]`)
        || document.querySelector(`div.workspace-panel[data-panel="${panelId}"]`);
    }
    return document.querySelector(`section.workspace-panel[data-panel="${panelId}"]`)
      || document.querySelector(`div.workspace-panel[data-panel="${panelId}"]`);
  },

  resolveOriginalControl(panelId, target) {
    const bridgeKey = String(target?.dataset?.panelBridgeKey || "");
    if (bridgeKey) {
      const mapped = this.controlBridgeMaps.get(panelId)?.get(bridgeKey) || null;
      if (mapped) return mapped;
    }

    const panelRoot = this.resolvePanelElement(panelId);
    if (!panelRoot || !target) return null;

    const escapeAttr = (value) => String(value).replace(/\\/g, "\\\\").replace(/"/g, '\\"');

    if (target.id) {
      const safeId = window.CSS?.escape ? CSS.escape(target.id) : escapeAttr(target.id);
      const byId = panelRoot.querySelector(`#${safeId}`);
      if (byId) return byId;
    }

    if (target.name) {
      const byName = panelRoot.querySelector(`[name="${escapeAttr(target.name)}"]`);
      if (byName) return byName;
    }

    if (target.dataset?.action) {
      const actionMatches = panelRoot.querySelectorAll(`[data-action="${escapeAttr(target.dataset.action)}"]`);
      if (actionMatches.length === 1) return actionMatches[0];
    }

    if (target.classList?.length) {
      const selector = Array.from(target.classList)
        .filter(Boolean)
        .map((cls) => `.${cls}`)
        .join("");
      if (selector) {
        const tag = target.tagName ? target.tagName.toLowerCase() : "";
        const classMatches = panelRoot.querySelectorAll(`${tag}${selector}`);
        if (classMatches.length === 1) return classMatches[0];
      }
    }

    return null;
  },

  indexPanelControls(panelId, originalPanel, clonedPanel) {
    if (!panelId || !originalPanel || !clonedPanel) return;
    const selector = "input, select, textarea, button, [data-action]";
    const originalControls = Array.from(originalPanel.querySelectorAll(selector))
      .filter((el) => !el.closest(".panel-toolbar, .panel-action"));
    const clonedControls = Array.from(clonedPanel.querySelectorAll(selector))
      .filter((el) => !el.closest(".panel-toolbar, .panel-action"));

    if (!originalControls.length || !clonedControls.length) {
      this.controlBridgeMaps.delete(panelId);
      return;
    }

    const map = new Map();
    const count = Math.min(originalControls.length, clonedControls.length);
    for (let i = 0; i < count; i += 1) {
      const original = originalControls[i];
      const clone = clonedControls[i];
      if (!original || !clone) continue;
      const bridgeKey = `pb-${panelId}-${++this.controlBridgeSeq}`;
      clone.dataset.panelBridgeKey = bridgeKey;
      map.set(bridgeKey, original);
    }
    this.controlBridgeMaps.set(panelId, map);
  },

  togglePanel(panelId, btn) {
    // MIXER DESHABILITADO - bloquear cualquier intento de abrirlo
    if (panelId === "mixer") {
      devLog("PanelDock"," Mixer panel deshabilitado");
      return;
    }
    this.ensureDrawerRefs();
    this.lastTriggerBtn = btn || this.lastTriggerBtn || document.activeElement;
    // Si ya está abierto este panel, cerrar
    if (this.activePanel === panelId && this.drawer.classList.contains("open")) {
      this.closeDrawer();
      return;
    }

    // Cargar contenido del panel
    this.loadPanelContent(panelId);
    if (!this.drawerContent?.firstElementChild && panelId === "pianoroll") {
      const panel = document.getElementById("pianoRollPanel");
      if (panel) {
        panel.style.display = "flex";
        this.drawerContent.appendChild(panel);
      } else {
        this.drawerContent.innerHTML = `
          <div class="panel-empty-state">
            <p>Piano Roll no disponible.</p>
          </div>
        `;
      }
    }

    // Actualizar botón activo
    document.querySelectorAll(".panel-dock-btn").forEach(b => b.classList.remove("active"));
    btn?.classList.add("active");

    // Abrir drawer
    this.drawer.classList.add("open");
    this.drawerOverlay.classList.add("visible");
    this.drawer.inert = false;
    this.drawer.setAttribute("aria-hidden", "false");
    this.drawer.setAttribute("aria-modal", "true");
    this.drawerOverlay.setAttribute("aria-hidden", "false");
    this.activePanel = panelId;
    document.body.classList.add("panel-open");
    this.applyDrawerModeClass(panelId);

    // Ocultar welcome
    const welcome = document.getElementById("workspaceWelcome");
    if (welcome) welcome.style.display = "none";

    // Recuperación defensiva: si el drawer quedó vacío, reintentar montar panel.
    this.ensurePanelContent(panelId);
  },

  ensurePanelContent(panelId) {
    this.ensureDrawerRefs();
    if (!this.drawerContent) return;
    if (this.drawerContent.firstElementChild) return;

    if (panelId === "pianoroll") {
      let panel = document.getElementById("pianoRollPanel");
      if (!panel) {
        panel = document.createElement("section");
        panel.id = "pianoRollPanel";
        panel.className = "workspace-panel piano-roll-panel";
        panel.dataset.panel = "pianoroll";
      }

      try {
        if (typeof renderPianoRollPanel === "function") {
          renderPianoRollPanel();
        }
        if (typeof schedulePianoRollUiUpdate === "function") {
          schedulePianoRollUiUpdate();
        } else if (typeof updatePianoRollUI === "function") {
          updatePianoRollUI();
        }
      } catch (error) {
        console.warn("[PanelDock] ensurePanelContent(pianoroll) fallo al renderizar:", error);
      }

      panel.style.display = "flex";
      panel.classList.remove("collapsed", "tab-hidden", "panel-out-of-view");
      panel.style.margin = "0";
      panel.style.padding = "0";
      panel.style.border = "none";
      panel.style.background = "transparent";

      this.drawerContent.innerHTML = "";
      this.drawerContent.appendChild(panel);
      return;
    }

    // Otros paneles: reintento estándar.
    this.loadPanelContent(panelId);
  },

  loadPanelContent(panelId) {
    this.ensureDrawerRefs();
    this.restoreMovedPanel();
    this.controlBridgeMaps.delete(panelId);

    // Buscar el panel original en el DOM
    let originalPanel = this.resolvePanelElement(panelId);

    // Fallback robusto para Piano Roll si el panel no existe aún en el DOM.
    if (!originalPanel && panelId === "pianoroll") {
      const fallbackPanel = document.createElement("section");
      fallbackPanel.id = "pianoRollPanel";
      fallbackPanel.className = "workspace-panel piano-roll-panel";
      fallbackPanel.dataset.panel = "pianoroll";
      fallbackPanel.style.display = "none";
      const host = document.querySelector(".panels-area") || document.body;
      host.appendChild(fallbackPanel);
      originalPanel = fallbackPanel;
    }

    if (!originalPanel) {
      this.drawerContent.innerHTML = `
        <div class="panel-empty-state">
          <p>Panel "${panelId}" no encontrado.</p>
        </div>
      `;
      this.drawerTitle.textContent = panelId;
      return;
    }

    // Obtener título del panel
    const title = originalPanel.querySelector("h2, .panel-title")?.textContent || panelId;
    this.drawerTitle.textContent = title;

    // Piano Roll / AI Chat / Auto DJ + PANELES CON CANVAS: mover panel real para evitar
    // IDs duplicados en drawer. El clon rompe TODO panel cuyo JS use getElementById para
    // dibujar/actualizar: el ID duplicado hace que getElementById devuelva el ORIGINAL
    // oculto, no el clon visible (07-20: theremin/sawblade/visualizer no respondían — su
    // canvas y sus listeners viven en el elemento real; el bridge solo reenvía
    // input/change/click, no punteros sobre canvas ni renders por getElementById).
    // metering añadido (07-20): sus readouts se actualizan por referencia CACHEADA
    // (ensure-meter-display-cache / update-master-meter-ui capturan el elemento UNA vez)
    // → en el clon los medidores quedaban CONGELADOS apuntando al original oculto. Mover
    // usa el elemento real (el lazo de RAF lo sigue actualizando, ahora visible).
    const PANELES_MOVIDOS = new Set(["pianoroll", "aichat", "autodj",
      "theremin", "sawblade", "visualizer", "automation", "freeverb", "metering"]);
    if (PANELES_MOVIDOS.has(panelId)) {
      const parent = originalPanel.parentElement;
      const nextSibling = originalPanel.nextElementSibling;
      const originalMinTier = originalPanel.getAttribute("data-min-tier");
      // Evitar que UI tier oculte el panel dentro del drawer.
      if (originalMinTier) originalPanel.removeAttribute("data-min-tier");
      this.movedPanelState = { panel: originalPanel, parent, nextSibling, originalMinTier };

      if (panelId === "pianoroll") {
        // Garantizar que Piano Roll tenga contenido funcional al abrir en drawer.
        if (typeof pianoRollState !== "undefined") {
          pianoRollState.visible = true;
          const initialClipId = resolveBestPianoRollClipId(pianoRollState.currentClipId);
          if (initialClipId) pianoRollState.currentClipId = initialClipId;
        }
        try {
          if (typeof renderPianoRollPanel === "function") {
            renderPianoRollPanel();
          }
          if (typeof schedulePianoRollUiUpdate === "function") {
            schedulePianoRollUiUpdate();
          } else if (typeof updatePianoRollUI === "function") {
            updatePianoRollUI();
          }
        } catch (error) {
          console.warn("[PanelDock] Error renderizando Piano Roll en drawer:", error);
        }
      }

      if (panelId === "autodj") {
        originalPanel.style.display = "block";
        originalPanel.style.flexDirection = "column";
      } else {
        originalPanel.style.display = "flex";
      }
      originalPanel.style.visibility = "visible";
      originalPanel.style.opacity = "1";
      originalPanel.style.margin = "0";
      originalPanel.style.padding = "0";
      originalPanel.style.border = "none";
      originalPanel.style.background = "transparent";
      originalPanel.classList.remove("collapsed", "tab-hidden", "panel-out-of-view");

      if (panelId === "pianoroll") {
        const hasPianoRollUi = originalPanel.querySelector(".piano-roll-header")
          && originalPanel.querySelector("#pianoRollGrid");
        if (!hasPianoRollUi && typeof renderPianoRollPanel === "function") {
          try {
            renderPianoRollPanel();
          } catch (error) {
            console.warn("[PanelDock] Reintento de render Piano Roll fallido:", error);
          }
        }
        const stillMissingUi = !originalPanel.querySelector(".piano-roll-header")
          || !originalPanel.querySelector("#pianoRollGrid");
        if (stillMissingUi) {
          originalPanel.innerHTML = `
            <div class="panel-empty-state">
              <p>No se pudo inicializar el Piano Roll.</p>
              <button id="pianoRollRetryInitBtn" class="btn btn-small" type="button">Reintentar</button>
            </div>
          `;
          const retryBtn = originalPanel.querySelector("#pianoRollRetryInitBtn");
          retryBtn?.addEventListener("click", () => {
            if (typeof renderPianoRollPanel === "function") {
              renderPianoRollPanel();
            }
            if (typeof schedulePianoRollUiUpdate === "function") {
              schedulePianoRollUiUpdate();
            } else if (typeof updatePianoRollUI === "function") {
              updatePianoRollUI();
            }
          });
        }
      } else if (panelId === "aichat") {
        // Refrescar UI del chat IA al abrir en drawer (provider/model/key visibilidad).
        try {
          if (typeof AIMusicCreator !== "undefined" && AIMusicCreator?.updateProviderUI) {
            AIMusicCreator.updateProviderUI();
          }
        } catch (error) {
          console.warn("[PanelDock] Error refrescando AI Chat en drawer:", error);
        }
      } else if (panelId === "autodj") {
        // Refrescar UI del Auto DJ al abrir en drawer (modo simple/pro, toggles, etc).
        try {
          if (typeof refreshAutoComposerControls === "function") {
            refreshAutoComposerControls();
          }
          if (typeof refreshAutoComposerStatus === "function") {
            refreshAutoComposerStatus();
          }
        } catch (error) {
          console.warn("[PanelDock] Error refrescando Auto DJ en drawer:", error);
        }
      }

      this.drawerContent.innerHTML = "";
      this.drawerContent.appendChild(originalPanel);
      // REDIBUJAR canvas al montar (07-20): el panel venía en display:none → el canvas
      // pudo quedar con dimensiones 0/obsoletas. Redibujar tras el layout para que se vea.
      const REDIBUJAR_CANVAS = {
        theremin: () => window.drawThereminCanvas && window.drawThereminCanvas(-100, -100),
        sawblade: () => window.drawSawBladeCanvas && window.drawSawBladeCanvas(-100, -100),
        visualizer: () => window.initVisualizer && window.initVisualizer(),
        automation: () => window.refreshAutomationLaneGrid && window.refreshAutomationLaneGrid(),
      };
      const redibujar = REDIBUJAR_CANVAS[panelId];
      if (redibujar) {
        try { requestAnimationFrame(() => { try { redibujar(); } catch (_e) { window.RedDeFallos?.anotar(_e, 'navigation-subsystem.js · loadPanelContent'); /* tolerar */ } }); } catch (_e) { window.RedDeFallos?.anotar(_e, 'navigation-subsystem.js · loadPanelContent'); /* tolerar */ }
      }
      // No usar bridge de clonación en paneles movidos (se usa panel real).
      return;
    }

    // Clonar el contenido (excluyendo la toolbar del panel si existe)
    const content = originalPanel.cloneNode(true);

    // Remover elementos de toolbar que no necesitamos en el drawer
    content.querySelectorAll(".panel-toolbar, .panel-action").forEach(el => el.remove());

    // Ajustar estilos para el drawer
    content.style.cssText = "display: block !important; margin: 0; padding: 0; border: none; background: transparent;";
    content.classList.remove("workspace-panel", "glass", "collapsed");

    this.drawerContent.innerHTML = "";
    this.drawerContent.appendChild(content);
    this.indexPanelControls(panelId, originalPanel, content);

    // Reinicializar controles interactivos si es necesario
    this.reinitializeControls(panelId, this.drawerContent);
  },

  reinitializeControls(panelId, container) {
    // Reinicializar sliders, botones, etc. según el panel
    // Esto es necesario porque clonamos el DOM y los event listeners no se copian

    // Limpiar listeners previos para evitar acumulación al reabrir paneles.
    if (typeof container._panelBridgeCleanup === "function") {
      container._panelBridgeCleanup();
    }

    const handleInput = (e) => {
      const original = this.resolveOriginalControl(panelId, e.target);
      if (original && original !== e.target && "value" in original) {
        original.value = e.target.value;
        original.dispatchEvent(new Event("input", { bubbles: true }));
      }
    };

    const handleChange = (e) => {
      const original = this.resolveOriginalControl(panelId, e.target);
      if (original && original !== e.target && "value" in original) {
        original.value = e.target.value;
        original.dispatchEvent(new Event("change", { bubbles: true }));
      }
    };

    const handleClick = (e) => {
      const btn = e.target.closest("button");
      if (!btn) return;
      const original = this.resolveOriginalControl(panelId, btn);
      if (original && original !== btn) {
        original.click();
      }
    };

    container.addEventListener("input", handleInput);
    container.addEventListener("change", handleChange);
    container.addEventListener("click", handleClick);

    container._panelBridgeCleanup = () => {
      container.removeEventListener("input", handleInput);
      container.removeEventListener("change", handleChange);
      container.removeEventListener("click", handleClick);
      container._panelBridgeCleanup = null;
    };
  },

  closeDrawer() {
    this.ensureDrawerRefs();
    const focusTarget = this.lastTriggerBtn && typeof this.lastTriggerBtn.focus === "function"
      ? this.lastTriggerBtn
      : null;
    const activeElement = document.activeElement;
    if (activeElement && this.drawer?.contains(activeElement) && typeof activeElement.blur === "function") {
      activeElement.blur();
    }
    const closingPanel = this.activePanel;
    this.drawer.classList.remove("open");
    this.drawerOverlay.classList.remove("visible");
    this.drawer.inert = true;
    this.drawer.setAttribute("aria-hidden", "true");
    this.drawer.setAttribute("aria-modal", "false");
    this.drawerOverlay.setAttribute("aria-hidden", "true");
    document.querySelectorAll(".panel-dock-btn").forEach(b => b.classList.remove("active"));
    this.activePanel = null;
    this.applyDrawerModeClass(null);
    this.isPinned = false;
    this.drawer.classList.remove("pinned");
    this.pinBtn?.classList.remove("active");
    document.body.classList.remove("panel-open");
    this.restoreMovedPanel();
    if (closingPanel) this.controlBridgeMaps.delete(closingPanel);
    if (focusTarget) {
      requestAnimationFrame(() => {
        try {
          focusTarget.focus({ preventScroll: true });
        } catch (_) { window.RedDeFallos?.anotar(_, 'navigation-subsystem.js · closeDrawer'); }
      });
    }

    if (closingPanel === "pianoroll" && typeof pianoRollState !== "undefined") {
      pianoRollState.visible = false;
      savePianoRollToStorage();
    }

    // Mostrar welcome si no hay paneles flotantes
    if (this.floatingPanels.size === 0) {
      const welcome = document.getElementById("workspaceWelcome");
      if (welcome) welcome.style.display = "";
    }
  },

  restoreMovedPanel() {
    if (!this.movedPanelState?.panel) return;
    const { panel, parent, nextSibling, originalMinTier } = this.movedPanelState;
    if (parent) {
      if (nextSibling && nextSibling.parentElement === parent) {
        parent.insertBefore(panel, nextSibling);
      } else {
        parent.appendChild(panel);
      }
    }
    if (originalMinTier) panel.setAttribute("data-min-tier", originalMinTier);
    // Mantener el panel original oculto en workspace legacy.
    panel.style.display = "none";
    panel.classList.remove("panel-out-of-view");
    this.movedPanelState = null;
  },

  togglePin() {
    this.isPinned = !this.isPinned;
    this.drawer.classList.toggle("pinned", this.isPinned);
    this.pinBtn?.classList.toggle("active", this.isPinned);

    if (this.isPinned) {
      this.drawerOverlay.classList.remove("visible");
      this.drawer.setAttribute("aria-modal", "false");
      this.drawerOverlay.setAttribute("aria-hidden", "true");
    } else {
      this.drawerOverlay.classList.add("visible");
      this.drawer.setAttribute("aria-modal", "true");
      this.drawerOverlay.setAttribute("aria-hidden", "false");
    }
  },

  popoutPanel() {
    if (!this.activePanel) return;

    const panelId = this.activePanel;
    const title = this.drawerTitle.textContent;

    // Cerrar drawer
    this.closeDrawer();

    // Crear ventana flotante
    this.createFloatingPanel(panelId, title);
  },

  createFloatingPanel(panelId, title) {
    // Si ya existe, traer al frente
    if (this.floatingPanels.has(panelId)) {
      const existing = this.floatingPanels.get(panelId);
      existing.style.zIndex = this.getTopZIndex() + 1;
      return;
    }

    const floating = document.createElement("div");
    floating.className = "panel-floating";
    floating.dataset.panel = panelId;
    floating.style.left = `${100 + this.floatingPanels.size * 30}px`;
    floating.style.top = `${100 + this.floatingPanels.size * 30}px`;
    floating.style.width = "450px";
    floating.style.height = "400px";
    floating.style.zIndex = this.getTopZIndex() + 1;

    floating.innerHTML = `
      <header class="panel-floating-header">
        <h3>${title}</h3>
        <div class="panel-floating-actions">
          <button class="floating-minimize" title="Minimizar">─</button>
          <button class="floating-close" title="Cerrar">✕</button>
        </div>
      </header>
      <div class="panel-floating-content"></div>
    `;

    document.body.appendChild(floating);
    this.floatingPanels.set(panelId, floating);

    // Cargar contenido
    const content = floating.querySelector(".panel-floating-content");
    const originalPanel = document.querySelector(`.workspace-panel[data-panel="${panelId}"]`);

    if (originalPanel) {
      const clone = originalPanel.cloneNode(true);
      clone.querySelectorAll(".panel-toolbar, .panel-action").forEach(el => el.remove());
      clone.style.cssText = "display: block !important; margin: 0; padding: 0; border: none; background: transparent;";
      clone.classList.remove("workspace-panel", "glass", "collapsed");
      content.appendChild(clone);
      this.indexPanelControls(panelId, originalPanel, clone);
      this.reinitializeControls(panelId, content);
    }

    // Drag para mover
    this.makeDraggable(floating);

    // Eventos de botones
    floating.querySelector(".floating-close")?.addEventListener("click", () => {
      this.controlBridgeMaps.delete(panelId);
      floating.remove();
      this.floatingPanels.delete(panelId);
    });

    floating.querySelector(".floating-minimize")?.addEventListener("click", () => {
      const content = floating.querySelector(".panel-floating-content");
      content.style.display = content.style.display === "none" ? "block" : "none";
      floating.style.height = content.style.display === "none" ? "auto" : "400px";
    });

    // Click para traer al frente
    floating.addEventListener("mousedown", () => {
      floating.style.zIndex = this.getTopZIndex() + 1;
    });
  },

  makeDraggable(element) {
    const header = element.querySelector(".panel-floating-header");
    let isDragging = false;
    let offsetX, offsetY;

    // Los listeners globales se registran solo durante el drag y se quitan al
    // soltar. Antes se añadían mousemove/mouseup permanentes a document por cada
    // panel flotante creado, acumulándose al cerrar/reabrir paneles.
    const onMouseMove = (e) => {
      if (!isDragging) return;
      element.style.left = `${e.clientX - offsetX}px`;
      element.style.top = `${e.clientY - offsetY}px`;
    };

    const onMouseUp = () => {
      isDragging = false;
      element.style.cursor = "";
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup", onMouseUp);
    };

    header.addEventListener("mousedown", (e) => {
      if (e.target.closest("button")) return;
      isDragging = true;
      offsetX = e.clientX - element.offsetLeft;
      offsetY = e.clientY - element.offsetTop;
      element.style.cursor = "grabbing";
      document.addEventListener("mousemove", onMouseMove);
      document.addEventListener("mouseup", onMouseUp);
    });
  },

  getTopZIndex() {
    let maxZ = 600;
    this.floatingPanels.forEach(panel => {
      const z = parseInt(panel.style.zIndex || '600', 10);
      if (z > maxZ) maxZ = z;
    });
    return maxZ;
  },

  // Abrir panel específico desde código
  openPanel(panelId, options = {}) {
    // MIXER DESHABILITADO
    if (panelId === "mixer") return;
    this.ensureDrawerRefs();
    const forceReload = Boolean(options?.forceReload);
    const isAlreadyOpen = this.activePanel === panelId
      && this.drawer
      && this.drawer.classList.contains("open");
    if (isAlreadyOpen) {
      if (forceReload || !this.drawerContent?.firstElementChild) {
        this.loadPanelContent(panelId);
      }
      this.ensurePanelContent(panelId);
      return;
    }
    const btn = document.querySelector(`.panel-dock-btn[data-panel="${panelId}"]`);
    if (btn) {
      this.togglePanel(panelId, btn);
      return;
    }
    this.togglePanel(panelId, null);
    this.ensurePanelContent(panelId);
  }
};
globalThis.PanelDock = PanelDock;

/**
 * Mejora la accesibilidad de controles interactivos.
 * Añade atributos ARIA a sliders, botones y otros elementos.
 */
// Flag para evitar inicialización múltiple de event delegation
let accessibilityDelegationInitialized = false;

function initAccessibility() {
  // Añadir role="slider" y aria-* a inputs range que no los tengan
  document.querySelectorAll('input[type="range"]').forEach(slider => {
    if (!slider.getAttribute("role")) {
      slider.setAttribute("role", "slider");
    }
    slider.setAttribute("aria-valuemin", slider.min || "0");
    slider.setAttribute("aria-valuemax", slider.max || "100");
    slider.setAttribute("aria-valuenow", slider.value);
    // Marcar como procesado
    slider.dataset.ariaInit = "1";
  });

  // Añadir role="button" a elementos clickeables que no son buttons
  document.querySelectorAll(".step, .clip-slot, .track-indicator").forEach(el => {
    if (!el.getAttribute("role") && el.tagName !== "BUTTON") {
      el.setAttribute("role", "button");
      el.setAttribute("tabindex", "0");
    }
  });

  // Hacer navegables por teclado elementos con role="button"
  document.querySelectorAll('[role="button"]').forEach(el => {
    if (!el.hasAttribute("tabindex")) {
      el.setAttribute("tabindex", "0");
    }
  });

  // Event delegation: solo inicializar una vez para todo el documento
  if (!accessibilityDelegationInitialized) {
    accessibilityDelegationInitialized = true;

    // Delegation para sliders: actualizar aria-valuenow
    document.addEventListener("input", (e) => {
      if (e.target.matches('input[type="range"]')) {
        e.target.setAttribute("aria-valuenow", e.target.value);
      }
    }, { passive: true });

    // Delegation para role="button": activar con Enter/Space
    document.addEventListener("keydown", (e) => {
      const target = e.target;
      if (target.getAttribute("role") === "button" && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        target.click();
      }
    });
  }

  devLog("Accessibility"," Inicialización completada");
}

document.addEventListener("DOMContentLoaded", () => {
  initFileProtocolNotice();
  loadUiTierPreference();
  initUiTierSelector();
  initGlobalTooltips();
  initAccessibility();
  // Restaurar tab guardado
  const savedTab = localStorage.getItem("activeTab");
  if (savedTab && SidebarNavigation.tabGroups[savedTab]) {
    SidebarNavigation.currentTab = savedTab;
  }

  // Pequeño delay para asegurar que todo está renderizado
  setTimeout(() => {
    SidebarNavigation.init();
    PanelDock.init();
    initQuickDockTabs();
    initKeyboardShortcuts();
    // initGlobalTooltips ya llamado arriba
    initPatternBank();
    initPatternLengths();
    initArrangement();
    initArrangementDock();
    loadTrackConfigs();
    initPianoRoll();
    initInstrumentTracks();
    initUndoRedo();
    // Fases GarageBand completo
    initAudioRecording();
    initLoopLibrary();
    initSmartInstruments();
    initDrummerAI();
    initAmpDesigner();
    initPedalboard();
    initAutomation();
    initAudioEditor();
    initExport();
    if (typeof initTemplateManagerSystem === "function") {
      initTemplateManagerSystem();
    }
    initStemSeparatorSystem();

    // Verificar si hay contenido activo y ocultar welcome si es necesario
    if (typeof updateWelcomeVisibility === 'function') {
      updateWelcomeVisibility();
    }

    // ===== PRIMERA VISITA: ENTRADA SIN FRICCIÓN (antes: tutorial auto que tapaba Play) =====
    // Detectar si es la primera visita usando localStorage
    const hasVisitedBefore = localStorage.getItem("ngmixer_visited");
    if (!hasVisitedBefore) {
      // Marcar como visitado para futuras sesiones
      localStorage.setItem("ngmixer_visited", "true");
      // ANTES se auto-abría startTutorial() aquí, pero su overlay + PASO 1 ("activa
      // Ritual Drone") TAPABAN el botón Play → el primer contacto era un modal bloqueante
      // en vez de poder darle a Play. Ahora NO bloqueamos: invitamos con un toast discreto
      // y dejamos el Play libre. El tutorial guiado queda OPT-IN (botón "Iniciar tutorial
      // guiado", cableado justo abajo; y "Ayuda" abre la guía rápida de bienvenida).
      setTimeout(() => {
        if (typeof window.showToast === "function") {
          window.showToast("👋 Bienvenido. Pulsa Play para empezar — la guía está en «Ayuda» cuando la quieras.", { severity: "info", duration: 6000 });
        }
      }, 800);
    }

    // Cablear el botón "Iniciar tutorial guiado" (estaba SIN listener = muerto) para que
    // el tutorial guiado sea accesible a voluntad ahora que ya no se auto-abre tapando el
    // Play. Guard typeof: startTutorial vive en el scope de app.js.
    const startTutorialInlineBtn = document.getElementById("startTutorialInlineBtn");
    if (startTutorialInlineBtn && typeof startTutorial === "function" && !startTutorialInlineBtn.dataset.wired) {
      startTutorialInlineBtn.dataset.wired = "1";
      startTutorialInlineBtn.addEventListener("click", () => startTutorial());
    }
    // "Ver guía" de la pantalla de bienvenida: mismo botón muerto que el de arriba
    // (07-20, auditoría de controles) — sin listener; startTutorial existe y ya lo usa
    // startTutorialInlineBtn. El resto de "botones muertos" detectados resultaron falsos
    // positivos (feature-panels reconstruidos, scripts inline, comentarios HTML).
    const welcomeTutorialBtn = document.getElementById("welcomeTutorialBtn");
    if (welcomeTutorialBtn && typeof startTutorial === "function" && !welcomeTutorialBtn.dataset.wired) {
      welcomeTutorialBtn.dataset.wired = "1";
      welcomeTutorialBtn.addEventListener("click", () => startTutorial());
    }
  }, 100);

  // Toggle sidebar móvil - MIGRADO A src/ui/navigation-controls.js
  const dockSidebarToggle = document.getElementById("dockSidebarToggle");
  if (dockSidebarToggle) {
    dockSidebarToggle.setAttribute("aria-expanded", "false");
    dockSidebarToggle.setAttribute("aria-label", "Abrir menú");
    // Listener manejado por NavigationControls.init()
  }

  // Toggle workspace-tools panel
  function toggleWorkspaceToolsPanel() {
    const panel = document.getElementById("workspaceToolsPanel");
    const toggleBtn = document.getElementById("workspaceToolsToggleBtn");
    const dockBtn = document.getElementById("dockSidebarToggle");
    if (!panel) return;

    const isHidden = panel.classList.toggle("tools-hidden");

    if (toggleBtn) {
      toggleBtn.classList.toggle("active", !isHidden);
      toggleBtn.title = isHidden ? "Mostrar centro de control" : "Ocultar centro de control";
      toggleBtn.setAttribute("aria-label", isHidden ? "Mostrar centro de control" : "Ocultar centro de control");
    }
    if (dockBtn) {
      dockBtn.classList.toggle("active", !isHidden);
    }

    // Guardar preferencia (puede fallar en modo privado o si storage está lleno)
    try {
      localStorage.setItem("ngm-workspace-tools-hidden", isHidden ? "1" : "0");
    } catch {
      // localStorage no disponible - ignorar
    }
  }

  // Botones de workspace tools - MIGRADO A src/ui/navigation-controls.js
  // workspaceToolsCloseBtn y workspaceToolsToggleBtn manejados por NavigationControls

  // Restaurar estado guardado (oculto por defecto)
  try {
    const savedHidden = localStorage.getItem("ngm-workspace-tools-hidden");
    // Si no hay preferencia guardada o está guardado como oculto, ocultar
    if (savedHidden !== "0") {
      const panel = document.getElementById("workspaceToolsPanel");
      if (panel) panel.classList.add("tools-hidden");
    }
  } catch (e) {
    // Por defecto oculto
    const panel = document.getElementById("workspaceToolsPanel");
    if (panel) panel.classList.add("tools-hidden");
  }

  // Exponer globalmente
  window.toggleWorkspaceToolsPanel = toggleWorkspaceToolsPanel;
  setMobileSidebarOpen(false);
  initMobileSidebarGuards();
  setTimeout(initPanelDockScrollBehavior, 200);
  // (TracksManager.init() RETIRADO 2026-08-17: su panel —ids tracksListContainer,
  // tracksImportInput, tracksGlobalVolume…— no existe en index.html. El gestor de
  // pistas VIVO es #trackManagerPanel, que pinta instrument-tracks-subsystem, y la
  // importación de audio real va por src/subsystems/arrangement/audio-import.js.)
  setTimeout(() => {
    if (!isMobileFastActive()) {
      ensureProSystemsInitialized();
      ensurePresetBrowserInitialized();
    }
    initTouchOptimizations();
  }, 200);
  setTimeout(() => {
    if (!isMobileFastActive()) ensureAiMusicCreatorInitialized();
  }, 300);
  window.addEventListener("beforeunload", () => flushWorkspaceUiStateSave(true));

  // Sincronización inicial con UnifiedState (módulos core)
  setTimeout(() => {
    if (typeof syncToUnifiedState === 'function') {
      syncToUnifiedState();
      console.log('[App] Estados sincronizados con UnifiedState');
    }
    // Solo en devMode: console.group no lo calla el logger y al oyente le salía un grupo vacío.
    if (typeof showModuleStatus === 'function' && window.Logger?.isDevMode?.()) {
      showModuleStatus();
    }
  }, 500);

  // Inicialización de nuevos subsistemas (ArrangementHub)
  setTimeout(() => {
    initArrangementHubSubsystems();
  }, 600);
});

/**
 * Inicializa los subsistemas del ArrangementHub
 */
function initArrangementHubSubsystems() {
  if (window.__ngmArrangementHubInitDone) {
    return;
  }
  try {
    // Inicializar EventDelegation
    if (typeof EventDelegation !== 'undefined') {
      EventDelegation.initAppDelegations();
      console.log('[App] EventDelegation inicializado');
    }

    // Inicializar AutoDJ Subsystem
    if (typeof AutoDJSubsystem !== 'undefined') {
      AutoDJSubsystem.init();
      console.log('[App] AutoDJSubsystem inicializado');
    }

    // Los demás subsistemas se inicializan cuando hay AudioContext.
    // Aquí hubo una rama `else` que envolvía `window.buildAudioGraph` para inicializarlos
    // en cuanto se construyera el grafo. Era INALCANZABLE desde siempre: esa global no
    // existe ni ha existido — la función real se llama `createAudioGraph`
    // (src/audio/create-audio-graph.js), así que el `typeof === 'function'` era falso
    // en todas las ejecuciones y el envoltorio no se instalaba nunca.
    // No hacía falta ninguna red de rescate: el único llamador de initSubsystems
    // (app.js, `checkAndInit`) sondea cada 500 ms y no llama hasta que audioCtx existe,
    // de modo que cuando se llega aquí la condición de arriba ya se cumple.
    if (audioCtx) {
      initAudioSubsystems();
    }

    window.__ngmArrangementHubInitDone = true;
    console.log('[App] ArrangementHub subsystems ready');
  } catch (error) {
    console.error('[App] Error initializing ArrangementHub subsystems:', error);
  }
}

/**
 * Inicializa los subsistemas que requieren AudioContext
 */
function initAudioSubsystems() {
  if (!audioCtx || window.__ngmAudioSubsystemsInitDone || window.__ngmAudioSubsystemsInitInProgress) return;
  window.__ngmAudioSubsystemsInitInProgress = true;

  try {
    // TransportSubsystem
    if (typeof TransportSubsystem !== 'undefined') {
      TransportSubsystem.init(audioCtx, transportWorkletNode || null);
      console.log('[App] TransportSubsystem inicializado');
    }

    // MixerSubsystem (DEPRECADO - funcionalidad ahora unificada en app.js)
    // Mantenemos inicialización para compatibilidad pero usamos getOrCreateTrackGainNode
    if (typeof MixerSubsystem !== 'undefined') {
      try {
        MixerSubsystem.init(audioCtx);
        console.log('[App] MixerSubsystem inicializado (modo compatibilidad)');
      } catch (e) {
        console.warn('[App] MixerSubsystem init falló, usando sistema unificado');
      }
    }

    // ThereminSubsystem - usa sistema unificado de canales
    if (typeof ThereminSubsystem !== 'undefined') {
      const thereminInput = getOrCreateTrackGainNode('theremin');
      if (thereminInput) {
        ThereminSubsystem.init(audioCtx, thereminInput);
        console.log('[App] ThereminSubsystem inicializado (canal unificado)');
      }
    }

    // SawbladeSubsystem - usa sistema unificado de canales
    if (typeof SawbladeSubsystem !== 'undefined') {
      const sawbladeInput = getOrCreateTrackGainNode('sawblade');
      if (sawbladeInput) {
        SawbladeSubsystem.init(audioCtx, sawbladeInput);
        console.log('[App] SawbladeSubsystem inicializado (canal unificado)');
      }
    }

    initRoutingMatrix();
    initSampleBrowserSystem();
    initSessionViewSystem();

    // ArrangementRenderer (experimental): desactivado por defecto para evitar
    // sobrescribir el layout principal de arrangement ya renderizado por app.js.
    // Solo activar renderer experimental si se fuerza explícitamente por storage.
    // Evita mezclas de UI/versiones en sesiones con flags globales residuales.
    const experimentalRendererForced = false;
    if (typeof ArrangementRenderer !== 'undefined' && experimentalRendererForced) {
      const arrangementContainer = document.getElementById('arrangementContent');
      if (arrangementContainer) {
        ArrangementRenderer.init(arrangementContainer);

        // Renderizar los tracks del secuenciador
        const sequencerTracks = TRACKS || ["kick", "snare", "hihat", "bass", "clap"];
        sequencerTracks.forEach(trackId => {
          ArrangementRenderer.renderTrack({
            id: trackId,
            muted: state.channels?.[trackId]?.muted || false,
            solo: state.channels?.[trackId]?.solo || false
          });
        });

        // Renderizar clips existentes
        if (typeof ClipIndex !== "undefined") {
          ClipIndex.getAll().forEach(clip => {
            ArrangementRenderer.renderClip(clip);
          });
        } else if (arrangementState && arrangementState.clips) {
          arrangementState.clips.forEach(clip => {
            ArrangementRenderer.renderClip(clip);
          });
        }

        console.log('[App] ArrangementRenderer inicializado con', sequencerTracks.length, 'tracks');
      }
    }

    window.__ngmAudioSubsystemsInitDone = true;

  } catch (error) {
    // A la RED, no solo a la consola (2026-09-04). Este catch cazó una regresión real —el
    // aviso del AudioContext llegaba antes de que el grafo estuviera montado, y
    // getOrCreateTrackGainNode reventaba— pero el usuario tuvo que PEGARME la consola para
    // que yo la viera. En el móvil, donde se escucha de verdad, no hay consola que pegar:
    // sin esta línea, el motor arranca sin subsistemas de audio y nadie se entera.
    if (window.RedDeFallos && window.RedDeFallos.avisar) window.RedDeFallos.avisar(error, 'initAudioSubsystems');
    console.error('[App] Error initializing audio subsystems:', error);
  } finally {
    window.__ngmAudioSubsystemsInitInProgress = false;
  }
}

// Ocultar/mostrar panel-sidebar-dock según dirección del scroll (móvil)
function initPanelDockScrollBehavior() {
  if (panelDockScrollBehaviorBound) return;
  const dock = document.getElementById("panelSidebarDock");
  const quickDock = getCachedSelector(".quick-dock");
  const scrollContainer = getCachedSelector(".app-main-content");
  if (!scrollContainer) return;
  panelDockScrollBehaviorBound = true;

  let lastScrollTop = 0;
  let ticking = false;
  let dockHidden = false;
  let quickDockHidden = false;
  const minDeltaPx = 5;

  scrollContainer.addEventListener("scroll", () => {
    if (!ticking) {
      window.requestAnimationFrame(() => {
        const currentScroll = scrollContainer.scrollTop;
        const isMobile = window.innerWidth <= 900;
        const delta = currentScroll - lastScrollTop;
        const movingDown = delta > minDeltaPx;
        const movingUp = delta < -minDeltaPx;
        const shouldHideDock = Boolean(dock) && isMobile && movingDown && currentScroll > 50;
        if (dock && shouldHideDock !== dockHidden) {
          dockHidden = shouldHideDock;
          dock.classList.toggle("dock-hidden", dockHidden);
        }

        const sidebarOpen = document.body.classList.contains("mobile-sidebar-open");
        const shouldHideQuickDock = Boolean(quickDock) && isMobile && !sidebarOpen && movingDown && currentScroll > 84;
        if (quickDock && shouldHideQuickDock !== quickDockHidden) {
          quickDockHidden = shouldHideQuickDock;
          quickDock.classList.toggle("is-hidden-mobile", quickDockHidden);
        }
        if (quickDock && isMobile && movingUp && quickDockHidden) {
          quickDockHidden = false;
          quickDock.classList.remove("is-hidden-mobile");
        }

        lastScrollTop = currentScroll <= 0 ? 0 : currentScroll;
        ticking = false;
      });
      ticking = true;
    }
  }, { passive: true });
}

function initQuickDockTabs() {
  if (quickDockTabsBound) return;
  quickDockTabsBound = true;
  // Tabs del quick dock
  const quickTabBtns = document.querySelectorAll(".quick-tab-btn[data-quick-tab]");
  quickTabBtns.forEach(btn => {
    btn.addEventListener("click", () => {
      const tab = btn.dataset.quickTab;
      SidebarNavigation.setActiveTab(tab);

      // Actualizar botones quick dock
      quickTabBtns.forEach(b => b.classList.toggle("active", b.dataset.quickTab === tab));
    });
  });

  // Acciones expand/collapse legacy eliminadas del DOM.
}

function initKeyboardShortcuts() {
  if (keyboardShortcutsBound) return;
  keyboardShortcutsBound = true;
  document.addEventListener("keydown", (e) => {
    // No activar si está escribiendo en un input
    if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;

    // Alt + número para cambiar tab
    if (e.altKey && !e.ctrlKey && !e.shiftKey) {
      const tabKeys = {
        "1": "mix",
        "2": "produce",
        "3": "design",
        "4": "perform"
      };

      if (tabKeys[e.key]) {
        e.preventDefault();
        SidebarNavigation.setActiveTab(tabKeys[e.key]);

        // Actualizar quick dock
        document.querySelectorAll(".quick-tab-btn").forEach(btn => {
          btn.classList.toggle("active", btn.dataset.quickTab === tabKeys[e.key]);
        });
      }
    }

    // Alt + E para expandir todos
    if (e.altKey && e.key.toLowerCase() === "e") {
      e.preventDefault();
      SidebarNavigation.expandAllInTab(SidebarNavigation.currentTab);
    }

    // Alt + C para colapsar todos
    if (e.altKey && e.key.toLowerCase() === "c") {
      e.preventDefault();
      SidebarNavigation.collapseAllInTab(SidebarNavigation.currentTab);
    }

    // Alt + S para toggle sidebar
    if (e.altKey && e.key.toLowerCase() === "s") {
      e.preventDefault();
      getCachedSelector(".app")?.classList.toggle("sidebar-collapsed");
    }
  });
}

  // ============================================================================
  // === FUNCIONES WRAPPER ===
  // ============================================================================

  function initSidebarNavigation() {
    SidebarNavigation.init();
  }

  // Stub para sistema de undo/redo (pendiente de implementar)
  function initUndoRedo() {
    // TODO: Implementar sistema de historial undo/redo
    console.log('[UndoRedo] Sistema de undo/redo pendiente de implementación');
  }

  // WorkspaceManager stub - funcionalidad pendiente de implementar
  const WorkspaceManager = {
    currentWorkspace: 'default',
    workspaces: [],
    init() { /* stub */ },
    saveWorkspace(name) { console.warn('[WorkspaceManager] saveWorkspace stub called'); },
    loadWorkspace(name) { console.warn('[WorkspaceManager] loadWorkspace stub called'); },
    deleteWorkspace(name) { console.warn('[WorkspaceManager] deleteWorkspace stub called'); },
    listWorkspaces() { return this.workspaces; }
  };

  // ============================================================================
  // === EXPORTACIONES ===
  // ============================================================================

  window.SidebarNavigation = SidebarNavigation;
  window.WorkspaceManager = WorkspaceManager;
  window.initSidebarNavigation = initSidebarNavigation;
  window.initUndoRedo = initUndoRedo;
  window.initArrangementHubSubsystems = initArrangementHubSubsystems;
  window.initAudioSubsystems = initAudioSubsystems;

  console.log('[Navigation] Subsistema cargado (6 objetos/funciones exportados)');

})();
