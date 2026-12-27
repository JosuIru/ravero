/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║                  NEON GRID MIXER - Arrangement Renderer                   ║
 * ╠══════════════════════════════════════════════════════════════════════════╣
 * ║  Renderizado granular de clips para evitar recrear TODO el DOM.          ║
 * ║  Cache de barWidth y actualizaciones incrementales.                      ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */

(function () {
  "use strict";

  // ============================================
  // CONSTANTES
  // ============================================
  const RENDER_CONFIG = {
    defaultBarWidth: 60,
    minBarWidth: 20,
    maxBarWidth: 200,
    clipHeight: 40,
    trackHeaderWidth: 180,
    timelineHeight: 24,
    playheadWidth: 2,
  };

  // ============================================
  // ESTADO DEL RENDERER
  // ============================================
  const rendererState = {
    container: null,
    timelineViewport: null,
    timelineContainer: null,
    tracksContainer: null,
    clipsContainer: null,
    playheadElement: null,

    // Cache
    barWidth: RENDER_CONFIG.defaultBarWidth,
    zoomLevel: 1,
    scrollLeft: 0,
    visibleBarsStart: 0,
    visibleBarsEnd: 64,

    // Elementos DOM de clips
    clipElements: new Map(), // clipId → DOM element

    // Estado de tracks
    trackElements: new Map(), // trackId → DOM element

    initialized: false,
  };

  // ============================================
  // INICIALIZACIÓN
  // ============================================

  /**
   * Inicializa el renderer.
   * @param {HTMLElement} container - Contenedor principal del arrangement
   */
  function init(container) {
    if (rendererState.initialized) {
      console.warn("ArrangementRenderer already initialized");
      return;
    }

    rendererState.container = container;

    // Crear estructura del DOM
    createDomStructure();

    // Suscribirse a eventos del Hub
    if (typeof ArrangementHub !== "undefined") {
      ArrangementHub.on(ArrangementHub.EVENTS.CLIP_ADD, handleClipAdd);
      ArrangementHub.on(ArrangementHub.EVENTS.CLIP_REMOVE, handleClipRemove);
      ArrangementHub.on(ArrangementHub.EVENTS.CLIP_MOVE, handleClipMove);
      ArrangementHub.on(ArrangementHub.EVENTS.CLIP_RESIZE, handleClipResize);
      ArrangementHub.on(ArrangementHub.EVENTS.TICK, handleTick);
      ArrangementHub.on(ArrangementHub.EVENTS.SEEK, handleSeek);
    }

    // Escuchar scroll para renderizado virtual
    if (rendererState.timelineViewport) {
      rendererState.timelineViewport.addEventListener("scroll", handleScroll);
    }

    rendererState.initialized = true;
    console.log("ArrangementRenderer initialized");
  }

  /**
   * Destruye el renderer.
   */
  function destroy() {
    if (typeof ArrangementHub !== "undefined") {
      ArrangementHub.off(ArrangementHub.EVENTS.CLIP_ADD, handleClipAdd);
      ArrangementHub.off(ArrangementHub.EVENTS.CLIP_REMOVE, handleClipRemove);
      ArrangementHub.off(ArrangementHub.EVENTS.CLIP_MOVE, handleClipMove);
      ArrangementHub.off(ArrangementHub.EVENTS.CLIP_RESIZE, handleClipResize);
      ArrangementHub.off(ArrangementHub.EVENTS.TICK, handleTick);
      ArrangementHub.off(ArrangementHub.EVENTS.SEEK, handleSeek);
    }

    if (rendererState.timelineViewport) {
      rendererState.timelineViewport.removeEventListener("scroll", handleScroll);
    }

    rendererState.clipElements.clear();
    rendererState.trackElements.clear();
    rendererState.initialized = false;
  }

  // ============================================
  // ESTRUCTURA DOM
  // ============================================

  function createDomStructure() {
    if (!rendererState.container) return;

    // Limpiar contenedor
    rendererState.container.innerHTML = "";

    const viewport = document.createElement("div");
    viewport.className = "arrangement-timeline-container";
    rendererState.timelineViewport = viewport;

    // Timeline (regla de barras)
    const timeline = document.createElement("div");
    timeline.className = "arrangement-timeline arrangement-ruler";
    rendererState.timelineContainer = timeline;

    // Contenedor de tracks
    const tracks = document.createElement("div");
    tracks.className = "arrangement-tracks arrangement-tracks-container";
    rendererState.tracksContainer = tracks;

    // Contenedor de clips (capa sobre tracks)
    const clips = document.createElement("div");
    clips.className = "arrangement-clips-layer";
    rendererState.clipsContainer = clips;

    // Playhead
    const playhead = document.createElement("div");
    playhead.className = "arrangement-playhead";
    rendererState.playheadElement = playhead;

    // Agregar al contenedor
    viewport.appendChild(timeline);
    viewport.appendChild(tracks);
    viewport.appendChild(clips);
    viewport.appendChild(playhead);
    rendererState.container.appendChild(viewport);

    // Renderizar timeline inicial
    renderTimeline();
  }

  // ============================================
  // CACHE DE BARWIDTH
  // ============================================

  /**
   * Obtiene el ancho de barra actual (cacheado).
   * @returns {number}
   */
  function getBarWidth() {
    return rendererState.barWidth;
  }

  /**
   * Establece el nivel de zoom y recalcula barWidth.
   * @param {number} zoomLevel - Nivel de zoom (0.25 - 4.0)
   */
  function setZoom(zoomLevel) {
    const clampedZoom = Math.max(0.25, Math.min(4.0, zoomLevel));
    rendererState.zoomLevel = clampedZoom;
    rendererState.barWidth = RENDER_CONFIG.defaultBarWidth * clampedZoom;

    // Recalcular posiciones de todos los clips
    reRenderAllClips();
    renderTimeline();
  }

  // ============================================
  // RENDERIZADO DE TIMELINE
  // ============================================

  function renderTimeline() {
    if (!rendererState.timelineContainer) return;

    const container = rendererState.timelineContainer;
    const barWidth = rendererState.barWidth;

    // Obtener longitud del arrangement
    let arrangementLength = 64;
    if (typeof ArrangementHub !== "undefined") {
      const timeline = ArrangementHub.getTimeline();
      arrangementLength = timeline.length || 64;
    }

    // Calcular barras visibles
    const totalWidth = arrangementLength * barWidth;
    const contentWidth = totalWidth + RENDER_CONFIG.trackHeaderWidth;
    container.style.width = `${contentWidth}px`;
    if (rendererState.tracksContainer) {
      rendererState.tracksContainer.style.width = `${contentWidth}px`;
    }
    if (rendererState.clipsContainer) {
      rendererState.clipsContainer.style.width = `${contentWidth}px`;
    }

    // Generar marcadores de barra
    let html = "";
    for (let bar = 0; bar < arrangementLength; bar++) {
      const left = RENDER_CONFIG.trackHeaderWidth + bar * barWidth;
      const isMajor = bar % 4 === 0;
      const label = isMajor ? bar + 1 : "";

      html += `<div class="timeline-marker arrangement-ruler-mark ${isMajor ? "major" : ""}"
                    style="left: ${left}px; width: ${barWidth}px">
                 <span class="marker-label">${label}</span>
               </div>`;
    }

    container.innerHTML = html;
  }

  // ============================================
  // RENDERIZADO DE TRACKS
  // ============================================

  /**
   * Renderiza un track en el arrangement.
   * @param {Object} track - Datos del track
   */
  function renderTrack(track) {
    if (!rendererState.tracksContainer) return;

    // Verificar si ya existe
    let trackElement = rendererState.trackElements.get(track.id);

    if (!trackElement) {
      trackElement = document.createElement("div");
      trackElement.className = "arrangement-track";
      trackElement.dataset.trackId = track.id;
      rendererState.tracksContainer.appendChild(trackElement);
      rendererState.trackElements.set(track.id, trackElement);
    }

    const channelState = (typeof window !== "undefined" && window.state?.channels?.[track.id]) || {};
    const volume = Number.isFinite(Number(channelState.volume)) ? Number(channelState.volume) : 0.8;
    const pan = Number.isFinite(Number(channelState.pan)) ? Number(channelState.pan) : 0;
    const recordArmed = Boolean(channelState.recordArmed);

    // Actualizar contenido
    trackElement.innerHTML = `
      <div class="track-header arrangement-track-header" style="width: ${RENDER_CONFIG.trackHeaderWidth}px">
        <span class="track-name arrangement-track-name">${track.id}</span>
        <div class="track-controls">
          <button class="track-btn track-play"
                  data-action="play" data-track="${track.id}" title="Reproducir solo este track">▶</button>
          <button class="track-btn track-mute ${track.muted ? "active" : ""}"
                  data-action="mute" data-track="${track.id}">M</button>
          <button class="track-btn track-solo ${track.solo ? "active" : ""}"
                  data-action="solo" data-track="${track.id}">S</button>
          <button class="track-btn track-record ${recordArmed ? "active" : ""}"
                  data-action="record" data-track="${track.id}">R</button>
        </div>
        <div class="track-sliders">
          <div class="track-slider-wrap" title="Volumen">
            <span class="slider-label">Vol</span>
            <input type="range" class="track-volume-slider" data-track="${track.id}" min="0" max="1" step="0.01" value="${volume}">
          </div>
          <div class="track-slider-wrap" title="Pan">
            <span class="slider-label">Pan</span>
            <input type="range" class="track-pan-slider" data-track="${track.id}" min="-1" max="1" step="0.01" value="${pan}">
          </div>
        </div>
        <div class="track-actions">
          <button class="track-btn track-fx" data-action="fx" data-track="${track.id}" title="Efectos">FX</button>
          <button class="track-btn track-instrument" data-action="instrument" data-track="${track.id}" title="Instrumento">INST</button>
          <button class="track-btn track-automation" data-action="automation" data-track="${track.id}" title="Automation">AUTO</button>
        </div>
      </div>
      <div class="track-lanes arrangement-track-clips" data-track="${track.id}"></div>
    `;

    bindTrackHeaderEvents(trackElement, track.id);

    // Aplicar estilo visual si está muted/solo
    trackElement.classList.toggle("muted", track.muted);
    trackElement.classList.toggle("solo", track.solo);
  }

  function bindTrackHeaderEvents(trackElement, trackId) {
    const callIfAvailable = (fnName, ...args) => {
      const fn = (typeof window !== "undefined" && typeof window[fnName] === "function") ? window[fnName] : null;
      if (fn) fn(...args);
    };

    trackElement.querySelector(".track-play")?.addEventListener("click", (event) => {
      event.stopPropagation();
      callIfAvailable("playTrackSolo", trackId);
    });
    trackElement.querySelector(".track-mute")?.addEventListener("click", (event) => {
      event.stopPropagation();
      callIfAvailable("toggleTrackMute", trackId);
    });
    trackElement.querySelector(".track-solo")?.addEventListener("click", (event) => {
      event.stopPropagation();
      callIfAvailable("toggleTrackSolo", trackId);
    });
    trackElement.querySelector(".track-record")?.addEventListener("click", (event) => {
      event.stopPropagation();
      callIfAvailable("toggleTrackRecordArm", trackId);
    });
    trackElement.querySelector(".track-volume-slider")?.addEventListener("input", (event) => {
      event.stopPropagation();
      callIfAvailable("setTrackVolume", trackId, parseFloat(event.target.value));
    });
    trackElement.querySelector(".track-pan-slider")?.addEventListener("input", (event) => {
      event.stopPropagation();
      callIfAvailable("setTrackPan", trackId, parseFloat(event.target.value));
    });
    trackElement.querySelector(".track-fx")?.addEventListener("click", (event) => {
      event.stopPropagation();
      callIfAvailable("openTrackEffects", trackId);
    });
    trackElement.querySelector(".track-instrument")?.addEventListener("click", (event) => {
      event.stopPropagation();
      callIfAvailable("openTrackInstrument", trackId);
    });
    trackElement.querySelector(".track-automation")?.addEventListener("click", (event) => {
      event.stopPropagation();
      callIfAvailable("toggleTrackAutomation", trackId);
    });
  }

  /**
   * Elimina un track del render.
   * @param {string} trackId - ID del track
   */
  function removeTrack(trackId) {
    const trackElement = rendererState.trackElements.get(trackId);
    if (trackElement) {
      trackElement.remove();
      rendererState.trackElements.delete(trackId);
    }

    // Eliminar clips del track
    rendererState.clipElements.forEach((element, clipId) => {
      if (element.dataset.trackId === trackId) {
        element.remove();
        rendererState.clipElements.delete(clipId);
      }
    });
  }

  // ============================================
  // RENDERIZADO GRANULAR DE CLIPS
  // ============================================

  /**
   * Renderiza un clip individual.
   * @param {Object} clip - Datos del clip
   */
  function renderClip(clip, rowHeightOverride) {
    if (!rendererState.clipsContainer) return;

    const barWidth = rendererState.barWidth;

    // Calcular posición
    const left = RENDER_CONFIG.trackHeaderWidth + clip.startBar * barWidth;
    const width = clip.durationBars * barWidth;

    // Encontrar la posición vertical del track. getTrackRowHeight() lee layout
    // (getComputedStyle); cuando se renderizan muchos clips en bucle se pasa el
    // alto ya calculado para evitar leer layout intercalado con escrituras de
    // estilo (layout thrashing).
    const trackIndex = getTrackIndex(clip.trackId);
    const trackHeight = (typeof rowHeightOverride === "number" && rowHeightOverride > 0)
      ? rowHeightOverride
      : getTrackRowHeight();
    const clipHeight = Math.max(28, trackHeight - 8);
    const top = RENDER_CONFIG.timelineHeight + trackIndex * trackHeight + 4;

    // Verificar si ya existe el elemento
    let clipElement = rendererState.clipElements.get(clip.id);

    // Determinar tipo de clip (audio=azul, midi=verde)
    const clipType = clip.type || "midi";
    const instrumentCategory = String(clip.instrumentCategory || clip.trackId || "").toLowerCase();
    const clipTypeIcon = clipType === "audio"
      ? `<svg class="clip-icon-svg clip-icon-audio" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12c2-4 4 4 6 0s4-4 6 0 4 4 4 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`
      : `<svg class="clip-icon-svg clip-icon-midi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v11m0 0l3 3m-3-3l-3 3M9 20h6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    const clipTypeLabel = clipType === "audio" ? "Onda azul" : "Nota verde";
    const clipTypeHint = clipType === "audio"
      ? "Loop de audio (no cambia de instrumento)"
      : "Loop MIDI (SÍ cambia de instrumento)";
    // Usar getTrackInstrumentLabel si está disponible (para mostrar "Kick", "Snare", etc. en vez de "drums" genérico)
    let instrumentLabel;
    if (typeof window.getTrackInstrumentLabel === "function") {
      instrumentLabel = window.getTrackInstrumentLabel(clip.trackId);
    } else {
      // Fallback: lógica local que muestra nombre de track para drums
      const safeTrackId = String(clip.trackId || "").toLowerCase();
      if (/(kick|snare|hat|hihat|clap)/.test(safeTrackId) && !clip.instrument) {
        instrumentLabel = String(clip.trackId || "")
          .replace(/[-_]+/g, " ")
          .replace(/\b\w/g, (m) => m.toUpperCase());
      } else {
        instrumentLabel = String(clip.instrument || clip.instrumentCategory || clip.trackId || "Instrumento")
          .replace(/[-_]+/g, " ")
          .replace(/\b\w/g, (m) => m.toUpperCase());
      }
    }
    const instrumentIcon = getInstrumentIconSvg(instrumentCategory);

    if (!clipElement) {
      clipElement = document.createElement("div");
      clipElement.dataset.clipId = clip.id;
      clipElement.dataset.trackId = clip.trackId;

      // Agregar handles de resize
      clipElement.innerHTML = `
        <div class="clip-resize-handle left"></div>
        <div class="clip-content">
          <div class="clip-row-top">
            <span class="clip-name">${clip.name || "Clip"}</span>
            <span class="clip-kind-badge">${clipTypeIcon}<span>${clipTypeLabel}</span></span>
          </div>
          <div class="clip-row-bottom">
            <span class="clip-track-instrument">${instrumentIcon}<span>${instrumentLabel}</span></span>
          </div>
        </div>
        <div class="clip-resize-handle right"></div>
      `;

      rendererState.clipsContainer.appendChild(clipElement);
      rendererState.clipElements.set(clip.id, clipElement);
    }

    // Actualizar clases (tipo + instrumento)
    clipElement.className = `arrangement-clip clip-${clipType} instrument-${instrumentCategory}`;

    // Actualizar posición y tamaño
    clipElement.style.left = `${left}px`;
    clipElement.style.top = `${top}px`;
    clipElement.style.width = `${width}px`;
    clipElement.style.height = `${clipHeight}px`;
    clipElement.style.backgroundColor = clip.color || (clipType === "audio" ? "#00aaff" : "#00ff88");

    // Actualizar nombre y tipo
    const nameSpan = clipElement.querySelector(".clip-name");
    if (nameSpan) {
      nameSpan.textContent = clip.name || "Clip";
    }
    const typeIcon = clipElement.querySelector(".clip-type-icon");
    if (typeIcon) {
      typeIcon.innerHTML = clipTypeIcon;
      typeIcon.title = clipTypeHint;
    }
    const kindBadge = clipElement.querySelector(".clip-kind-badge");
    if (kindBadge) {
      kindBadge.innerHTML = `${clipTypeIcon}<span>${clipTypeLabel}</span>`;
      kindBadge.title = clipTypeHint;
    }
    const trackInstrumentSpan = clipElement.querySelector(".clip-track-instrument");
    if (trackInstrumentSpan) {
      trackInstrumentSpan.innerHTML = `${instrumentIcon}<span>${instrumentLabel}</span>`;
    }
  }

  /**
   * Elimina un clip del render.
   * @param {string} clipId - ID del clip
   */
  function removeClip(clipId) {
    const clipElement = rendererState.clipElements.get(clipId);
    if (clipElement) {
      clipElement.remove();
      rendererState.clipElements.delete(clipId);
    }
  }

  /**
   * Re-renderiza todos los clips (usado después de zoom).
   */
  function reRenderAllClips() {
    // Leer el alto de fila una sola vez para todo el lote (evita layout thrashing).
    const rowHeight = getTrackRowHeight();
    if (typeof ArrangementHub !== "undefined") {
      const state = ArrangementHub.getState();
      state.clips.forEach((clip) => renderClip(clip, rowHeight));
    } else if (typeof ClipIndex !== "undefined") {
      ClipIndex.getAll().forEach((clip) => renderClip(clip, rowHeight));
    }
  }

  /**
   * Renderiza todos los clips de un track específico.
   * @param {string} trackId - ID del track
   */
  function renderTrackClips(trackId) {
    if (typeof ArrangementHub !== "undefined") {
      const clips = ArrangementHub.getClipsForTrack(trackId);
      const rowHeight = getTrackRowHeight();
      clips.forEach((clip) => renderClip(clip, rowHeight));
    }
  }

  // ============================================
  // PLAYHEAD
  // ============================================

  function updatePlayhead(bar, step) {
    if (!rendererState.playheadElement) return;

    const barWidth = rendererState.barWidth;
    const stepWidth = barWidth / 16;
    const left = RENDER_CONFIG.trackHeaderWidth + bar * barWidth + step * stepWidth;

    rendererState.playheadElement.style.left = `${left}px`;
    rendererState.playheadElement.style.display = "block";
  }

  function hidePlayhead() {
    if (rendererState.playheadElement) {
      rendererState.playheadElement.style.display = "none";
    }
  }

  // ============================================
  // HANDLERS DE EVENTOS
  // ============================================

  function handleClipAdd(event) {
    renderClip(event.clip);
  }

  function handleClipRemove(event) {
    removeClip(event.clipId);
  }

  function handleClipMove(event) {
    if (typeof ArrangementHub !== "undefined") {
      const clip = ArrangementHub.getClip(event.clipId);
      if (clip) {
        renderClip(clip);
      }
    }
  }

  function handleClipResize(event) {
    if (typeof ArrangementHub !== "undefined") {
      const clip = ArrangementHub.getClip(event.clipId);
      if (clip) {
        renderClip(clip);
      }
    }
  }

  function handleTick(event) {
    updatePlayhead(event.bar, event.step);
  }

  function handleSeek(event) {
    updatePlayhead(event.to.bar, event.to.step);
  }

  function handleScroll(event) {
    rendererState.scrollLeft = event.target.scrollLeft;
    // Aquí se podría implementar renderizado virtual
  }

  // ============================================
  // UTILIDADES
  // ============================================

  function getTrackIndex(trackId) {
    // Priorizar orden real de tracks renderizados para evitar desajustes visuales.
    const trackOrder = getTrackOrder();
    const index = trackOrder.indexOf(trackId);
    return index >= 0 ? index : trackOrder.length;
  }

  function getInstrumentIconSvg(value = "") {
    if (/(kick|snare|hat|hihat|clap|drum|perc|conga|bongo|timpani|shaker|tambourine)/.test(value)) {
      return `<svg class="clip-icon-svg" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="M5 12h14" stroke="currentColor" stroke-width="2"/></svg>`;
    }
    if (/(bass|sub|808|guitar|nylon|acoustic|electric|metal|distortion|overdrive|gtr)/.test(value)) {
      return `<svg class="clip-icon-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5c3 0 4 3 4 6s-1 6-4 6-4-3-4-6 1-6 4-6zm10 3v8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
    }
    if (/(piano|keys|rhodes|organ|clav|accordion|synth)/.test(value)) {
      return `<svg class="clip-icon-svg" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 9v8M12 9v8M16 9v8" stroke="currentColor" stroke-width="2"/></svg>`;
    }
    if (/(string|violin|cello|viola)/.test(value)) {
      return `<svg class="clip-icon-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4c2 2 2 5 0 7-2-2-2-5 0-7zm0 7v9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="9" cy="20" r="1.4"/><circle cx="15" cy="20" r="1.4"/></svg>`;
    }
    if (/(brass|trumpet|trombone|sax|winds|flute)/.test(value)) {
      return `<svg class="clip-icon-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h10l4-3v6l-4-3H4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="19" cy="12" r="1.5"/></svg>`;
    }
    if (/(theremin)/.test(value)) {
      return `<svg class="clip-icon-svg" viewBox="0 0 24 24" aria-hidden="true"><circle cx="8" cy="16" r="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 16h8M14 6v12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
    }
    return `<svg class="clip-icon-svg" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" stroke-width="2"/></svg>`;
  }

  function getTrackOrder() {
    if (rendererState.trackElements.size > 0) {
      return Array.from(rendererState.trackElements.keys());
    }

    if (typeof TRACKS !== "undefined" && Array.isArray(TRACKS) && TRACKS.length > 0) {
      return [...TRACKS];
    }

    return ["kick", "snare", "hihat", "bass", "clap", "drums", "theremin", "sawblade"];
  }

  function getTrackRowHeight() {
    const baseHeight = 60;
    const fallback = RENDER_CONFIG.clipHeight;
    if (!rendererState.tracksContainer) return fallback;
    const raw = getComputedStyle(rendererState.tracksContainer)
      .getPropertyValue("--track-height-multiplier")
      .trim();
    const multiplier = Number(raw);
    if (!Number.isFinite(multiplier) || multiplier <= 0) return baseHeight;
    return baseHeight * multiplier;
  }

  /**
   * Convierte coordenadas de pixel a barras.
   * @param {number} pixelX - Coordenada X en pixels
   * @returns {number} Barra
   */
  function pixelToBar(pixelX) {
    const adjustedX = pixelX - RENDER_CONFIG.trackHeaderWidth;
    return adjustedX / rendererState.barWidth;
  }

  /**
   * Convierte barras a coordenadas de pixel.
   * @param {number} bar - Barra
   * @returns {number} Coordenada X en pixels
   */
  function barToPixel(bar) {
    return RENDER_CONFIG.trackHeaderWidth + bar * rendererState.barWidth;
  }

  /**
   * Obtiene el track ID en una coordenada Y.
   * @param {number} pixelY - Coordenada Y
   * @returns {string|null} Track ID
   */
  function pixelToTrack(pixelY) {
    const adjustedY = pixelY - RENDER_CONFIG.timelineHeight;
    const trackIndex = Math.floor(adjustedY / RENDER_CONFIG.clipHeight);
    const trackOrder = getTrackOrder();
    return trackOrder[trackIndex] || null;
  }

  // ============================================
  // EXPORTAR
  // ============================================
  const ArrangementRenderer = {
    init,
    destroy,

    // Renderizado
    renderTrack,
    removeTrack,
    renderClip,
    removeClip,
    renderTrackClips,
    reRenderAllClips,
    renderTimeline,

    // Zoom
    setZoom,
    getBarWidth,

    // Playhead
    updatePlayhead,
    hidePlayhead,

    // Utilidades
    pixelToBar,
    barToPixel,
    pixelToTrack,

    // Constantes
    CONFIG: RENDER_CONFIG,
  };

  if (typeof window !== "undefined") {
    window.ArrangementRenderer = ArrangementRenderer;
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = ArrangementRenderer;
  }
})();
