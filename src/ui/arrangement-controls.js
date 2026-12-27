/**
 * ============================================================================
 *  NEON GRID MIXER - Arrangement Controls UI Module
 * ============================================================================
 *  Gestión centralizada de event listeners del panel Arrangement.
 *
 *  Implementa un patrón de registro/cleanup para prevenir memory leaks
 *  cuando se re-renderizan los controles del arrangement.
 * ============================================================================
 */

(function() {
  'use strict';

  const listenerRegistry = new Map();
  let listenerIdCounter = 0;
  let isInitialized = false;

  function registerListener(elementId, eventType, handler, options) {
    const element = document.getElementById(elementId);
    if (!element) return false;
    const registryKey = elementId + ':' + eventType;
    const existingEntry = listenerRegistry.get(registryKey);
    if (existingEntry) {
      existingEntry.element.removeEventListener(eventType, existingEntry.handler, existingEntry.options);
    }
    element.addEventListener(eventType, handler, options);
    listenerRegistry.set(registryKey, { element, eventType, handler, options, elementId });
    return true;
  }

  function registerListenerOnElement(element, eventType, handler, options, uniqueKey) {
    if (!element) return false;
    const registryKey = uniqueKey || ('element_' + (++listenerIdCounter) + ':' + eventType);
    const existingEntry = listenerRegistry.get(registryKey);
    if (existingEntry) {
      existingEntry.element.removeEventListener(eventType, existingEntry.handler, existingEntry.options);
    }
    element.addEventListener(eventType, handler, options);
    listenerRegistry.set(registryKey, { element, eventType, handler, options, uniqueKey: registryKey });
    return true;
  }

  function removeAllListeners() {
    listenerRegistry.forEach(function(entry) {
      if (entry.element) {
        entry.element.removeEventListener(entry.eventType, entry.handler, entry.options);
      }
    });
    listenerRegistry.clear();
    listenerIdCounter = 0;
  }

  // HUB TRANSPORT CONTROLS
  function setupHubTransportControls() {
    registerListener('arrangementCollapseBtn', 'click', handleCollapseClick);
    registerListener('hubPlayBtn', 'click', handleHubPlay);
    registerListener('hubStopBtn', 'click', handleHubStop);
    registerListener('hubRecordBtn', 'click', handleHubRecord);
    registerListener('hubBpmInput', 'input', handleHubBpm);
    // 'hubAutoDjToggle' no existe en index.html (2026-08-17): el toggle real del
    // AutoDJ es #autoComposerToggleBtn. Listener retirado con su handler.
  }

  function handleCollapseClick(e) {
    if (e) e.stopPropagation();
    var dock = document.getElementById('arrangementDock');
    if (!dock) return;
    dock.classList.toggle('collapsed');
    var collapsed = dock.classList.contains('collapsed');
    localStorage.setItem('arrangementDockCollapsed', collapsed ? 'true' : 'false');
    localStorage.setItem('arrangementCollapsed', collapsed ? 'true' : 'false');
    console.log('[ArrangementControls] Dock collapsed:', collapsed);
  }

  function handleHubPlay() {
    var hubPlayBtn = document.getElementById('hubPlayBtn');
    if (typeof state === 'undefined') return;
    if (state.playing) {
      if (typeof stop === 'function') stop();
      if (hubPlayBtn) hubPlayBtn.classList.remove('playing');
    } else {
      if (typeof start === 'function') start();
      if (hubPlayBtn) hubPlayBtn.classList.add('playing');
    }
  }

  function handleHubStop() {
    if (typeof stop === 'function') stop();
    var btn = document.getElementById('hubPlayBtn');
    if (btn) btn.classList.remove('playing');
  }

  function handleHubRecord() {
    if (typeof toggleRecording !== 'function' || typeof state === 'undefined') return;
    toggleRecording();
    var btn = document.getElementById('hubRecordBtn');
    if (btn) btn.classList.toggle('recording', state.isRecording);
  }

  function handleHubBpm(event) {
    if (typeof state === 'undefined') return;
    var bpm = parseInt(event.target.value, 10);
    if (bpm >= 60 && bpm <= 200) {
      // FIX dead-call: updateBPM nunca existió; applyBpm es la ruta real.
      if (typeof applyBpm === 'function') applyBpm(bpm);
      else state.bpm = bpm;
      document.querySelectorAll('#bpmSlider, #dockBpmInput').forEach(function(input) {
        if (input !== event.target) input.value = bpm;
      });
    }
  }

  // JSON INPUT CONTROLS
  function setupJsonInputControls() {
    registerListener('hubJsonInputToggle', 'click', handleJsonToggle);
    registerListener('jsonInputCloseBtn', 'click', handleJsonClose);
    registerListener('jsonInputExecuteBtn', 'click', handleJsonExecute);
    registerListener('jsonInputClearBtn', 'click', handleJsonClear);
    registerListener('jsonInputArea', 'keydown', handleJsonKeydown);
  }

  function handleJsonToggle() {
    var panel = document.getElementById('jsonInputPanel');
    var toggle = document.getElementById('hubJsonInputToggle');
    var area = document.getElementById('jsonInputArea');
    if (!panel) return;
    var isHidden = panel.hidden;
    panel.hidden = !isHidden;
    if (toggle) toggle.classList.toggle('active', isHidden);
    if (isHidden && area) area.focus();
  }

  function handleJsonClose() {
    var panel = document.getElementById('jsonInputPanel');
    var toggle = document.getElementById('hubJsonInputToggle');
    if (panel) panel.hidden = true;
    if (toggle) toggle.classList.remove('active');
  }

  function handleJsonExecute() {
    var area = document.getElementById('jsonInputArea');
    var status = document.getElementById('jsonInputStatus');
    var jsonText = area && area.value ? area.value.trim() : '';
    if (!jsonText) {
      if (status) {
        status.textContent = 'No hay JSON para ejecutar';
        status.className = 'json-input-status error';
      }
      return;
    }
    try {
      var actions = JSON.parse(jsonText);
      if (!Array.isArray(actions)) throw new Error('El JSON debe ser un array');
      if (typeof window.executeAIMusicActions === 'function') {
        window.executeAIMusicActions(actions);
        if (status) {
          status.textContent = actions.length + ' acciones ejecutadas';
          status.className = 'json-input-status success';
        }
      }
    } catch (err) {
      if (status) {
        status.textContent = 'Error: ' + err.message;
        status.className = 'json-input-status error';
      }
    }
  }

  function handleJsonClear() {
    var area = document.getElementById('jsonInputArea');
    var status = document.getElementById('jsonInputStatus');
    if (area) area.value = '';
    if (status) { status.textContent = ''; status.className = 'json-input-status'; }
  }

  function handleJsonKeydown(event) {
    if (event.ctrlKey && event.key === 'Enter') {
      event.preventDefault();
      var btn = document.getElementById('jsonInputExecuteBtn');
      if (btn) btn.click();
    }
  }

  // ARRANGEMENT PANEL CONTROLS
  function setupArrangementPanelControls() {
    // 'arrangementToggleBtn' NO se registra aquí (2026-08-17): workspace-controls.js
    // ya le cablea toggleArrangement(), que además sincroniza transporte, botón y
    // etiqueta. Los registros de cada fichero NO se deduplican entre sí (cada IIFE
    // tiene su propio listenerRegistry), así que un click ejecutaba los dos: el de
    // aquí llamaba a toggleArrangementMode() SIN argumento y deshacía el toggle
    // explícito del otro → el botón no hacía nada o dejaba el estado incoherente.
    registerListener('arrangementLengthInput', 'change', handleLengthChange);
    registerListener('arrangementLoopBtn', 'click', handleLoopToggle);
    registerListener('loopStartInput', 'change', handleLoopStartChange);
    registerListener('loopStartInput', 'wheel', preventWheelChange, { passive: true });
    registerListener('loopEndInput', 'change', handleLoopEndChange);
    registerListener('loopEndInput', 'wheel', preventWheelChange, { passive: true });
    registerListener('arrangementPunchBtn', 'click', handlePunchToggle);
    registerListener('punchInInput', 'change', handlePunchInChange);
    registerListener('punchInInput', 'wheel', preventWheelChange, { passive: true });
    registerListener('punchOutInput', 'change', handlePunchOutChange);
    registerListener('punchOutInput', 'wheel', preventWheelChange, { passive: true });
    registerListener('arrangementZoomInBtn', 'click', handleZoomIn);
    registerListener('arrangementZoomOutBtn', 'click', handleZoomOut);
    registerListener('arrangementSnapSelect', 'change', handleSnapChange);
  }

  function handleLengthChange(event) {
    if (typeof setArrangementLength !== 'function') return;
    var defaultBars = typeof window.ARRANGEMENT_DEFAULT_BARS !== 'undefined' ? window.ARRANGEMENT_DEFAULT_BARS : 64;
    setArrangementLength(parseInt(event.target.value, 10) || defaultBars);
  }

  function handleLoopToggle() {
    if (typeof setArrangementLoop !== 'function' || typeof arrangementState === 'undefined') return;
    setArrangementLoop(arrangementState.loopStart, arrangementState.loopEnd, !arrangementState.loopEnabled);
  }

  function handleLoopStartChange(event) {
    if (typeof setArrangementLoop !== 'function' || typeof arrangementState === 'undefined') return;
    setArrangementLoop(parseInt(event.target.value, 10) - 1, arrangementState.loopEnd, arrangementState.loopEnabled);
  }

  function handleLoopEndChange(event) {
    if (typeof setArrangementLoop !== 'function' || typeof arrangementState === 'undefined') return;
    setArrangementLoop(arrangementState.loopStart, parseInt(event.target.value, 10), arrangementState.loopEnabled);
  }

  function handlePunchToggle() {
    if (typeof togglePunchInOut === 'function') togglePunchInOut();
  }

  function handlePunchInChange(event) {
    if (typeof setPunchRange !== 'function' || typeof punchInOutState === 'undefined') return;
    setPunchRange(parseInt(event.target.value, 10) - 1, punchInOutState.punchOut);
  }

  function handlePunchOutChange(event) {
    if (typeof setPunchRange !== 'function' || typeof punchInOutState === 'undefined') return;
    setPunchRange(punchInOutState.punchIn, parseInt(event.target.value, 10));
  }

  function preventWheelChange(event) { event.target.blur(); }

  function handleZoomIn() {
    if (typeof setArrangementZoom !== 'function' || typeof arrangementState === 'undefined') return;
    setArrangementZoom(arrangementState.zoomLevel * 1.25);
  }

  function handleZoomOut() {
    if (typeof setArrangementZoom !== 'function' || typeof arrangementState === 'undefined') return;
    setArrangementZoom(arrangementState.zoomLevel / 1.25);
  }

  function handleSnapChange(event) {
    if (typeof arrangementState === 'undefined') return;
    arrangementState.snapValue = parseFloat(event.target.value);
  }

  // TRANSPORT & ADD BUTTONS
  function setupTransportAndAddButtons() {
    registerListener('arrangementPlayBtn', 'click', handleArrangementPlay);
    registerListener('arrangementStopBtn', 'click', handleArrangementStop);
    registerListener('arrangementRecordBtn', 'click', handleArrangementRecord);
    registerListener('arrangementAddClipBtn', 'click', handleAddClip);
    registerListener('arrangementAddMarkerBtn', 'click', handleAddMarker);
    registerListener('arrangementAddTrackBtn', 'click', handleAddTrack);
    registerListener('arrangementAddAudioBtn', 'click', handleAddAudio);
    registerListener('arrangementAddDrummerBtn', 'click', handleAddDrummer);
  }

  function handleArrangementPlay() {
    if (typeof arrangementState !== 'undefined' && !arrangementState.enabled) {
      if (typeof toggleArrangementMode === 'function') toggleArrangementMode(true);
    }
    if (typeof togglePlay === 'function') togglePlay();
    var playBtn = document.getElementById('arrangementPlayBtn');
    if (playBtn && typeof state !== 'undefined') {
      playBtn.textContent = state.playing ? '⏸' : '▶';
      playBtn.classList.toggle('active', state.playing);
    }
  }

  function handleArrangementStop() {
    if (typeof state !== 'undefined' && state.playing && typeof togglePlay === 'function') togglePlay();
    if (typeof seekToBar === 'function') seekToBar(0);
    var playBtn = document.getElementById('arrangementPlayBtn');
    if (playBtn) { playBtn.textContent = '▶'; playBtn.classList.remove('active'); }
  }

  // 2026-08-17: era un handler VACÍO (el botón no hacía nada, sin aviso siquiera)
  // porque buscaba un `toggleRecordingMode` que nunca existió. La grabación real es
  // `toggleRecording`, la misma que ya usa el botón de grabar del hub aquí al lado.
  function handleArrangementRecord() {
    if (typeof toggleRecording !== 'function' || typeof state === 'undefined') return;
    toggleRecording();
    var btn = document.getElementById('arrangementRecordBtn');
    if (btn) btn.classList.toggle('recording', Boolean(state.isRecording));
  }

  function handleAddClip() {
    if (typeof addClip !== 'function' || typeof TRACKS === 'undefined') return;
    var trackId = TRACKS[0];
    var bar = typeof arrangementState !== 'undefined' ? (arrangementState.currentBar || 0) : 0;
    var patternId = typeof state !== 'undefined' ? (state.selectedPatternIndex && state.selectedPatternIndex[trackId] || 0) : 0;
    addClip(trackId, patternId, bar, 4);
  }

  function handleAddMarker() {
    if (typeof addMarker !== 'function' || typeof arrangementState === 'undefined') return;
    var bar = arrangementState.currentBar || 0;
    var types = ['intro', 'verse', 'chorus', 'drop', 'bridge', 'outro'];
    var nextType = types[arrangementState.markers.length % types.length];
    addMarker(bar, nextType.charAt(0).toUpperCase() + nextType.slice(1), nextType);
  }

  function handleAddTrack() { /* showAddTrackModal nunca existió y #arrangementAddTrackBtn no está en el DOM: ruta doblemente muerta */ }
  function handleAddAudio() { if (typeof showAddAudioModal === 'function') showAddAudioModal(); }
  function handleAddDrummer() { if (typeof showDrummerAIModal === 'function') showDrummerAIModal(); }

  // RULER CONTROLS
  function setupRulerControls() {
    var ruler = document.getElementById('arrangementRuler');
    if (!ruler) return;
    registerListenerOnElement(ruler, 'click', handleRulerClick, undefined, 'ruler:click');
    registerListenerOnElement(ruler, 'dblclick', handleRulerDblClick, undefined, 'ruler:dblclick');
  }

  function handleRulerClick(event) {
    var markerEl = event.target.closest('.arrangement-marker');
    if (markerEl) {
      event.stopPropagation();
      if (typeof showMarkerEditModal === 'function') {
        showMarkerEditModal(markerEl.dataset.markerId, parseInt(markerEl.dataset.bar, 10));
      }
      return;
    }
    var ruler = document.getElementById('arrangementRuler');
    if (!ruler) return;
    var rect = ruler.getBoundingClientRect();
    var headerOffset = 0; // (getArrangementPlayheadHeaderOffset nunca existió; siempre era 0)
    var relativeX = Math.max(0, event.clientX - rect.left - headerOffset);
    var barWidth = typeof getArrangementBarWidth === 'function' ? getArrangementBarWidth() : 40;
    var clickedBar = Math.max(0, Math.floor(relativeX / barWidth));
    if (typeof seekToBar === 'function') seekToBar(clickedBar);
  }

  function handleRulerDblClick(event) {
    var markerEl = event.target.closest('.arrangement-marker');
    if (markerEl && typeof arrangementState !== 'undefined') {
      event.stopPropagation();
      var marker = arrangementState.markers.find(function(m) { return m.id === markerEl.dataset.markerId; });
      if (marker && confirm('¿Eliminar marcador "' + marker.name + '"?')) {
        if (typeof removeMarker === 'function') removeMarker(markerEl.dataset.markerId);
      }
    }
  }

  // TRACKS CONTAINER
  function setupTracksContainerControls() {
    var container = document.getElementById('arrangementTracks');
    if (!container) return;
    registerListenerOnElement(container, 'dblclick', handleTracksDblClick, undefined, 'tracks:dblclick');
    registerListenerOnElement(container, 'dragover', handleTracksDragOver, undefined, 'tracks:dragover');
    registerListenerOnElement(container, 'dragleave', handleTracksDragLeave, undefined, 'tracks:dragleave');
    registerListenerOnElement(container, 'drop', handleTracksDrop, undefined, 'tracks:drop');
  }

  function handleTracksDblClick(event) {
    var trackEl = event.target.closest('.arrangement-track');
    if (!trackEl) return;
    var trackId = trackEl.dataset.trackId;
    var clipsEl = trackEl.querySelector('.arrangement-track-clips');
    if (!clipsEl) return;
    var rect = clipsEl.getBoundingClientRect();
    var relativeX = event.clientX - rect.left;
    var barWidth = typeof getArrangementBarWidth === 'function' ? getArrangementBarWidth() : 40;
    var clickedBar = Math.floor(relativeX / barWidth);
    var patternId = typeof state !== 'undefined' && state.selectedPatternIndex ? (state.selectedPatternIndex[trackId] || 0) : 0;
    if (typeof addClip === 'function') addClip(trackId, patternId, clickedBar, 2);
  }

  // Track actualmente resaltado como objetivo de drop. dragover se dispara a
  // alta frecuencia; rastrear el objetivo evita el querySelectorAll + limpieza
  // de todos los tracks en cada evento (solo se togglea la clase al cambiar).
  var arrangementDropTargetEl = null;

  function handleTracksDragOver(event) {
    if (!event.dataTransfer.types.includes('loopid')) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    var trackEl = event.target.closest('.arrangement-track');
    if (trackEl === arrangementDropTargetEl) return;
    if (arrangementDropTargetEl) arrangementDropTargetEl.classList.remove('drop-target');
    if (trackEl) trackEl.classList.add('drop-target');
    arrangementDropTargetEl = trackEl;
  }

  function handleTracksDragLeave(event) {
    var trackEl = event.target.closest('.arrangement-track');
    if (trackEl) trackEl.classList.remove('drop-target');
    if (trackEl === arrangementDropTargetEl) arrangementDropTargetEl = null;
  }

  function handleTracksDrop(event) {
    var loopId = event.dataTransfer.getData('loopId');
    if (!loopId) return;
    event.preventDefault();
    var container = document.getElementById('arrangementTracks');
    if (container) container.querySelectorAll('.arrangement-track').forEach(function(t) { t.classList.remove('drop-target'); });
    arrangementDropTargetEl = null;
    var trackEl = event.target.closest('.arrangement-track');
    if (!trackEl) return;
    var clipsArea = trackEl.querySelector('.arrangement-track-clips');
    if (!clipsArea) return;
    var rect = clipsArea.getBoundingClientRect();
    var barWidth = typeof getArrangementBarWidth === 'function' ? getArrangementBarWidth() : 40;
    var targetBar = Math.floor((event.clientX - rect.left) / barWidth);
    if (typeof addLoopToArrangementAtPosition === 'function') {
      addLoopToArrangementAtPosition(loopId, trackEl.dataset.trackId, targetBar);
    }
  }

  // API PÚBLICA
  function init() {
    if (isInitialized) { console.warn('[ArrangementControls] Ya inicializado'); return; }
    setupHubTransportControls();
    setupJsonInputControls();
    setupArrangementPanelControls();
    setupTransportAndAddButtons();
    setupRulerControls();
    setupTracksContainerControls();
    isInitialized = true;
    console.log('[ArrangementControls] Inicializado con ' + listenerRegistry.size + ' listeners');
  }

  function destroy() {
    removeAllListeners();
    isInitialized = false;
    console.log('[ArrangementControls] Destruido');
  }

  function refresh() { destroy(); init(); }

  function getStats() {
    var stats = { isInitialized: isInitialized, listenerCount: listenerRegistry.size, listeners: [] };
    listenerRegistry.forEach(function(entry, key) {
      stats.listeners.push({ key: key, eventType: entry.eventType, elementExists: !!(entry.element && entry.element.isConnected) });
    });
    return stats;
  }

  window.ArrangementControls = {
    init: init, destroy: destroy, refresh: refresh, getStats: getStats,
    registerListener: registerListener, registerListenerOnElement: registerListenerOnElement, removeAllListeners: removeAllListeners
  };

  console.log('[ArrangementControls] Módulo cargado');
})();
