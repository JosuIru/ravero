/**
 * ============================================================================
 * ARRANGEMENT SUBSYSTEM - INDEX
 * Punto de entrada que carga y coordina todos los modulos del arrangement
 * ============================================================================
 *
 * Modulos incluidos (30 total):
 * - state.js             Estado, constantes, caches
 * - utils.js             Utilidades, colores, categorias
 * - clips-core.js        CRUD de clips
 * - clips-selection.js   Seleccion multiple, clipboard
 * - clips-operations.js  Fade, transpose, quantize
 * - transport.js         Loop, punch, playhead
 * - diagnostics.js       Debug y reparacion
 * - clip-previews.js     Renderizado de previews
 * - ui-tracks.js         Renderizado de tracks/clips
 * - ui-main.js           Panel principal UI
 * - context-menu.js      Menu contextual
 * - tracks-manager.js    Gestion de tracks
 * - modal-instruments.js Modal de instrumentos
 * - modal-effects.js     Modal de efectos
 * - storage.js           Persistencia localStorage
 * - markers.js           Marcadores de seccion
 * - drummer-ai.js        Generador de patrones AI
 * - audio-import.js      Grabacion e importacion audio
 * - song-presets.js      Biblioteca de presets
 * - clips-editing.js     Edicion avanzada de clips
 * - modal-audio.js       Modal anadir audio
 * - instrument-sync.js   Sincronizacion instrumentos
 * - mixer-sync.js        Sincronizacion live del mixer
 * - helpers.js           Funciones auxiliares e iconos
 * - track-controls.js    Control de tracks (mute/solo/etc)
 * - keyboard-shortcuts.js Atajos de teclado
 * - audio-preview.js     Preview de audio
 * - clip-queries.js      Consultas y filtros de clips
 * - panel-setup.js       Setup del panel de arrangement
 * - init.js              Inicializacion del arrangement
 *
 * USO:
 * Este archivo debe cargarse DESPUES de los modulos individuales
 * para verificar que todo esta correctamente inicializado.
 */

