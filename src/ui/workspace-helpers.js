/**
 * Helpers de workspace/viewport. Migrados de app.js 2026-06-17 (desmontaje del monolito).
 * Deps globales: getCachedSelector (src/ui/dom-cache.js), window, workspaceProfilePreset.
 */
(function() {
  'use strict';

  function getWorkspacePanelElement(key) {
    return getCachedSelector(`.workspace-panel[data-panel="${key}"]`);
  }

  function getWorkspaceSectionStateKey(panelKey, sectionKey) {
    return `${panelKey}:${sectionKey}`;
  }

  function getWorkspaceViewportOrientation(width = window.innerWidth, height = window.innerHeight) {
    return Number(width) >= Number(height) ? "landscape" : "portrait";
  }

  function isMobileFastActive() {
    return window.innerWidth < 700 && workspaceProfilePreset === "mobile-fast";
  }

  function captureWorkspacePanelState() {
    const order = Array.from(document.querySelectorAll(".workspace-panel[data-panel]")).map((el) => el.dataset.panel).filter(Boolean);
    const minimized = [];
    const heights = {};
    order.forEach((key) => {
      const panel = getWorkspacePanelElement(key);
      if (!panel) return;
      if (state.panelMinimized.has(key)) minimized.push(key);
      const h = Number.parseInt(panel.style.height || "0", 10);
      if (Number.isFinite(h) && h > 0) heights[key] = h;
    });
    return { order, minimized, heights };
  }

  function isWorkspacePanelOutOfView(panelKey) {
    const panel = getWorkspacePanelElement(panelKey);
    if (!panel) return false;
    return panel.classList.contains("panel-out-of-view");
  }

  window.getWorkspacePanelElement = getWorkspacePanelElement;
  window.getWorkspaceSectionStateKey = getWorkspaceSectionStateKey;
  window.getWorkspaceViewportOrientation = getWorkspaceViewportOrientation;
  window.isMobileFastActive = isMobileFastActive;
  window.captureWorkspacePanelState = captureWorkspacePanelState;
  window.isWorkspacePanelOutOfView = isWorkspacePanelOutOfView;

  // --- Persistencia del ancho del dock de herramientas (lote 43) ---
  // workspaceToolsDockWidth es un `let` top-level de app.js; la escritura cruzada
  // al binding global funciona en runtime. WORKSPACE_TOOLS_DOCK_WIDTH_STORAGE_KEY
  // es window.X (src/core/app-constants.js).
  function loadWorkspaceToolsDockWidth() {
    try {
      const raw = localStorage.getItem(WORKSPACE_TOOLS_DOCK_WIDTH_STORAGE_KEY);
      const parsed = Number(raw);
      if (Number.isFinite(parsed) && parsed >= 320 && parsed <= 920) workspaceToolsDockWidth = parsed;
    } catch {
      workspaceToolsDockWidth = 520;
    }
  }

  function saveWorkspaceToolsDockWidth() {
    try {
      localStorage.setItem(WORKSPACE_TOOLS_DOCK_WIDTH_STORAGE_KEY, String(Math.round(workspaceToolsDockWidth)));
    } catch {
      // Ignore storage errors.
    }
  }

  function applyWorkspaceToolsDockWidth() {
    const clamped = Math.max(320, Math.min(920, Number(workspaceToolsDockWidth) || 520));
    workspaceToolsDockWidth = clamped;
    document.documentElement.style.setProperty("--workspace-tools-dock-width", `${Math.round(clamped)}px`);
  }

  window.loadWorkspaceToolsDockWidth = loadWorkspaceToolsDockWidth;
  window.saveWorkspaceToolsDockWidth = saveWorkspaceToolsDockWidth;
  window.applyWorkspaceToolsDockWidth = applyWorkspaceToolsDockWidth;

  // --- Slots de layout del workspace (lote 51) ---
  // Deps globales: workspaceLayoutSlots (let top-level de app.js, se reasigna aquí),
  // WORKSPACE_LAYOUTS_STORAGE_KEY (src/core/app-constants.js), y las funciones de
  // payload/estado ya en src/ (getWorkspaceUiPayload, applyWorkspaceUiPayload,
  // applyWorkspacePanelState, applyWorkspaceUiState, refreshWorkspacePanelControls)
  // o en app.js (saveWorkspaceUiState).
  function saveWorkspaceLayoutSlots() {
    localStorage.setItem(WORKSPACE_LAYOUTS_STORAGE_KEY, JSON.stringify(workspaceLayoutSlots));
  }

  function loadWorkspaceLayoutSlots() {
    try {
      const raw = localStorage.getItem(WORKSPACE_LAYOUTS_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return;
      workspaceLayoutSlots = parsed;
    } catch (error) {
      console.debug('[Workspace] Error loading layout slots:', error.message);
      workspaceLayoutSlots = {};
    }
  }

  function refreshWorkspaceLayoutStatus(message) {
    const el = document.getElementById("workspaceLayoutStatus");
    if (!el) return;
    el.textContent = `Layouts: ${message}`;
  }

  function saveWorkspaceLayoutSlot(slot) {
    if (!slot) return;
    workspaceLayoutSlots[slot] = { savedAt: Date.now(), payload: getWorkspaceUiPayload() };
    saveWorkspaceLayoutSlots();
    refreshWorkspaceLayoutStatus(`slot ${slot} guardado`);
  }

  function loadWorkspaceLayoutSlot(slot) {
    const entry = workspaceLayoutSlots[slot];
    if (!entry?.payload) {
      refreshWorkspaceLayoutStatus(`slot ${slot} vacío`);
      return;
    }
    applyWorkspaceUiPayload(entry.payload);
    applyWorkspacePanelState();
    refreshWorkspacePanelControls();
    applyWorkspaceUiState();
    saveWorkspaceUiState();
    refreshWorkspaceLayoutStatus(`slot ${slot} cargado`);
  }

  function clearWorkspaceLayoutSlot(slot) {
    if (!workspaceLayoutSlots[slot]) {
      refreshWorkspaceLayoutStatus(`slot ${slot} ya vacío`);
      return;
    }
    delete workspaceLayoutSlots[slot];
    saveWorkspaceLayoutSlots();
    refreshWorkspaceLayoutStatus(`slot ${slot} borrado`);
  }

  window.saveWorkspaceLayoutSlots = saveWorkspaceLayoutSlots;
  window.loadWorkspaceLayoutSlots = loadWorkspaceLayoutSlots;
  window.refreshWorkspaceLayoutStatus = refreshWorkspaceLayoutStatus;
  window.saveWorkspaceLayoutSlot = saveWorkspaceLayoutSlot;
  window.loadWorkspaceLayoutSlot = loadWorkspaceLayoutSlot;
  window.clearWorkspaceLayoutSlot = clearWorkspaceLayoutSlot;

  // --- Persistencia/refresco diferido del estado de UI del workspace (lote 52) ---
  // Deps globales: los `let` de estado/timers (workspaceUiStateSaveDirty/Timer/
  // LastSerialized, workspaceUiResizeTimerId/Raf, workspaceUiDeferredApplyTimerId,
  // top-level de app.js, se reasignan aquí), state, TimerRegistry, las consts
  // WORKSPACE_UI_STORAGE_KEY/WORKSPACE_UI_SAVE_DEBOUNCE_*, y getWorkspaceUiPayload/
  // applyWorkspaceUiState/runWorkspaceUiResizeRefresh (ya globales en src/).
  function saveWorkspaceUiState() {
    workspaceUiStateSaveDirty = true;
    if (workspaceUiStateSaveTimerId) return;
    const debounceMs = state.playing ? WORKSPACE_UI_SAVE_DEBOUNCE_PLAYING_MS : WORKSPACE_UI_SAVE_DEBOUNCE_IDLE_MS;
    workspaceUiStateSaveTimerId = TimerRegistry.setTimeout(() => {
      workspaceUiStateSaveTimerId = null;
      flushWorkspaceUiStateSave();
    }, debounceMs, "workspace");
  }

  function flushWorkspaceUiStateSave(force = false) {
    if (!workspaceUiStateSaveDirty && !force) return;
    if (window.EnlaceDeCancion && typeof window.EnlaceDeCancion.esSesionEfimera === 'function' && window.EnlaceDeCancion.esSesionEfimera()) return ;   // sesión efímera de un enlace: ni restaura ni guarda (ver enlace-de-cancion.js)

    if (!force && state.playing) {
      saveWorkspaceUiState();
      return;
    }
    const payload = getWorkspaceUiPayload();
    const serialized = JSON.stringify(payload);
    workspaceUiStateSaveDirty = false;
    if (!force && serialized === workspaceUiStateLastSerialized) return;
    localStorage.setItem(WORKSPACE_UI_STORAGE_KEY, serialized);
    workspaceUiStateLastSerialized = serialized;
  }

  function requestWorkspaceUiResizeRefresh() {
    if (workspaceUiResizeTimerId) TimerRegistry.clear(workspaceUiResizeTimerId);
    workspaceUiResizeTimerId = TimerRegistry.setTimeout(() => {
      workspaceUiResizeTimerId = null;
      if (workspaceUiResizeRaf) cancelAnimationFrame(workspaceUiResizeRaf);
      workspaceUiResizeRaf = requestAnimationFrame(runWorkspaceUiResizeRefresh);
    }, 120, "workspace");
  }

  function scheduleWorkspaceUiDeferredFullApply(delayMs = 320) {
    if (workspaceUiDeferredApplyTimerId) TimerRegistry.clear(workspaceUiDeferredApplyTimerId);
    workspaceUiDeferredApplyTimerId = TimerRegistry.setTimeout(() => {
      workspaceUiDeferredApplyTimerId = null;
      applyWorkspaceUiState();
    }, Math.max(120, Number(delayMs) || 320), "workspace");
  }

  window.saveWorkspaceUiState = saveWorkspaceUiState;
  window.flushWorkspaceUiStateSave = flushWorkspaceUiStateSave;
  window.requestWorkspaceUiResizeRefresh = requestWorkspaceUiResizeRefresh;
  window.scheduleWorkspaceUiDeferredFullApply = scheduleWorkspaceUiDeferredFullApply;

  // --- Modo detalle/basic, foco, pin y fullscreen de paneles (lote 53) ---
  // Deps globales: state, las consts WORKSPACE_PANEL_KEYS_SET/PIN_SLOTS/PIN_SLOTS_SET
  // (src/core/app-constants.js), IS_MOBILE_DEVICE, y las funciones ya globales
  // updateStatusStrip/startVisualizerLoop/stopVisualizerLoop/applyWorkspacePanelState/
  // refreshWorkspacePanelControls (src/) y shouldRunVisualizerNow (app.js).
  function toggleWorkspaceDetailMode() {
    state.detailMode = state.detailMode === "basic" ? "advanced" : "basic";
    applyWorkspaceUiState();
    saveWorkspaceUiState();
  }

  function setWorkspaceFocusPanel(key) {
    if (!WORKSPACE_PANEL_KEYS_SET.has(key)) return;
    state.focusedPanel = key;
    updateStatusStrip();
    refreshWorkspacePanelFocusClasses();
    if (key === "visualizer") {
      if (shouldRunVisualizerNow()) startVisualizerLoop();
    } else if (IS_MOBILE_DEVICE) {
      stopVisualizerLoop();
    }
  }

  function getWorkspacePanelPinSlot(key) {
    const slot = state.panelPinned?.[key];
    return WORKSPACE_PIN_SLOTS_SET.has(slot) ? slot : "none";
  }

  function cycleWorkspacePanelPin(key) {
    if (!WORKSPACE_PANEL_KEYS_SET.has(key)) return;
    const current = getWorkspacePanelPinSlot(key);
    const idx = WORKSPACE_PIN_SLOTS.indexOf(current);
    const next = WORKSPACE_PIN_SLOTS[(idx + 1) % WORKSPACE_PIN_SLOTS.length];
    if (next === "none") delete state.panelPinned[key];
    else state.panelPinned[key] = next;
    if (state.panelMinimized.has(key)) state.panelMinimized.delete(key);
    applyWorkspacePanelState();
    refreshWorkspacePanelControls();
    saveWorkspaceUiState();
  }

  function isWorkspacePanelBasic(key) {
    return state.detailMode === "basic" || state.panelBasic.has(key);
  }

  function refreshWorkspacePanelDetailClasses() {
    document.querySelectorAll(".workspace-panel[data-panel]").forEach((panel) => {
      const key = panel.dataset.panel;
      panel.classList.toggle("panel-basic", isWorkspacePanelBasic(key));
    });
  }

  function toggleWorkspacePanelBasic(key) {
    if (!WORKSPACE_PANEL_KEYS_SET.has(key)) return;
    if (state.panelBasic.has(key)) state.panelBasic.delete(key);
    else state.panelBasic.add(key);
    refreshWorkspacePanelDetailClasses();
    refreshWorkspacePanelControls();
    saveWorkspaceUiState();
  }

  function refreshWorkspacePanelFocusClasses() {
    document.querySelectorAll(".workspace-panel[data-panel]").forEach((panel) => {
      const key = panel.dataset.panel;
      panel.classList.toggle("panel-focus", key === state.focusedPanel);
    });
  }

  function clearWorkspacePanelFullscreenState(panel) {
    if (!panel) return;
    panel.classList.remove("panel-fullscreen");
    panel.classList.remove("panel-fullscreen-fallback");
  }

  function closeAllWorkspacePanelFullscreen(exceptPanel = null) {
    document.querySelectorAll(".workspace-panel[data-panel]").forEach((panel) => {
      if (exceptPanel && panel === exceptPanel) return;
      clearWorkspacePanelFullscreenState(panel);
    });
    if (document.fullscreenElement && document.fullscreenElement !== exceptPanel) {
      const exitResult = document.exitFullscreen?.();
      if (exitResult && typeof exitResult.catch === "function") exitResult.catch(() => {});
    }
  }

  window.toggleWorkspaceDetailMode = toggleWorkspaceDetailMode;
  window.setWorkspaceFocusPanel = setWorkspaceFocusPanel;
  window.getWorkspacePanelPinSlot = getWorkspacePanelPinSlot;
  window.cycleWorkspacePanelPin = cycleWorkspacePanelPin;
  window.isWorkspacePanelBasic = isWorkspacePanelBasic;
  window.refreshWorkspacePanelDetailClasses = refreshWorkspacePanelDetailClasses;
  window.toggleWorkspacePanelBasic = toggleWorkspacePanelBasic;
  window.refreshWorkspacePanelFocusClasses = refreshWorkspacePanelFocusClasses;
  window.clearWorkspacePanelFullscreenState = clearWorkspacePanelFullscreenState;
  window.closeAllWorkspacePanelFullscreen = closeAllWorkspacePanelFullscreen;

  // --- Resto del cluster workspace: dock, secciones, orden/minimizar, play, docs (lote 54) ---
  // Deps globales (app.js o src/): state, TRACKS_SET/WORKSPACE_PANEL_KEYS(_SET)/
  // WORKSPACE_PANEL_SECTION_DEFS, window.arrangementState, getCachedSelector,
  // panelPlaybackModule, los `let` workspaceUiOrganizersInitialized/panelDocsOpenKey/
  // performanceProfile (top-level de app.js, se reasignan aquí), y funciones init*/
  // render*/label*/mobile* que permanecen globales en app.js o src/.
  function isTrackInWorkspace(trackName) {
    if (!trackName) return false;
    if (TRACKS_SET.has(trackName)) return true;
    const arr = window.arrangementState;
    if (Array.isArray(arr?.tracks) && arr.tracks.some((track) => track?.id === trackName)) {
      return true;
    }
    if (state.patterns?.[trackName]) return true;
    if (state.patternBank?.[trackName]) return true;
    if (state.channels?.[trackName]) return true;
    return false;
  }

  function hideWorkspaceWelcomePanel() {
    const welcomePanel = document.getElementById("workspaceWelcome");
    if (!welcomePanel) return;
    // Idempotente: run-bar lo llama CADA compás; si ya está oculto, no tocar el DOM
    // (style.opacity + setTimeout por compás = invalidaciones de estilo gratuitas).
    if (document.body.classList.contains("workspace-welcome-hidden")) return;
    document.body.classList.add("workspace-welcome-hidden");
    welcomePanel.style.opacity = "0";
    setTimeout(() => {
      welcomePanel.style.display = "none";
    }, 300);
  }

  function updateWorkspaceToolsOverview() {
    const sceneEl = document.getElementById("workspaceToolsSceneValue");
    const workflowEl = document.getElementById("workspaceToolsWorkflowValue");
    const viewEl = document.getElementById("workspaceToolsViewValue");
    const perfEl = document.getElementById("workspaceToolsPerfValue");
    if (sceneEl) sceneEl.textContent = getWorkspaceProfileLabel();
    if (workflowEl) workflowEl.textContent = getWorkspaceWorkflowLabel();
    if (viewEl) viewEl.textContent = getWorkspaceViewLabel();
    if (perfEl) perfEl.textContent = getPerformanceProfileLabel(performanceProfile);
  }

  function applyWorkspaceToolsDockInline() {
    const workspaceTools = getCachedSelector(".workspace-tools");
    if (!workspaceTools) return;
    if (window.innerWidth <= 900) {
      workspaceTools.style.display = "";
      return;
    }
    workspaceTools.style.display = state.toolsDocked ? "none" : "";
  }

  function getWorkspaceViewportBucket(width = window.innerWidth) {
    const w = Number(width) || 0;
    if (w <= 430) return "xs";
    if (w <= 620) return "sm";
    if (w <= 900) return "md";
    if (w <= 1200) return "lg";
    return "xl";
  }

  function ensureWorkspacePanelOrganizersInitialized() {
    if (workspaceUiOrganizersInitialized) return;
    initMasterSectionOrganizer();
    Object.keys(WORKSPACE_PANEL_SECTION_DEFS).forEach((panelKey) => {
      initWorkspacePanelSectionOrganizer(panelKey);
    });
    initPanelQuickActions();
    workspaceUiOrganizersInitialized = true;
  }

  function isWorkspacePanelAtInitialPosition(key) {
    if (!WORKSPACE_PANEL_KEYS_SET.has(key)) return true;
    if (getWorkspacePanelPinSlot(key) !== "none") return false;
    if (state.panelMinimized.has(key)) return false;
    if (Number(state.panelHeights[key]) > 0) return false;
    return state.panelOrder.indexOf(key) === WORKSPACE_PANEL_KEYS.indexOf(key);
  }

  function toggleWorkspaceSection(section) {
    if (section === "master") state.showMasterSection = !state.showMasterSection;
    if (section === "instrument") state.showInstrumentSection = !state.showInstrumentSection;
    if (section === "lab") state.showLabSection = !state.showLabSection;
    applyWorkspaceUiState();
    saveWorkspaceUiState();
  }

  function toggleWorkspaceToolsDock() {
    if (window.innerWidth <= 900) {
      const sidebar = getCachedSelector(".app-sidebar");
      if (!sidebar) return;
      const expanded = sidebar.classList.contains("mobile-open") && sidebar.classList.contains("tools-expanded");
      setMobileToolsExpanded(!expanded);
      refreshMobileToolsToggleUi();
      return;
    }
    state.toolsDocked = !state.toolsDocked;
    applyWorkspaceUiState();
    saveWorkspaceUiState();
  }

  function getWorkspacePanelPlayState(key) {
    return panelPlaybackModule.getState(key);
  }

  function handleWorkspacePanelPlayPauseAction(key, action) {
    if (action !== "play" && action !== "pause") return;
    panelPlaybackModule.run(key, action);
  }

  function moveWorkspacePanel(key, direction) {
    const idx = state.panelOrder.indexOf(key);
    if (idx < 0) return;
    const to = direction === "up" ? idx - 1 : idx + 1;
    if (to < 0 || to >= state.panelOrder.length) return;
    const [entry] = state.panelOrder.splice(idx, 1);
    state.panelOrder.splice(to, 0, entry);
    applyWorkspacePanelState();
    refreshWorkspacePanelControls();
    saveWorkspaceUiState();
  }

  function toggleWorkspacePanelMinimize(key) {
    if (state.panelMinimized.has(key)) state.panelMinimized.delete(key);
    else state.panelMinimized.add(key);
    applyWorkspacePanelState();
    refreshWorkspacePanelControls();
    saveWorkspaceUiState();
  }

  function resetWorkspacePanelsLayout() {
    state.panelOrder = [...WORKSPACE_PANEL_KEYS];
    state.panelMinimized = new Set();
    state.panelHeights = {};
    state.panelBasic = new Set();
    state.panelPinned = {};
    applyWorkspacePanelState();
    refreshWorkspacePanelControls();
    saveWorkspaceUiState();
  }

  function openWorkspacePanelDoc(key) {
    const overlay = document.getElementById("panelDocsOverlay");
    if (!overlay) return;
    panelDocsOpenKey = key;
    renderWorkspacePanelDoc(key);
    overlay.hidden = false;
  }

  function closeWorkspacePanelDoc() {
    const overlay = document.getElementById("panelDocsOverlay");
    if (!overlay) return;
    overlay.hidden = true;
    panelDocsOpenKey = null;
  }

  function initWorkspacePanelDocs() {
    const overlay = document.getElementById("panelDocsOverlay");
    const closeBtn = document.getElementById("panelDocsCloseBtn");
    if (!overlay) return;
    closeBtn?.addEventListener("click", closeWorkspacePanelDoc);
    overlay.addEventListener("click", (event) => {
      if (event.target === overlay) closeWorkspacePanelDoc();
    });
  }

  window.isTrackInWorkspace = isTrackInWorkspace;
  window.hideWorkspaceWelcomePanel = hideWorkspaceWelcomePanel;
  window.updateWorkspaceToolsOverview = updateWorkspaceToolsOverview;
  window.applyWorkspaceToolsDockInline = applyWorkspaceToolsDockInline;
  window.getWorkspaceViewportBucket = getWorkspaceViewportBucket;
  window.ensureWorkspacePanelOrganizersInitialized = ensureWorkspacePanelOrganizersInitialized;
  window.isWorkspacePanelAtInitialPosition = isWorkspacePanelAtInitialPosition;
  window.toggleWorkspaceSection = toggleWorkspaceSection;
  window.toggleWorkspaceToolsDock = toggleWorkspaceToolsDock;
  window.getWorkspacePanelPlayState = getWorkspacePanelPlayState;
  window.handleWorkspacePanelPlayPauseAction = handleWorkspacePanelPlayPauseAction;
  window.moveWorkspacePanel = moveWorkspacePanel;
  window.toggleWorkspacePanelMinimize = toggleWorkspacePanelMinimize;
  window.resetWorkspacePanelsLayout = resetWorkspacePanelsLayout;
  window.openWorkspacePanelDoc = openWorkspacePanelDoc;
  window.closeWorkspacePanelDoc = closeWorkspacePanelDoc;
  window.initWorkspacePanelDocs = initWorkspacePanelDocs;
})();
