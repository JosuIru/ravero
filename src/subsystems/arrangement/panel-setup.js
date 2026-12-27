/**
 * ============================================================================
 * ARRANGEMENT PANEL SETUP MODULE
 * Setup y renderizado del panel de arrangement
 * ============================================================================
 */

(function() {
  'use strict';

  let arrangementAdaptiveHeightResizeBound = false;

  // ============================================
  // RENDER ARRANGEMENT PANEL
  // ============================================

  function renderArrangementPanel() {
    const arrangementState = window._arrangementState?.arrangementState;
    const punchInOutState = window._arrangementState?.punchInOutState;
    const state = window.state || {};

    if (!arrangementState) {
      console.warn('[ArrangementPanelSetup] arrangementState no disponible');
      return;
    }

    const arrangementContent = document.getElementById("arrangementContent");
    if (!arrangementContent) return;

    const MIN_BARS = window._arrangementState?.ARRANGEMENT_MIN_BARS || 4;
    const MAX_BARS = window._arrangementState?.ARRANGEMENT_MAX_BARS || 256;

    // Limpiar estilos residuales
    arrangementContent.style.transform = "";
    arrangementContent.style.transformOrigin = "";
    arrangementContent.style.removeProperty("--track-height-multiplier");
    arrangementContent.innerHTML = "";

    // Toolbar del arrangement
    const toolbarElement = document.createElement("div");
    toolbarElement.className = "arrangement-toolbar";
    toolbarElement.innerHTML = `
      <div class="arrangement-toolbar-row arrangement-toolbar-main">
        <div class="arrangement-transport-section">
          <button id="arrangementPlayBtn" class="btn btn-transport" title="Reproducir">▶</button>
          <button id="arrangementStopBtn" class="btn btn-transport" title="Detener">⏹</button>
          <button id="arrangementRecordBtn" class="btn btn-transport btn-record" title="Grabar">⏺</button>
        </div>

        <div class="arrangement-loop-section">
          <button id="arrangementLoopBtn" class="btn btn-small ${arrangementState.loopEnabled ? "active" : ""}" title="Activar o desactivar el bucle">
            🔁 Bucle
          </button>
          <div class="arrangement-loop-range">
            <input id="loopStartInput" type="number" min="1" max="${arrangementState.length}" value="${arrangementState.loopStart + 1}" title="Inicio del loop" />
            <span>-</span>
            <input id="loopEndInput" type="number" min="2" max="${arrangementState.length}" value="${arrangementState.loopEnd}" title="Fin del loop" />
          </div>
        </div>

        <div class="arrangement-punch-section">
          <button id="arrangementPunchBtn" class="btn btn-small ${punchInOutState?.enabled ? "active" : ""}" title="Grabar solo entre dos compases (punch in/out)">
            🎯 Pinchar
          </button>
          <div class="arrangement-punch-range" style="display: ${punchInOutState?.enabled ? 'flex' : 'none'};">
            <input id="punchInInput" type="number" min="1" max="${arrangementState.length}" value="${(punchInOutState?.punchIn || 4) + 1}" title="Punch In (bar)" />
            <span>→</span>
            <input id="punchOutInput" type="number" min="2" max="${arrangementState.length}" value="${punchInOutState?.punchOut || 8}" title="Punch Out (bar)" />
          </div>
        </div>

        <div class="arrangement-position-section">
          <span id="arrangementPosition" class="arrangement-position-display">Compás 1.1 / ${arrangementState.length}</span>
          <span class="arrangement-bpm-display">${state.bpm || 120} BPM</span>
        </div>

        <div class="arrangement-mode-section">
          <button id="arrangementToggleBtn" class="btn btn-small ${arrangementState.enabled ? "active" : ""}" title="Arreglo: la canción sigue la línea de tiempo en vez de repetir el patrón">
            ${typeof tUi === "function" ? tUi(arrangementState.enabled ? "arrangeOn" : "arrangeOff") : (arrangementState.enabled ? "🎹 Arreglo: sí" : "🎹 Arreglo: no")}
          </button>
        </div>
      </div>

      <div class="arrangement-toolbar-row arrangement-toolbar-secondary">
        <div class="arrangement-add-section">
          <button id="arrangementAddTrackBtn" class="btn btn-small" title="Añadir pista MIDI">+ Pista</button>
          <button id="arrangementAddAudioBtn" class="btn btn-small" title="Añadir pista de audio">🎤 Audio</button>
          <button id="arrangementAddDrummerBtn" class="btn btn-small" title="Añadir un baterista automático">🥁 Baterista</button>
          <button id="arrangementAddClipBtn" class="btn btn-small" title="Añadir clip">+ Clip</button>
          <button id="arrangementAddMarkerBtn" class="btn btn-small" title="Añadir marcador">📍 Marcador</button>
        </div>

        <div class="arrangement-settings-section">
          <label class="arrangement-length-wrap">
            Compases: <input id="arrangementLengthInput" type="number" min="${MIN_BARS}" max="${MAX_BARS}" value="${arrangementState.length}" />
          </label>
          <div class="arrangement-snap">
            <select id="arrangementSnapSelect" title="Cuantización">
              <option value="1">Ajuste: 1 compás</option>
              <option value="0.5">Ajuste: 1/2</option>
              <option value="0.25" selected>Ajuste: 1/4</option>
              <option value="0.125">Ajuste: 1/8</option>
              <option value="0.0625">Ajuste: 1/16</option>
              <option value="0">Ajuste: libre</option>
            </select>
          </div>
          <div class="arrangement-zoom">
            <button id="arrangementZoomOutBtn" class="btn btn-small">−</button>
            <span id="arrangementZoomLevel">${Math.round(arrangementState.zoomLevel * 100)}%</span>
            <button id="arrangementZoomInBtn" class="btn btn-small">+</button>
          </div>
        </div>
      </div>
    `;
    arrangementContent.appendChild(toolbarElement);

    // Timeline container
    const timelineContainer = document.createElement("div");
    timelineContainer.className = "arrangement-timeline-container";
    timelineContainer.id = "arrangementTimelineContainer";

    // Ruler
    const rulerElement = document.createElement("div");
    rulerElement.className = "arrangement-ruler";
    rulerElement.id = "arrangementRuler";
    timelineContainer.appendChild(rulerElement);

    // Tracks container
    const tracksContainer = document.createElement("div");
    tracksContainer.className = "arrangement-tracks";
    tracksContainer.id = "arrangementTracks";
    timelineContainer.appendChild(tracksContainer);

    // Playhead
    const playheadElement = document.createElement("div");
    playheadElement.className = "arrangement-playhead";
    playheadElement.id = "arrangementPlayhead";
    timelineContainer.appendChild(playheadElement);

    // Loop region
    const loopRegionElement = document.createElement("div");
    loopRegionElement.className = "arrangement-loop-region";
    loopRegionElement.id = "arrangementLoopRegion";
    timelineContainer.appendChild(loopRegionElement);

    arrangementContent.appendChild(timelineContainer);

    // Herramientas avanzadas
    const advancedToolsElement = document.createElement("div");
    advancedToolsElement.className = "workspace-tools-section arrangement-advanced-tools";
    advancedToolsElement.innerHTML = `
      <p class="workspace-section-title" style="font-size: 0.7rem; color: var(--muted); margin: 8px 0 6px 0; padding-left: 4px;">Herramientas avanzadas</p>
      <div class="workspace-row" style="display: flex; flex-wrap: wrap; gap: 4px; padding: 0 4px 8px 4px;">
        <button class="btn btn-small btn-feature" onclick="safeCall(window.openFeaturePanel,'compingPanel')" title="Comping: elige la mejor toma de cada trozo">Tomas</button>
        <button class="btn btn-small btn-feature" onclick="safeCall(window.openFeaturePanel,'stepSeqProPanel')" title="Step Sequencer Pro">Secuenciador Pro</button>
        <button class="btn btn-small btn-feature" onclick="safeCall(window.openFeaturePanel,'scoreEditorPanel')" title="Editor de partitura">Partitura</button>
        <button class="btn btn-small btn-feature" onclick="safeCall(window.openFeaturePanel,'spectralEditorPanel')" title="Editor espectral">Espectral</button>
        <button class="btn btn-small btn-feature" onclick="safeCall(window.openFeaturePanel,'spatialAudioPanel')" title="Audio espacial 3D">Espacio 3D</button>
        <button class="btn btn-small btn-feature" onclick="safeCall(window.openFeaturePanel,'drumKitPanel')" title="Diseñador de kit de batería">Kit de batería</button>
        <button class="btn btn-small btn-feature" onclick="safeCall(window.showSongPresetsLibrary)" title="Plantillas de canción">Plantillas</button>
        <button class="btn btn-small btn-feature" onclick="safeCall(window.showDrummerAIModal)" title="Baterista automático">Baterista</button>
      </div>
    `;
    arrangementContent.appendChild(advancedToolsElement);

    // Eventos
    setupArrangementEvents();

    // Renderizar contenido
    safeCall(window.updateArrangementUI);

    // Resize handler
    if (!arrangementAdaptiveHeightResizeBound) {
      arrangementAdaptiveHeightResizeBound = true;
      window.addEventListener("resize", () => {
        if (!document.getElementById("arrangementTimelineContainer")) return;
        safeCall(window.updateArrangementAdaptiveHeight);
      });
    }
  }

  // ============================================
  // SETUP ARRANGEMENT EVENTS
  // ============================================

  function setupArrangementEvents() {
    // Los listeners se manejan en ArrangementControls.init()
    if (typeof window.ArrangementControls !== "undefined" && window.ArrangementControls.refresh) {
      window.ArrangementControls.refresh();
    }
  }

  // ============================================
  // UPDATE ARRANGEMENT ADAPTIVE HEIGHT
  // ============================================

  function updateArrangementAdaptiveHeight() {
    // CUERPO RESCATADO de la copia pisada (ui-main.js, auditoría 2026-07-08):
    // esta versión (la que gana por carga) asumía altura fija por pista y perdió
    // el manejo del dock COLAPSADO (dejaba altura clavada al colapsar) y la
    // medición REAL de offsetHeight (pistas con alturas variables).
    const timelineContainer = document.getElementById("arrangementTimelineContainer");
    const tracksContainer = document.getElementById("arrangementTracks");
    const dock = document.getElementById("arrangementDock");
    if (!timelineContainer || !tracksContainer) return;

    if (dock?.classList.contains("collapsed")) {
      timelineContainer.style.height = "";
      return;
    }

    const trackCount = tracksContainer.children.length;
    if (trackCount === 0) {
      timelineContainer.style.height = "150px";
      return;
    }

    let totalHeight = 0;
    for (const trackEl of tracksContainer.children) {
      totalHeight += trackEl.offsetHeight || 80;
    }

    const rulerHeight = 30;
    const scrollbarMargin = 20;
    const minHeight = 150;
    const maxHeight = Math.min(window.innerHeight * 0.6, 600);

    const targetHeight = Math.max(minHeight, Math.min(maxHeight, totalHeight + rulerHeight + scrollbarMargin));
    timelineContainer.style.height = `${targetHeight}px`;
  }

  // ============================================
  // RENDER ARRANGEMENT TIMELINE
  // ============================================

  function renderArrangementTimeline() {
    safeCall(window.updateArrangementRuler);
    safeCall(window.updateArrangementTracks);
  }

  // ============================================
  // EXPORTACION
  // ============================================

  const PanelSetupModule = {
    renderArrangementPanel,
    setupArrangementEvents,
    updateArrangementAdaptiveHeight,
    renderArrangementTimeline,
  };

  // Export interno
  window._arrangementPanelSetup = PanelSetupModule;

  // Exports publicos
  window.renderArrangementPanel = renderArrangementPanel;
  window.setupArrangementEvents = setupArrangementEvents;
  window.updateArrangementAdaptiveHeight = updateArrangementAdaptiveHeight;
  window.renderArrangementTimeline = renderArrangementTimeline;

  console.log('[ArrangementPanelSetup] Modulo cargado');

})();