(function() {
  'use strict';

  // Verificar que los modulos estan cargados
  const modules = {
    state: window._arrangementState,
    utils: window._arrangementUtils,
    clipsCore: window._arrangementClipsCore,
    clipsSelection: window._arrangementClipsSelection,
    clipsOperations: window._arrangementClipsOperations,
    transport: window._arrangementTransport,
    diagnostics: window._arrangementDiagnostics,
    clipPreviews: window._arrangementClipPreviews,
    uiTracks: window._arrangementUITracks,
    uiMain: window._arrangementUIMain,
    contextMenu: window._arrangementContextMenu,
    tracksManager: window._arrangementTracksManager,
    modalInstruments: window._arrangementModalInstruments,
    modalEffects: window._arrangementModalEffects,
    storage: window._arrangementStorage,
    markers: window._arrangementMarkers,
    drummerAI: window._arrangementDrummerAI,
    audioImport: window._arrangementAudioImport,
    songPresets: window._arrangementSongPresets,
    clipsEditing: window._arrangementClipsEditing,
    modalAudio: window._arrangementModalAudio,
    instrumentSync: window._arrangementInstrumentSync,
    mixerSync: window._arrangementMixerSync,
    helpers: window._arrangementHelpers,
    trackControls: window._arrangementTrackControls,
    keyboardShortcuts: window._arrangementKeyboardShortcuts,
    audioPreview: window._arrangementAudioPreview,
    clipQueries: window._arrangementClipQueries,
    panelSetup: window._arrangementPanelSetup,
    init: window._arrangementInit,
  };

  const loadedModules = Object.entries(modules)
    .filter(([name, mod]) => mod)
    .map(([name]) => name);

  const missingModules = Object.entries(modules)
    .filter(([name, mod]) => !mod)
    .map(([name]) => name);

  if (missingModules.length > 0) {
    console.warn(`[ArrangementIndex] Modulos faltantes: ${missingModules.join(', ')}`);
  }

  // API unificada del arrangement (para uso interno)
  const ArrangementAPI = {
    // Modulos
    ...modules,

    // Estado
    get state() { return modules.state?.arrangementState; },
    get punchState() { return modules.state?.punchInOutState; },

    // Constantes
    get STORAGE_KEY() { return modules.state?.ARRANGEMENT_STORAGE_KEY; },
    get CLIP_COLORS() { return modules.state?.ARRANGEMENT_CLIP_COLORS; },
    get DEFAULT_BARS() { return modules.state?.ARRANGEMENT_DEFAULT_BARS; },
    get MIN_BARS() { return modules.state?.ARRANGEMENT_MIN_BARS; },
    get MAX_BARS() { return modules.state?.ARRANGEMENT_MAX_BARS; },
    get MARKER_TYPES() { return modules.state?.ARRANGEMENT_MARKER_TYPES; },

    // Clips CRUD
    createClip: modules.clipsCore?.createArrangementClip,
    addClip: modules.clipsCore?.addClip,
    removeClip: modules.clipsCore?.removeClip,
    moveClip: modules.clipsCore?.moveClip,
    resizeClip: modules.clipsCore?.resizeClip,
    duplicateClip: modules.clipsCore?.duplicateClip,
    getClipById: modules.clipsCore?.getClipById,

    // Clipboard
    copyClip: modules.clipsCore?.copySelectedClip,
    pasteClip: modules.clipsCore?.pasteClip,
    cutClip: modules.clipsCore?.cutSelectedClip,

    // Diagnostics
    diagnose: modules.diagnostics?.diagnoseAndRepairArrangement,
    debugState: modules.diagnostics?.debugArrangementState,
    repairSilent: modules.diagnostics?.repairSilentAutoDjClips,

    // Previews
    renderClipContent: modules.clipPreviews?.renderClipContent,
    getPatternName: modules.clipPreviews?.getPatternNameForClip,

    // Selection
    selectClip: modules.clipsSelection?.selectClip,
    getSelectedClips: modules.clipsSelection?.getSelectedClips,
    deleteSelectedClips: modules.clipsSelection?.deleteSelectedClips,

    // Operations
    splitClip: modules.clipsOperations?.splitClip,
    mergeClips: modules.clipsOperations?.mergeClips,
    transposeClip: modules.clipsOperations?.transposeClip,
    quantizeClip: modules.clipsOperations?.quantizeClip,

    // Transport
    seekToBar: modules.transport?.seekToBar,
    setArrangementLoop: modules.transport?.setArrangementLoop,
    updateArrangementPlayhead: modules.transport?.updateArrangementPlayhead,

    // UI
    updateArrangementUI: modules.uiMain?.updateArrangementUI,
    updateArrangementTracks: modules.uiTracks?.updateArrangementTracks,
    createClipElement: modules.uiTracks?.createClipElement,
    createTrackElement: modules.uiTracks?.createTrackElement,

    // Caches
    get renderCache() { return modules.state?.ArrangementRenderCache; },
    get spatialIndex() { return modules.state?.ClipSpatialIndex; },

    // Storage
    saveArrangement: modules.storage?.saveArrangementToStorage,
    loadArrangement: modules.storage?.loadArrangementFromStorage,
    exportToJSON: modules.storage?.exportArrangementToJSON,
    importFromJSON: modules.storage?.importArrangementFromJSON,

    // Markers
    addMarker: modules.markers?.addMarker,
    removeMarker: modules.markers?.removeMarker,
    getMarkers: modules.markers?.getMarkers,
    showMarkerEditModal: modules.markers?.showMarkerEditModal,
    get MARKER_COLORS() { return modules.markers?.MARKER_COLORS; },

    // Drummer AI
    showDrummerAIModal: modules.drummerAI?.showDrummerAIModal,
    generateDrummerPattern: modules.drummerAI?.generateDrummerPattern,
    get GENRE_DRUM_PATTERNS() { return modules.drummerAI?.GENRE_DRUM_PATTERNS; },

    // Audio Import
    startAudioRecording: modules.audioImport?.startAudioRecording,
    importAudioFile: modules.audioImport?.importAudioFile,
    showImportAudioModal: modules.audioImport?.showImportAudioModal,
    normalizeAudioClip: modules.audioImport?.normalizeAudioClip,

    // Song Presets
    showSongPresetsLibrary: modules.songPresets?.showSongPresetsLibrary,
    loadSongPreset: modules.songPresets?.loadSongPreset,
    clearAllPatternsAndClips: modules.songPresets?.clearAllPatternsAndClips,

    // Clips Editing
    setClipFadeIn: modules.clipsEditing?.setClipFadeIn,
    setClipFadeOut: modules.clipsEditing?.setClipFadeOut,
    setClipGain: modules.clipsEditing?.setClipGain,
    reverseClip: modules.clipsEditing?.reverseClip,
    loopClipContent: modules.clipsEditing?.loopClipContent,
    deleteSelectedClip: modules.clipsEditing?.deleteSelectedClip,
    toggleClipMute: modules.clipsEditing?.toggleClipMute,
    showClipFadeModal: modules.clipsEditing?.showClipFadeModal,

    // Modal Audio
    showAddAudioModal: modules.modalAudio?.showAddAudioModal,

    // Instrument Sync
    syncArrangementTrackInstrumentState: modules.instrumentSync?.syncArrangementTrackInstrumentState,
    resyncTrackInstruments: modules.instrumentSync?.resyncTrackInstruments,
    repairDrumTrackInstruments: modules.instrumentSync?.repairDrumTrackInstruments,
    canExpressiveInstrumentPlay: modules.instrumentSync?.canExpressiveInstrumentPlay,

    // Utils
    getTrackTypeColor: modules.utils?.getTrackTypeColor,
    inferClipInstrumentCategory: modules.utils?.inferClipInstrumentCategory,
    getTrackInstrumentLabel: modules.utils?.getTrackInstrumentLabel,
    syncMixerInstrumentUi: modules.utils?.syncMixerInstrumentUi,
    isDrumLikeInstrument: modules.utils?.isDrumLikeInstrument,

    // Info
    getModuleStatus() {
      return {
        loaded: loadedModules,
        missing: missingModules,
        totalClips: this.state?.clips?.length || 0,
        enabled: this.state?.enabled || false,
      };
    }
  };

  // Exportar API unificada
  window.ArrangementAPI = ArrangementAPI;

  // Log de inicializacion
  console.log(`[ArrangementIndex] Inicializado con ${loadedModules.length}/30 modulos: ${loadedModules.join(', ')}`);

  if (loadedModules.length === 30) {
    console.log('[ArrangementIndex] Todos los modulos cargados correctamente');
  }

})();
