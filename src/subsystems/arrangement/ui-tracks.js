/**
 * ============================================================================
 * ARRANGEMENT UI TRACKS MODULE
 * Renderizado de tracks y clips, event delegation
 * ============================================================================
 */

(function() {
  'use strict';

  // Dependencias
  const getState = () => window._arrangementState || {};

  // ============================================
  // UPDATE ARRANGEMENT TRACKS
  // ============================================

  // SETUPS de pistas (baratos, ~2.6 ms): inicialización, sync de instrumentos y —
  // CRÍTICO para el audio — creación de los canales de mezcla del arrangement. Se
  // ejecutan SÍNCRONOS aunque el render DOM se difiera, para que el audio nunca
  // espere a un canal que aún no existe.
  function runArrangementSetups() {
    safeCall(window.ensureArrangementTracksInitialized);
    safeCall(window.syncArrangementTrackInstrumentState);
    safeCall(window.ensureMixerTracksForArrangement);
  }

  function updateArrangementTracksNow() {
    runArrangementSetups();
    renderArrangementTracksDOM();
  }

  // El render DOM PESADO (hasta 36 ms en full render): es lo que se difiere al rAF.
  function renderArrangementTracksDOM() {
    const tracksContainer = document.getElementById("arrangementTracks");
    if (!tracksContainer) return;

    const { arrangementState, ArrangementRenderCache, ClipSpatialIndex, getArrangementBarWidth } = getState();
    if (!arrangementState || !ArrangementRenderCache) return;
    // CON LA PORTADA ENCIMA NO SE PINTA (2026-10-26, «al cambiar de género hay parones»): el panel Pro está oculto
    // bajo Ravero (body.sm-active) y aun así se repintaba al arrancar y tras cada empalme, 50-240 ms pegados al
    // trabajo del cambio de género. Se apunta como pendiente de render COMPLETO y simple-mode lo pinta al salir.
    if (document.body && document.body.classList.contains("sm-active")) {
      ArrangementRenderCache.forceFullRender = true;
      return;
    }

    const barWidth = typeof getArrangementBarWidth === 'function' ? getArrangementBarWidth() : 60;
    const zoomChanged = ArrangementRenderCache.lastZoomLevel !== arrangementState.zoomLevel;
    ArrangementRenderCache.lastZoomLevel = arrangementState.zoomLevel;

    const currentTrackCount = arrangementState.tracks?.length || 0;
    const renderedTrackCount = tracksContainer.children.length;
    const tracksChanged = currentTrackCount !== renderedTrackCount;

    const needsFullRender = ArrangementRenderCache.forceFullRender ||
                            zoomChanged ||
                            tracksContainer.children.length === 0 ||
                            tracksChanged;

    if (needsFullRender) {
      tracksContainer.innerHTML = "";
      ArrangementRenderCache.clear();
      safeCall(window.invalidateTrackSliderCache);

      if (ClipSpatialIndex) ClipSpatialIndex.rebuild();

      const clipsByTrack = new Map();
      arrangementState.clips.forEach((clip) => {
        if (!clipsByTrack.has(clip.trackId)) clipsByTrack.set(clip.trackId, []);
        clipsByTrack.get(clip.trackId).push(clip);
      });

      arrangementState.tracks.forEach((track) => {
        const trackElement = createTrackElement(track, barWidth, clipsByTrack.get(track.id) || []);
        tracksContainer.appendChild(trackElement);
        ArrangementRenderCache.trackElements.set(track.id, trackElement);
      });

      setupArrangementEventDelegation(tracksContainer, barWidth);
      ArrangementRenderCache.forceFullRender = false;

    } else {
      updateArrangementTracksIncremental(barWidth);
    }

    if (needsFullRender) {
      safeCall(window.updateArrangementAdaptiveHeight);
    }
  }

  // ============================================
  // CREATE TRACK ELEMENT
  // ============================================

  function createTrackElement(track, barWidth, trackClips = []) {
    const { arrangementState, ArrangementRenderCache } = getState();
    if (!arrangementState) return document.createElement("div");

    const trackElement = document.createElement("div");
    trackElement.className = "arrangement-track";
    trackElement.dataset.trackId = track.id;
    trackElement.style.height = `${track.height}px`;

    const channelState = window.state?.channels?.[track.id] || {};
    const isMuted = channelState.muted || false;
    const isSoloed = channelState.solo || false;
    const isArmed = channelState.recordArmed || false;
    const volume = channelState.volume ?? 0.8;
    const pan = channelState.pan ?? 0;
    const trackColor = safeCall(window.getTrackTypeColor, track.id) || "#9affe4";

    // Las pistas fijas nacen con nombre inglés (Kick, Snare…) y así se guardan en los proyectos; aquí solo se
    // enseñan en castellano. Un nombre que el usuario haya cambiado se respeta (auditoría de interfaz 12-15).
    const NOMBRE_VISIBLE_DE_PISTA = { Kick: "Bombo", Snare: "Caja", HiHat: "Charles", Hihat: "Charles", Bass: "Bajo", Clap: "Palmas", Sawblade: "Sierra" };
    const nombreVisible = NOMBRE_VISIBLE_DE_PISTA[track.name] || track.name;
    const trackHeader = document.createElement("div");
    trackHeader.className = "arrangement-track-header";
    trackHeader.innerHTML = `
      <div class="track-color-bar" style="background: ${trackColor}"></div>
      <div class="track-info">
        <span class="arrangement-track-name" style="color: ${trackColor}" title="${nombreVisible}">${nombreVisible}</span>
        <div class="track-controls">
          <button class="track-btn track-play" data-track="${track.id}" title="Tocar solo esta pista">▶</button>
          <button class="track-btn track-mute ${isMuted ? 'active' : ''}" data-track="${track.id}" title="Silenciar">M</button>
          <button class="track-btn track-solo ${isSoloed ? 'active' : ''}" data-track="${track.id}" title="Solo: oír solo esta pista">S</button>
          <button class="track-btn track-record ${isArmed ? 'active' : ''}" data-track="${track.id}" title="Preparar para grabar">R</button>
        </div>
        <div class="track-sliders">
          <div class="track-slider-wrap" title="Volumen: ${Math.round(volume * 100)}%">
            <span class="slider-label">Vol</span>
            <input type="range" class="track-volume-slider" data-track="${track.id}" min="0" max="1" step="0.01" value="${volume}" />
          </div>
          <div class="track-slider-wrap" title="Panorama: ${pan > 0 ? 'derecha ' + Math.round(pan * 100) : pan < 0 ? 'izquierda ' + Math.round(-pan * 100) : 'centro'}">
            <span class="slider-label">Pan</span>
            <input type="range" class="track-pan-slider" data-track="${track.id}" min="-1" max="1" step="0.01" value="${pan}" />
          </div>
        </div>
        <div class="track-actions">
          <button class="track-btn track-fx" data-track="${track.id}" title="Efectos">🎛️</button>
          <button class="track-btn track-instrument" data-track="${track.id}" title="Instrumento">🎹</button>
          <button class="track-btn track-automation ${track.automationExpanded ? 'active' : ''}" data-track="${track.id}" title="Automatización">📈</button>
        </div>
      </div>
    `;
    trackElement.appendChild(trackHeader);
    safeCall(window.setupTrackHeaderEvents, trackHeader, track.id);

    const clipsArea = document.createElement("div");
    clipsArea.className = "arrangement-track-clips";
    clipsArea.dataset.trackId = track.id;
    clipsArea.style.width = `${arrangementState.length * barWidth}px`;
    ArrangementRenderCache.clipAreas.set(track.id, clipsArea);

    trackClips.forEach((clip) => {
      const clipElement = createClipElement(clip, barWidth);
      clipsArea.appendChild(clipElement);
      ArrangementRenderCache.clipElements.set(clip.id, clipElement);
    });

    trackElement.appendChild(clipsArea);

    // Automation lanes
    if (track.automationExpanded && typeof window.automationState !== 'undefined') {
      const trackAutomationLanes = window.automationState.lanes.filter(
        lane => lane.targetId === track.id && lane.visible
      );
      if (trackAutomationLanes.length > 0) {
        const automationContainer = document.createElement("div");
        automationContainer.className = "arrangement-track-automation";
        trackAutomationLanes.forEach((lane) => {
          const laneElement = safeCall(window.renderArrangementAutomationLane, lane, barWidth);
          if (laneElement) automationContainer.appendChild(laneElement);
        });
        trackElement.appendChild(automationContainer);
      }
    }

    return trackElement;
  }

  // ============================================
  // CREATE CLIP ELEMENT
  // ============================================

  function createClipElement(clip, barWidth) {
    const { arrangementState, ArrangementRenderCache } = getState();
    if (!arrangementState) return document.createElement("div");

    const clipElement = document.createElement("div");
    const isAudioClip = safeCall(window.isAudioArrangementClip, clip);
    const isSynthClip = clip.type === "synth";
    const clipTypeClass = isAudioClip ? 'audio-clip clip-audio' : (isSynthClip ? 'synth-clip clip-synth' : 'midi-clip clip-midi');

    const trackId = clip.trackId;
    const instrumentCategory = safeCall(window.inferClipInstrumentCategory, trackId, window.state?.channels?.[trackId]?.instrument) || "default";
    clip.instrumentCategory = clip.instrumentCategory || instrumentCategory;
    if (!isAudioClip && !isSynthClip) {
      clip.type = "midi";
    }

    const isSelected = clip.id === arrangementState.selectedClipId ||
                       (arrangementState.selectedClipIds && arrangementState.selectedClipIds.includes(clip.id));

    clipElement.className = `arrangement-clip ${clipTypeClass} instrument-${clip.instrumentCategory} ${isSelected ? "selected" : ""} ${clip.muted ? "muted" : ""} ${clip.frozen ? "frozen" : ""}`;
    clipElement.dataset.clipId = clip.id;
    clipElement.dataset.trackId = trackId;
    clipElement.dataset.clipHash = ArrangementRenderCache.getClipHash(clip);
    clipElement.style.left = `${clip.startBar * barWidth}px`;
    clipElement.style.width = `${clip.durationBars * barWidth - 2}px`;
    clipElement.style.backgroundColor = clip.color;
    clipElement.draggable = true;

    const patternName = safeCall(window.getPatternNameForClip, clip) || "";
    const clipContent = safeCall(window.renderClipContent, clip, patternName, barWidth) || "";
    clipElement.innerHTML = clipContent;

    const leftHandle = document.createElement("div");
    leftHandle.className = "clip-resize-handle clip-resize-handle-left";
    clipElement.appendChild(leftHandle);

    const rightHandle = document.createElement("div");
    rightHandle.className = "clip-resize-handle clip-resize-handle-right";
    clipElement.appendChild(rightHandle);

    return clipElement;
  }

  // ============================================
  // INCREMENTAL UPDATE
  // ============================================

  function updateArrangementTracksIncremental(barWidth) {
    const { arrangementState, ArrangementRenderCache } = getState();
    if (!arrangementState || !ArrangementRenderCache) return;

    const currentClipIds = new Set(arrangementState.clips.map(c => c.id));
    const cachedClipIds = new Set(ArrangementRenderCache.clipElements.keys());

    cachedClipIds.forEach(clipId => {
      if (!currentClipIds.has(clipId)) {
        const element = ArrangementRenderCache.clipElements.get(clipId);
        if (element && element.parentNode) {
          element.parentNode.removeChild(element);
        }
        ArrangementRenderCache.clipElements.delete(clipId);
      }
    });

    arrangementState.clips.forEach(clip => {
      const existingElement = ArrangementRenderCache.clipElements.get(clip.id);
      const currentHash = ArrangementRenderCache.getClipHash(clip);

      if (!existingElement) {
        const clipElement = createClipElement(clip, barWidth);
        const clipsArea = ArrangementRenderCache.clipAreas.get(clip.trackId);
        if (clipsArea) {
          clipsArea.appendChild(clipElement);
          ArrangementRenderCache.clipElements.set(clip.id, clipElement);
        }
      } else if (existingElement.dataset.clipHash !== currentHash) {
        updateClipElementProperties(existingElement, clip, barWidth);
        existingElement.dataset.clipHash = currentHash;
      } else {
        updateClipSelectionState(existingElement, clip);
      }
    });

    ArrangementRenderCache.clipAreas.forEach((area) => {
      area.style.width = `${arrangementState.length * barWidth}px`;
    });
  }

  // ============================================
  // UPDATE CLIP PROPERTIES
  // ============================================

  function updateClipElementProperties(element, clip, barWidth) {
    element.style.left = `${clip.startBar * barWidth}px`;
    element.style.width = `${clip.durationBars * barWidth - 2}px`;
    element.style.backgroundColor = clip.color;

    element.classList.toggle("muted", !!clip.muted);
    element.classList.toggle("frozen", !!clip.frozen);

    const patternName = safeCall(window.getPatternNameForClip, clip) || "";
    const newContent = safeCall(window.renderClipContent, clip, patternName, barWidth) || "";

    const handles = element.querySelectorAll('.clip-resize-handle');
    element.innerHTML = newContent;
    handles.forEach(h => element.appendChild(h.cloneNode(true)));
  }

  function updateClipSelectionState(element, clip) {
    const { arrangementState } = getState();
    if (!arrangementState) return;

    const isSelected = clip.id === arrangementState.selectedClipId ||
                       (arrangementState.selectedClipIds && arrangementState.selectedClipIds.includes(clip.id));
    element.classList.toggle("selected", isSelected);
  }

  // ============================================
  // EVENT DELEGATION
  // ============================================

  function setupArrangementEventDelegation(container, barWidth) {
    const { ArrangementRenderCache, getArrangementBarWidth } = getState();

    if (ArrangementRenderCache?.delegationSetup || container.dataset.delegationSetup === "true") return;
    container.dataset.delegationSetup = "true";

    container.addEventListener("click", (event) => {
      const clipElement = event.target.closest(".arrangement-clip");
      const clipsArea = event.target.closest(".arrangement-track-clips");

      if (clipElement) {
        event.stopPropagation();
        const clipId = clipElement.dataset.clipId;
        handleClipClick(clipId, event);
      } else if (clipsArea && event.target === clipsArea) {
        const trackId = clipsArea.dataset.trackId;
        const rect = clipsArea.getBoundingClientRect();
        const relativeX = event.clientX - rect.left;
        const currentBarWidth = typeof getArrangementBarWidth === 'function' ? getArrangementBarWidth() : 60;
        const clickedBar = Math.floor(relativeX / currentBarWidth);
        safeCall(window.addClipAtPosition, trackId, clickedBar);
      }
    });

    container.addEventListener("dblclick", (event) => {
      const clipElement = event.target.closest(".arrangement-clip");
      if (clipElement) {
        event.stopPropagation();
        const clipId = clipElement.dataset.clipId;
        const clip = safeCall(window.getClipById, clipId);
        if (clip) safeCall(window.openClipPatternEditor, clip);
      }
    });

    container.addEventListener("contextmenu", (event) => {
      const clipElement = event.target.closest(".arrangement-clip");
      if (clipElement) {
        event.preventDefault();
        const clipId = clipElement.dataset.clipId;
        safeCall(window.showClipContextMenu, clipId, event.clientX, event.clientY);
      }
    });

    container.addEventListener("dragstart", (event) => {
      const clipElement = event.target.closest(".arrangement-clip");
      if (clipElement) {
        event.dataTransfer.setData("text/plain", clipElement.dataset.clipId);
        event.dataTransfer.effectAllowed = "move";
      }
    });

    container.addEventListener("dragover", (event) => {
      const clipsArea = event.target.closest(".arrangement-track-clips");
      if (clipsArea) {
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
      }
    });

    container.addEventListener("drop", (event) => {
      const clipsArea = event.target.closest(".arrangement-track-clips");
      if (clipsArea) {
        event.preventDefault();
        const draggedClipId = event.dataTransfer.getData("text/plain");
        const trackId = clipsArea.dataset.trackId;
        const rect = clipsArea.getBoundingClientRect();
        const relativeX = event.clientX - rect.left;
        const currentBarWidth = typeof getArrangementBarWidth === 'function' ? getArrangementBarWidth() : 60;
        const targetBar = Math.floor(relativeX / currentBarWidth);
        safeCall(window.moveClip, draggedClipId, targetBar, trackId);
      }
    });

    container.addEventListener("mousedown", (event) => {
      const handle = event.target.closest(".clip-resize-handle");
      if (handle) {
        event.stopPropagation();
        event.preventDefault();
        const clipElement = handle.closest(".arrangement-clip");
        const clipId = clipElement.dataset.clipId;
        const side = handle.classList.contains("clip-resize-handle-left") ? "left" : "right";
        const currentBarWidth = typeof getArrangementBarWidth === 'function' ? getArrangementBarWidth() : 60;
        safeCall(window.startClipResize, clipId, side, event, currentBarWidth);
      }
    });

    if (ArrangementRenderCache) ArrangementRenderCache.delegationSetup = true;
  }

  function handleClipClick(clipId, event) {
    const ctrlKey = event.ctrlKey || event.metaKey;
    const shiftKey = event.shiftKey;
    const { arrangementState } = getState();

    if (ctrlKey) {
      safeCall(window.toggleClipInSelection, clipId);
    } else if (shiftKey && arrangementState?.selectedClipId) {
      safeCall(window.selectClipRange, arrangementState.selectedClipId, clipId);
    } else {
      safeCall(window.clearMultiSelection);
      safeCall(window.selectClip, clipId);
    }
  }

  // COALESCER por requestAnimationFrame: el re-render del arrangement (hasta 36 ms
  // cuando hace full render — innerHTML="" + recrear todo el DOM de pistas/clips)
  // se llamaba SÍNCRONO desde decenas de sitios, incluido el AutoDJ que añade clips
  // CADA COMPÁS → bloqueaba el thread de audio 30-130 ms = parones ("al cambiar de
  // género / al añadir clips se oye peor y acaba con parones"). Todos los callers son
  // safeCall(...) fire-and-forget (ninguno lee el DOM síncrono después), así que
  // agrupar N llamadas por frame en UN solo render es seguro y quita el trabajo del
  // hot path. El audio NO depende de este DOM.
  // = true (vuelve al render síncrono). Flush inmediato disponible para casos que lo
  // necesiten: updateArrangementTracksNow / window.flushArrangementTracks.
  let _renderRafPendiente = false;
  function updateArrangementTracks() {
    // Setups SÍNCRONOS (el audio puede depender de los canales de mezcla); el render
    // DOM pesado se agrupa en el próximo frame. Solo en la 1ª llamada de la ráfaga.
    if (_renderRafPendiente) return;
    runArrangementSetups();
    // Los setups (canales de mezcla) sí; el render DOM, no, bajo Ravero: la mesa no se ve (11-03).
    if (document.body && document.body.classList.contains('sm-active')) return;
    _renderRafPendiente = true;
    const raf = (typeof requestAnimationFrame === "function")
      ? requestAnimationFrame
      : (cb) => setTimeout(cb, 16);
    raf(() => {
      _renderRafPendiente = false;
      try { renderArrangementTracksDOM(); } catch (e) { window.RedDeFallos?.anotar(e, 'ui-tracks.js · updateArrangementTracks'); /* tolerar */ }
    });
  }

  // ============================================
  // EXPORTACION
  // ============================================

  const UITracksModule = {
    updateArrangementTracks,
    updateArrangementTracksNow,
    createTrackElement,
    createClipElement,
    updateArrangementTracksIncremental,
    updateClipElementProperties,
    updateClipSelectionState,
    setupArrangementEventDelegation,
    handleClipClick,
  };

  // Export interno
  window._arrangementUITracks = UITracksModule;

  // Exports publicos
  window.updateArrangementTracks = updateArrangementTracks;
  window.updateArrangementTracksNow = updateArrangementTracksNow;
  window.flushArrangementTracks = updateArrangementTracksNow; // alias semántico
  window.createTrackElement = createTrackElement;
  window.createClipElement = createClipElement;
  window.updateArrangementTracksIncremental = updateArrangementTracksIncremental;
  window.updateClipElementProperties = updateClipElementProperties;
  window.updateClipSelectionState = updateClipSelectionState;
  window.setupArrangementEventDelegation = setupArrangementEventDelegation;
  window.handleClipClick = handleClipClick;

  console.log('[ArrangementUITracks] Modulo cargado');

})();
