/**
 * ============================================================================
 * PRO FEATURES SUBSYSTEM — esqueleto de estado
 * ============================================================================
 *
 * Las features pro (Comping, Step Sequencer Pro, Score Editor, Spectral Editor,
 * Spatial Audio) se REIMPLEMENTARON como paneles UI en src/ui/open-*.js
 * (openScoreEditorUI / openSpectralEditorUI / openSpatialAudioUI…), que es lo que
 * abre el dispatcher (src/ui/open-feature-panel.js).
 *
 * Las ~1300 líneas de la implementación VIEJA que vivían aquí (applySpectralEdit,
 * renderSpectrogramToCanvas, reconstructAudioFromSpectrogram, initStepSequencerPro,
 * exportScoreToMusicXML, set/createSpatial*, los open*Panel que mostraban paneles
 * inexistentes, etc.) quedaron HUÉRFANAS: 0 llamadas en todo el código (verificado
 * por grep en app.js + src/ + index.html), ningún panel UI las usa, y no había init
 * a nivel de módulo. Eliminadas 2026-06-17.
 *
 * Se conservan SOLO los objetos de estado que sí se referencian fuera:
 *  - spatialAudioState → lo lee el panel vivo src/ui/open-spatial-audio.js
 *  - compingState      → referenciado en la doc/banner de app.js (inofensivo)
 */

(function() {
  'use strict';

  const compingState = {
    tracks: {},       // { trackId: { takes: [], activeTakeIndex: 0, lanes: [], compRegions: [] } }
    nextTakeId: 1,
    nextLaneId: 1,
    crossfadeDuration: 0.01,  // 10ms crossfade por defecto
    showLanes: false,
  };

  const spatialAudioState = {
    enabled: false,
    listener: { x: 0, y: 0, z: 0, forwardX: 0, forwardY: 0, forwardZ: -1, upX: 0, upY: 1, upZ: 0 },
    sources: {},      // { sourceId: { position, orientation, coneInnerAngle, ... } }
    roomSize: 'medium',
    reverbAmount: 0.3,
    hrtfEnabled: true,
    panningModel: 'HRTF',  // HRTF, equalpower
    distanceModel: 'inverse',  // linear, inverse, exponential
    refDistance: 1,
    maxDistance: 10000,
    rolloffFactor: 1,
  };

  window.compingState = compingState;
  window.spatialAudioState = spatialAudioState;

  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[ProFeatures] esqueleto de estado cargado');
})();
