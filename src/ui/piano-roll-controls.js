/**
 * ============================================================================
 *  NEON GRID MIXER - Piano Roll Controls UI Module
 * ============================================================================
 *  Gestión centralizada de event listeners del Piano Roll.
 *
 *  Responsabilidades:
 *  - Tool Buttons (pencil, eraser, select, velocity)
 *  - Quantize/Snap Controls
 *  - Zoom Controls (X/Y)
 *  - Action Buttons (orientation, preview, transpose, etc.)
 *  - Scale/Root Selectors
 * ============================================================================
 */

(function() {
  'use strict';

  var listenerRegistry = new Map();
  var isInitialized = false;

  function registerListener(elementId, eventType, handler) {
    var element = document.getElementById(elementId);
    if (!element) return false;
    var registryKey = elementId + ':' + eventType;
    var existingEntry = listenerRegistry.get(registryKey);
    if (existingEntry) {
      existingEntry.element.removeEventListener(eventType, existingEntry.handler);
    }
    element.addEventListener(eventType, handler);
    listenerRegistry.set(registryKey, { element: element, eventType: eventType, handler: handler, elementId: elementId });
    return true;
  }

  function removeAllListeners() {
    listenerRegistry.forEach(function(entry) {
      if (entry.element) {
        entry.element.removeEventListener(entry.eventType, entry.handler);
      }
    });
    listenerRegistry.clear();
  }

  // ============================================
  // TOOL BUTTONS
  // ============================================

  function setupToolButtons() {
    registerListener('prToolPencil', 'click', function() { handleSetTool('pencil'); });
    registerListener('prToolEraser', 'click', function() { handleSetTool('eraser'); });
    registerListener('prToolSelect', 'click', function() { handleSetTool('select'); });
    registerListener('prToolVelocity', 'click', function() { handleSetTool('velocity'); });
  }

  function handleSetTool(tool) {
    if (typeof setTool === 'function') setTool(tool);
  }

  // ============================================
  // QUANTIZE & SNAP CONTROLS
  // ============================================

  function setupQuantizeControls() {
    registerListener('prQuantizeSelect', 'change', handleQuantizeChange);
    registerListener('prSnapToggle', 'click', handleSnapToggle);
  }

  function handleQuantizeChange(event) {
    if (typeof setQuantization === 'function') {
      setQuantization(event.target.value);
    }
  }

  function handleSnapToggle() {
    if (typeof pianoRollState !== 'undefined') {
      pianoRollState.snapEnabled = !pianoRollState.snapEnabled;
      if (typeof updatePianoRollControls === 'function') updatePianoRollControls();
    }
  }

  // ============================================
  // ZOOM CONTROLS
  // ============================================

  function setupZoomControls() {
    registerListener('prZoomXOut', 'click', function() { handleZoom(-0.1, 0); });
    registerListener('prZoomXIn', 'click', function() { handleZoom(0.1, 0); });
    registerListener('prZoomYOut', 'click', function() { handleZoom(0, -0.1); });
    registerListener('prZoomYIn', 'click', function() { handleZoom(0, 0.1); });
  }

  function handleZoom(deltaX, deltaY) {
    if (typeof pianoRollState === 'undefined' || typeof setPianoRollZoom !== 'function') return;
    setPianoRollZoom(pianoRollState.zoomX + deltaX, pianoRollState.zoomY + deltaY);
  }

  // ============================================
  // VENTANA VERTICAL (OCTAVAS)
  // ============================================
  // El grid solo dibuja las notas de la octava mostrada; sin estos controles, las
  // notas del bajo (31..40) y de los agudos (85..88) no había manera de verlas.

  function setupOctaveControls() {
    registerListener('prOctaveDown', 'click', function() { handleOctaveShift(-1); });
    registerListener('prOctaveUp', 'click', function() { handleOctaveShift(1); });
    registerListener('prOctaveFit', 'click', handleOctaveFit);
  }

  function handleOctaveShift(deltaOctaves) {
    if (typeof shiftPianoRollViewOctave === 'function') shiftPianoRollViewOctave(deltaOctaves);
  }

  function handleOctaveFit() {
    if (typeof refitPianoRollViewToCurrentClip === 'function') refitPianoRollViewToCurrentClip();
  }

  // ============================================
  // ACTION BUTTONS
  // ============================================

  function setupActionButtons() {
    registerListener('prOrientationToggle', 'click', handleOrientationToggle);
    registerListener('prPreviewBtn', 'click', handlePreview);
    registerListener('prManualLock', 'click', handleManualLockToggle);
    registerListener('prTransposeUp', 'click', function() { handleTranspose(1); });
    registerListener('prTransposeDown', 'click', function() { handleTranspose(-1); });
    registerListener('prQuantize', 'click', handleQuantizeNotes);
    registerListener('prHumanize', 'click', handleHumanizeNotes);
    registerListener('prDuplicate', 'click', handleDuplicateNotes);
    registerListener('prDelete', 'click', handleDeleteNotes);
  }

  function handleOrientationToggle() {
    if (typeof togglePianoRollOrientation === 'function') togglePianoRollOrientation();
  }

  function handlePreview() {
    if (typeof previewPianoRollSelection === 'function') previewPianoRollSelection();
  }

  // Candado de edición manual: sin él, el AutoDJ reescribe el clip en el siguiente
  // refresco y la edición se pierde.
  function handleManualLockToggle() {
    if (typeof toggleManualEditLockOnCurrentClip === 'function') toggleManualEditLockOnCurrentClip();
  }

  function handleTranspose(semitones) {
    if (typeof transposeSelectedNotes === 'function') transposeSelectedNotes(semitones);
  }

  function handleQuantizeNotes() {
    if (typeof quantizeSelectedNotes === 'function') quantizeSelectedNotes();
  }

  function handleHumanizeNotes() {
    if (typeof humanizeSelectedNotes === 'function') humanizeSelectedNotes();
  }

  function handleDuplicateNotes() {
    if (typeof duplicateSelectedNotes === 'function') duplicateSelectedNotes();
  }

  function handleDeleteNotes() {
    if (typeof deleteSelectedNotes === 'function') deleteSelectedNotes();
  }

  // ============================================
  // SCALE & ROOT SELECTORS
  // ============================================

  function setupScaleControls() {
    registerListener('prScaleSelect', 'change', handleScaleChange);
    registerListener('prRootSelect', 'change', handleRootChange);
  }

  function handleScaleChange(event) {
    if (typeof diatonicSessionState === 'undefined' || typeof setDiatonicSession !== 'function') return;
    var scaleValue = event.target.value;
    if (scaleValue === 'off') {
      setDiatonicSession(false);
    } else {
      setDiatonicSession(true, diatonicSessionState.rootNote, scaleValue);
    }
    if (typeof schedulePianoRollUiUpdate === 'function') schedulePianoRollUiUpdate();
  }

  function handleRootChange(event) {
    if (typeof diatonicSessionState === 'undefined' || typeof setDiatonicSession !== 'function') return;
    var rootValue = parseInt(event.target.value, 10);
    setDiatonicSession(diatonicSessionState.enabled, rootValue, diatonicSessionState.scale);
    if (typeof schedulePianoRollUiUpdate === 'function') schedulePianoRollUiUpdate();
  }

  // ============================================
  // API PÚBLICA
  // ============================================

  function init() {
    if (isInitialized) {
      console.warn('[PianoRollControls] Ya inicializado');
      return;
    }

    setupToolButtons();
    setupQuantizeControls();
    setupZoomControls();
    setupOctaveControls();
    setupActionButtons();
    setupScaleControls();

    isInitialized = true;
    console.log('[PianoRollControls] Inicializado con ' + listenerRegistry.size + ' listeners');
  }

  function destroy() {
    removeAllListeners();
    isInitialized = false;
    console.log('[PianoRollControls] Destruido');
  }

  function refresh() {
    destroy();
    init();
  }

  function getStats() {
    var stats = { isInitialized: isInitialized, listenerCount: listenerRegistry.size, listeners: [] };
    listenerRegistry.forEach(function(entry, key) {
      stats.listeners.push({
        key: key,
        eventType: entry.eventType,
        elementExists: !!(entry.element && entry.element.isConnected)
      });
    });
    return stats;
  }

  window.PianoRollControls = {
    init: init,
    destroy: destroy,
    refresh: refresh,
    getStats: getStats,
    registerListener: registerListener,
    removeAllListeners: removeAllListeners
  };

  console.log('[PianoRollControls] Módulo cargado');
})();
