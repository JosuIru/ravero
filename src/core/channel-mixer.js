/**
 * ============================================================================
 *  NEON GRID MIXER - Channel Mixer
 * ============================================================================
 *  Gestión de canales de audio, buses y mezcla.
 *
 *  Responsabilidades:
 *  - Control de volumen, pan, mute, solo por canal
 *  - Gestión de buses de drums y music
 *  - Routing de canales a buses
 *  - Pre-gains y ajustes dinámicos por género
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // UTILIDADES
  // ============================================

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  // ============================================
  // MAPEO DE TRACKS A BUSES
  // ============================================

  const TRACK_BUS_MAP = {
    // Drums
    'kick': 'drums',
    'snare': 'drums',
    'hihat': 'drums',
    'clap': 'drums',
    'tom': 'drums',
    'cymbal': 'drums',
    'perc': 'drums',
    'shaker': 'drums',
    'cowbell': 'drums',
    '808': 'drums',
    '909': 'drums',
    'linndrum': 'drums',
    'dmx': 'drums',
    // Music
    'bass': 'music',
    'synth': 'music',
    'pad': 'music',
    'lead': 'music',
    'keys': 'music',
    'piano': 'music',
    'guitar': 'music',
    'strings': 'music',
    'brass': 'music',
    'vocal': 'music',
    'fx': 'music',
    'arp': 'music'
  };

  // Géneros con bajos pesados que necesitan pre-gain más bajo
  const HEAVY_BASS_GENRES = new Set([
    'dubstep', 'drumandbass', 'dnb', 'trap', 'dark', 'hardtechno', 'bass'
  ]);

  // Géneros ligeros con más headroom
  const LIGHT_GENRES = new Set([
    'ambient', 'lofi', 'reggae', 'chill', 'downtempo'
  ]);

  // ============================================
  // DETECCIÓN DE TIPO DE INSTRUMENTO
  // ============================================

  /**
   * Determina si un track es tipo drum
   * @param {string} trackId - ID del track
   * @param {string} trackName - Nombre del track
   * @returns {boolean} True si es tipo drum
   */
  function isDrumLikeInstrument(trackId, trackName = '') {
    const id = String(trackId || '').toLowerCase();
    const name = String(trackName || '').toLowerCase();

    const drumKeywords = [
      'kick', 'snare', 'hihat', 'hat', 'clap', 'tom', 'cymbal',
      'perc', 'shaker', 'cowbell', 'drum', '808', '909', 'linn', 'dmx'
    ];

    return drumKeywords.some(keyword => id.includes(keyword) || name.includes(keyword));
  }

  /**
   * Obtiene el bus asignado a un track
   * @param {string} trackId - ID del track
   * @returns {string} 'drums' o 'music'
   */
  function getTrackBus(trackId) {
    const id = String(trackId || '').toLowerCase();

    // Buscar en el mapa primero
    for (const [pattern, bus] of Object.entries(TRACK_BUS_MAP)) {
      if (id.includes(pattern)) {
        return bus;
      }
    }

    // Usar detección heurística
    return isDrumLikeInstrument(trackId, trackId) ? 'drums' : 'music';
  }

  /**
   * Obtiene el instrumento melódico por defecto para un track basado en su nombre.
   * @param {string} trackId - ID del track
   * @returns {string} Nombre del preset de instrumento
   */
  function getDefaultMelodicInstrumentForTrack(trackId) {
    const trackLower = String(trackId || "").toLowerCase();
    if (/(bass|sub|808)/.test(trackLower)) return "sub";
    if (/(pad|string|strings|ambient|choir)/.test(trackLower)) return "pad";
    if (/(lead|solo|melody|melodia)/.test(trackLower)) return "lead";
    if (/(guitar|gtr|nylon|acoustic|electric)/.test(trackLower)) return "guitar";
    if (/(piano|keys|rhodes|organ|clav|accordion)/.test(trackLower)) return "organ";
    // Ver el porqué extendido en la copia hermana de subsystems/arrangement/instrument-sync.js:
    // "flute" no es genérico como el resto de esta tabla — es un BANCO real (flauta dulce
    // soprano C5-C7), así que el guard de genéricos del trigger no lo podía pisar y los vientos
    // de todos los géneros sonaban por un flautín estirado. "lead" sí es genérico y cede.
    if (/(brass|trumpet|sax|trombone|wind|flute)/.test(trackLower)) return "lead";
    return "lead";
  }

  // Exportar a window para compatibilidad con app.js
  // export retirado (auditoría 2026-07-08, dictamen lotes A/B): quedaba PISADO por el ganador de carga; el cuerpo/namespace se conserva para sus consumidores léxicos/facade. (getDefaultMelodicInstrumentForTrack)

  // ============================================
  // CONTROL DE CANALES
  // ============================================

  /**
   * Establece el volumen de un canal
   * @param {string} trackName - Nombre del track
   * @param {number} value - Volumen (0-1)
   */
  function setChannelVolume(trackName, value, opts) {
    // ARBITRAJE (2026-07-08): era una copia línea a línea del setter canónico
    // (src/core/set-channel-volume.js) — segunda autoridad con riesgo de divergir.
    // Delega en el dueño único, opts incluidos (smoothSec/silencioIntencional/
    // userTouched forman parte del contrato del canónico y no pueden perderse aquí).
    if (typeof window.setChannelVolume === 'function') {
      window.setChannelVolume(trackName, value, opts);
    }
  }

  /**
   * Establece el pan de un canal
   * @param {string} trackName - Nombre del track
   * @param {number} value - Pan (-1 a 1)
   */
  function setChannelPan(trackName, value) {
    const track = String(trackName || '').trim();
    if (!track) return;

    const nextPan = clamp(Number(value) || 0, -1, 1);

    // Actualizar estado
    const stateRef = typeof state !== 'undefined' ? state : {};
    if (!stateRef.channels) stateRef.channels = {};
    if (!stateRef.channels[track]) stateRef.channels[track] = {};
    stateRef.channels[track].pan = nextPan;

    // Aplicar al nodo de audio
    const channelsRef = typeof channels !== 'undefined' ? channels : {};
    if (channelsRef[track]?.pan?.pan) {
      channelsRef[track].pan.pan.value = nextPan;
    }

    // Sincronizar UI
    if (typeof syncTrackMixUi === 'function') {
      syncTrackMixUi(track, { pan: nextPan });
    }
  }

  /**
   * Establece el mute de un canal
   * @param {string} trackName - Nombre del track
   * @param {boolean} muted - Estado de mute
   */
  function setChannelMute(trackName, muted) {
    const track = String(trackName || '').trim();
    if (!track) return;

    const nextMuted = Boolean(muted);

    // Actualizar estado
    const stateRef = typeof state !== 'undefined' ? state : {};
    if (!stateRef.channels) stateRef.channels = {};
    if (!stateRef.channels[track]) stateRef.channels[track] = {};
    stateRef.channels[track].muted = nextMuted;

    // Actualizar set de muted
    if (stateRef.muted) {
      if (nextMuted) {
        stateRef.muted.add(track);
      } else {
        stateRef.muted.delete(track);
      }
    }

    // Sistema unificado de audio
    if (typeof applyTrackAudioMute === 'function') {
      applyTrackAudioMute(track, nextMuted);
    }

    // Sincronizar UI
    if (typeof syncTrackMixUi === 'function') {
      syncTrackMixUi(track);
    }
  }

  /**
   * Establece el solo de un canal
   * @param {string} trackName - Nombre del track
   * @param {boolean} solo - Estado de solo
   */
  function setChannelSolo(trackName, solo) {
    const track = String(trackName || '').trim();
    if (!track) return;

    const nextSolo = Boolean(solo);

    // Actualizar estado
    const stateRef = typeof state !== 'undefined' ? state : {};
    if (!stateRef.channels) stateRef.channels = {};
    if (!stateRef.channels[track]) stateRef.channels[track] = {};
    stateRef.channels[track].solo = nextSolo;

    // Actualizar set de solo
    if (stateRef.soloed) {
      if (nextSolo) {
        stateRef.soloed.add(track);
      } else {
        stateRef.soloed.delete(track);
      }
    }

    // Sistema unificado de audio
    if (typeof applyTrackAudioSolo === 'function') {
      applyTrackAudioSolo(track, nextSolo);
    }

    // Sincronizar UI
    if (typeof syncTrackMixUi === 'function') {
      syncTrackMixUi(track);
    }
  }

  // ============================================
  // CONTROL DE BUSES — ELIMINADO (lote 109)
  // ============================================
  // getBusPlaybackMultiplier / updateBusRouting / updateBusPreGainsForGenre /
  // setBusLevel / setBusMute / setBusSolo vivían aquí como copias RANCIAS Y MUERTAS:
  //  - las globales vivas son las de app.js (updateBusRouting con rampa anti-zipper
  //    setTargetAtTime, getBusPlaybackMultiplier con trim de batería en banda,
  //    setBusLevel) y la de src/autodj/update-bus-pregains.js (pre-gains 1.5/1.7).
  //    Esta versión de updateBusRouting usaba `.gain.value` (set instantáneo = el
  //    click/zipper que app.js ya arregló) y pre-gains viejos 0.62/0.68.
  //  - nadie consumía ChannelMixer.{setBusLevel,…}: el ÚNICO método del namespace
  //    que se usa es getTrackBus (app.js:getTrackBus delega en él). Las entradas
  //    (setBus*) solo se llamaban entre sí → grafo muerto.
  // Borrarlas es no-op (verificado: sin callers externos ni acceso dinámico al
  // namespace). La fuente única de bus-routing es app.js. HEAVY_BASS_GENRES/
  // LIGHT_GENRES se conservan (siguen exportadas).

  // ============================================
  // INFORMACIÓN DE DIAGNÓSTICO
  // ============================================

  /**
   * Obtiene información del mixer de canales
   * @returns {Object} Estado del mixer
   */
  function getChannelMixerInfo() {
    const stateRef = typeof state !== 'undefined' ? state : {};
    const channelsRef = typeof channels !== 'undefined' ? channels : {};

    const channelList = Object.keys(stateRef.channels || {});
    const audioChannelList = Object.keys(channelsRef);

    return {
      channels: {
        state: channelList.length,
        audio: audioChannelList.length,
        list: channelList
      },
      buses: {
        levels: stateRef.busLevels || { drums: 1, music: 1 },
        muted: stateRef.busMuted || {},
        solo: stateRef.busSolo || { drums: false, music: false }
      },
      muted: stateRef.muted ? Array.from(stateRef.muted) : [],
      soloed: stateRef.soloed ? Array.from(stateRef.soloed) : [],
      nodes: {
        drumsBus: typeof drumsBus !== 'undefined' && !!drumsBus,
        musicBus: typeof musicBus !== 'undefined' && !!musicBus,
        drumsBusPreGain: typeof drumsBusPreGainNode !== 'undefined' && !!drumsBusPreGainNode,
        musicBusPreGain: typeof musicBusPreGainNode !== 'undefined' && !!musicBusPreGainNode
      }
    };
  }

  // ============================================
  // EXPORTACIÓN
  // ============================================

  const ChannelMixer = {
    // Detección de tipo
    isDrumLikeInstrument,
    getTrackBus,

    // Control de canales
    setChannelVolume,
    setChannelPan,
    setChannelMute,
    setChannelSolo,

    // Control de buses: ELIMINADO (lote 109) — copias rancias/muertas; la fuente
    // única de bus-routing es app.js. Ver nota en el bloque borrado.

    // Diagnóstico
    getChannelMixerInfo,

    // Constantes exportadas
    TRACK_BUS_MAP,
    HEAVY_BASS_GENRES,
    LIGHT_GENRES,

    // Utilidades
    clamp
  };

  // Exportación dual
  window.ChannelMixer = ChannelMixer;
  // export retirado (auditoría 2026-07-08, dictamen lotes A/B): quedaba PISADO por el ganador de carga; el cuerpo/namespace se conserva para sus consumidores léxicos/facade. (isDrumLikeInstrument)

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = ChannelMixer;
  }

  console.log('[ChannelMixer] Módulo cargado');

})();
