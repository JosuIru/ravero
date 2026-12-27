/**
 * ============================================================================
 * EDM ENGINE - Motor de características específicas para música electrónica
 * ============================================================================
 *
 * Integra:
 * - Sidechain Compression (pumping effect)
 * - Wobble Bass (dubstep/bass music)
 * - Sub-Bass synthesis (deep bass foundation)
 *
 * Se activa automáticamente para géneros EDM o puede activarse manualmente.
 */

(function() {
  'use strict';

  // ============================================
  // CONFIGURACIÓN POR GÉNERO
  // ============================================

  const EDM_GENRE_PROFILES = {
    // House y derivados - sidechain suave, sub presente
    house: {
      sidechain: { enabled: true, amount: 0.5, release: '1/4', curve: 'exponential' },
      wobble: { enabled: false },
      subbass: { enabled: true, freq: 45, mix: 0.6 }
    },
    deephouse: {
      sidechain: { enabled: true, amount: 0.45, release: '1/4', curve: 'exponential' },
      wobble: { enabled: false },
      subbass: { enabled: true, freq: 40, mix: 0.7 }
    },
    techhouse: {
      sidechain: { enabled: true, amount: 0.55, release: '1/8', curve: 'exponential' },
      wobble: { enabled: false },
      subbass: { enabled: true, freq: 48, mix: 0.55 }
    },

    // Techno - sidechain moderado, sin wobble
    techno: {
      sidechain: { enabled: true, amount: 0.65, release: '1/8', curve: 'exponential' },
      wobble: { enabled: false },
      subbass: { enabled: true, freq: 42, mix: 0.65 }
    },

    // Trance - sidechain pronunciado
    trance: {
      sidechain: { enabled: true, amount: 0.72, release: '1/4', curve: 'linear' },
      wobble: { enabled: false },
      subbass: { enabled: true, freq: 48, mix: 0.62 }
    },

    // Goa/psy - pump agresivo y rápido (1/16) que hace "respirar" al bajo rodante
    goa: {
      sidechain: { enabled: true, amount: 0.78, release: '1/16', curve: 'exponential' },
      wobble: { enabled: false },
      subbass: { enabled: true, freq: 40, mix: 0.7 }
    },

    // Mixed (perfil híbrido de referencia): pump moderado y sub discreto — el defecto
    // razonable, no el carácter de nadie.
    mixed: {
      sidechain: { enabled: true, amount: 0.45, release: '1/4', curve: 'exponential' },
      wobble: { enabled: false },
      subbass: { enabled: true, freq: 45, mix: 0.5 }
    },

    // Asian dub: el sub profundo ES el género (cultura dub) — pump lento y suave, que
    // respire sin bombear.
    asiandub: {
      sidechain: { enabled: true, amount: 0.3, release: '1/4', curve: 'exponential' },
      wobble: { enabled: false },
      subbass: { enabled: true, freq: 40, mix: 0.7 }
    },

    // Jungle: sub reggae/soundsystem bajo los breaks — sidechain casi nulo (los breaks no
    // bombean), sub protagonista.
    jungle: {
      sidechain: { enabled: true, amount: 0.25, release: '1/8', curve: 'exponential' },
      wobble: { enabled: false },
      subbass: { enabled: true, freq: 40, mix: 0.7 }
    },

    // Órbita (virtual; llega vía claveGeneroVirtual en applyGenreDrumPresets): el club
    // sideral — pump claro a negras, sub presente. Es la mitad "rave" de su dirección.
    orbita: {
      sidechain: { enabled: true, amount: 0.6, release: '1/4', curve: 'exponential' },
      wobble: { enabled: false },
      subbass: { enabled: true, freq: 42, mix: 0.55 }
    },

    // Palimpsesto-hard (virtual): pump industrial corto. SIN sub sintético: el blueprint
    // ya tiene bass_synth "Peso" y serían dos graves.
    'palimpsesto-hard': {
      // 0.55→0.7 (2026-09-01, "más hard"): el pump al nivel de dark — el bombeo ES el género.
      sidechain: { enabled: true, amount: 0.7, release: '1/8', curve: 'exponential' },
      wobble: { enabled: false },
      subbass: { enabled: false }
    },

    // Fusión (banda electro-funk): el pump es la mitad electrónica del género — suave y
    // a negras para que los metales/clavinet respiren con el kick. SIN sub sintético:
    // el bajo es bass-electric y un sub debajo serían dos graves (lección "el grave petardea").
    fusion: {
      sidechain: { enabled: true, amount: 0.5, release: '1/4', curve: 'exponential' },
      wobble: { enabled: false },
      subbass: { enabled: false }
    },

    // Breakbeat - sidechain moderado (no four-on-floor, pero sub presente)
    breakbeat: {
      sidechain: { enabled: true, amount: 0.45, release: '1/8', curve: 'exponential' },
      wobble: { enabled: false },
      subbass: { enabled: true, freq: 44, mix: 0.6 }
    },

    // Dark - sidechain agresivo
    dark: {
      sidechain: { enabled: true, amount: 0.7, release: '1/8', curve: 'exponential' },
      wobble: { enabled: true, rate: 2, depth: 0.4 },
      subbass: { enabled: true, freq: 35, mix: 0.75 }
    },

    // Industrial - máxima agresividad, sidechain brutal
    industrial: {
      sidechain: { enabled: true, amount: 0.85, release: '1/8', curve: 'linear' },
      wobble: { enabled: true, rate: 1, depth: 0.3 },  // Wobble lento, industrial
      subbass: { enabled: true, freq: 32, mix: 0.8 },
      // Parámetros industriales específicos
      distortion: 0.85,
      noiseFloor: 0.15,
      mechanicalPump: true
    },

    // Hardtechno - sidechain duro pero rápido
    hardtechno: {
      // Pump más profundo (el sidechain crea el rumble rodante) + sub con más
      // peso + distorsión más dura. Endurecido para hard techno oscuro/salvaje.
      sidechain: { enabled: true, amount: 0.9, release: '1/8', curve: 'exponential' },
      wobble: { enabled: false },
      subbass: { enabled: true, freq: 38, mix: 0.7 },
      distortion: 0.35
    },

    // Minimal - sidechain sutil, sin wobble
    minimal: {
      sidechain: { enabled: true, amount: 0.48, release: '1/4', curve: 'exponential' },
      wobble: { enabled: false },
      subbass: { enabled: true, freq: 45, mix: 0.55 }
    },

    // Gabber - extremo en todo
    gabber: {
      sidechain: { enabled: true, amount: 0.9, release: '1/16', curve: 'linear' },
      wobble: { enabled: true, rate: 8, depth: 0.5 },
      subbass: { enabled: true, freq: 45, mix: 0.75 },
      distortion: 0.9,
      mechanicalPump: true
    },

    // METAL REMOVIDO de EDM profiles: metal es banda, no EDM. El wobble/
    // subbass/distortion del EDM Engine apilaba FX al master chain de metal
    // sobre el drive nativo del genero → "se oyen los instrumentos como con
    // acople y saturados". metal usa MasteringChain + toneProfiles propios.

    // Acid - 303 style
    acid: {
      sidechain: { enabled: true, amount: 0.55, release: '1/8', curve: 'exponential' },
      wobble: { enabled: true, rate: 4, depth: 0.6, filterRange: 3000 },
      subbass: { enabled: true, freq: 42, mix: 0.6 }
    },

    // Dubstep/Bass music - wobble principal
    dubstep: {
      sidechain: { enabled: true, amount: 0.55, release: '1/8', curve: 'exponential' },
      wobble: { enabled: true, rate: 4, depth: 0.72, filterRange: 1800 },
      subbass: { enabled: true, freq: 38, mix: 0.8 }
    },

    // Drum & Bass - sidechain rápido
    dnb: {
      sidechain: { enabled: true, amount: 0.5, release: '1/8', curve: 'exponential' },
      wobble: { enabled: true, rate: 6, depth: 0.5 },
      subbass: { enabled: true, freq: 45, mix: 0.65 }
    },

    // 808 CON COLA (2026-07-08, "el bajo suena a golpe y seco"): el worklet
    // COMPRIME el decay (voice.decay = 0.4 + decay×0.3, drum-synth-processor:121)
    // → el 0.7 de trap eran 0.61s de cola y el default 0.5 de hiphop 0.55s — un
    // pluck, no un 808 que RETUMBA (~1-1.3s). decay 2.4 → ~1.12s (trap) y
    // 2.0 → ~1.0s (hiphop); la variante por canción (×0.7..1.3) lo mueve entre
    // ~0.8 y ~1.4s. PENDIENTE OÍR.
    // Trap - 808 sub bass dominante
    trap: {
      sidechain: { enabled: false },
      wobble: { enabled: false },
      subbass: { enabled: true, freq: 35, mix: 0.9, decay: 2.4 }
    },

    // Hip-Hop - sub presente pero no dominante
    hiphop: {
      sidechain: { enabled: true, amount: 0.38, release: '1/4', curve: 'exponential' },
      wobble: { enabled: false },
      subbass: { enabled: true, freq: 38, mix: 0.82, decay: 2.0 }
    },

    // Hardcore/Gabber - todo al máximo
    hardcore: {
      sidechain: { enabled: true, amount: 0.75, release: '1/8', curve: 'linear' },
      wobble: { enabled: true, rate: 6, depth: 0.6 },
      subbass: { enabled: true, freq: 50, mix: 0.7 }
    },

    // EDM mainstream
    edm: {
      sidechain: { enabled: true, amount: 0.65, release: '1/4', curve: 'exponential' },
      wobble: { enabled: true, rate: 3, depth: 0.3 },
      subbass: { enabled: true, freq: 45, mix: 0.6 }
    },

    // Synthwave - retro
    synthwave: {
      sidechain: { enabled: true, amount: 0.5, release: '1/4', curve: 'linear' },
      wobble: { enabled: false },
      subbass: { enabled: true, freq: 55, mix: 0.5 }
    }
  };

  // Géneros que usan características EDM
  const EDM_GENRES = Object.keys(EDM_GENRE_PROFILES);

  // Aliases de género → clave real en EDM_GENRE_PROFILES.
  // IMPORTANTE: todos los valores deben existir como clave en EDM_GENRE_PROFILES,
  // de lo contrario isEdmGenre() devuelve true pero getEdmProfile() devuelve null
  // (el género se trata como EDM pero nunca se le aplica sidechain/wobble/subbass).
  const EDM_GENRE_ALIASES = {
    dnb: 'dnb',
    drumandbass: 'dnb',
    hardtechno: 'hardtechno',
    deephouse: 'deephouse',
    techhouse: 'techhouse',
    psytrance: 'trance',
    // 808 CON COLA también aquí (2026-07-08): sin alias ni perfil, drill y
    // reggaeton NI ENTRABAN al motor EDM → su bajo era el pluck de 220ms del
    // worklet ("golpe y seco"). drill=familia trap (808 dominante, decay 2.4);
    // reggaeton=perfil hiphop (sub redondo presente, decay 2.0). PENDIENTE OÍR.
    drill: 'trap',
    reggaeton: 'hiphop',
    // jungle NI ENTRABA al motor EDM (auditoría 07-16): sin sub-bass dedicado ni
    // reese con movimiento — solo el bajo del patrón ("se oyen otros sonidos que
    // no son de jungle"). Familia dnb: wobble rate 6 depth 0.5, subbass 45Hz.
    // PENDIENTE OÍR.
    jungle: 'dnb',
  };

  // ============================================
  // ESTADO DEL ENGINE
  // ============================================

  let edmEngineState = {
    initialized: false,
    enabled: false,
    currentGenre: null,
    sidechainInstance: null,
    currentProfile: null,
    bpm: 120
  };

  function normalizeGenreId(genreId) {
    return String(genreId || "").toLowerCase().replace(/[^a-z0-9]/g, '');
  }

  // PERF: getLowEndLayerPressure se llama 2× por nota de bajo (getWobbleBassParams
  // + getSubBassParams en triggerBass, un hot path del scheduler). Cachear el
  // resultado con un TTL corto cubre las dos llamadas consecutivas de la misma nota
  // con un solo scan; además se elimina el .map().filter() (dos arrays nuevos por
  // llamada) usando un único bucle. El TTL de 5ms es imperceptible para cambios de
  // mute/volumen del usuario.
  let _lowEndPressureCache = -1;
  let _lowEndPressureCacheTime = -1;
  const LOW_END_PRESSURE_REGEX = /(^bass$|bass_|_bass$|sub|808|reese|rumble|acid|basssynth|bass_synth)/;
  function getLowEndLayerPressure() {
    const now = (typeof performance !== "undefined" ? performance.now() : Date.now());
    if (_lowEndPressureCache >= 0 && now - _lowEndPressureCacheTime < 5) {
      return _lowEndPressureCache;
    }
    const tracks = Array.isArray(arrangementState?.tracks) ? arrangementState.tracks : [];
    let activeLowEndTracks = 0;
    for (let i = 0; i < tracks.length; i += 1) {
      const trackId = String(tracks[i]?.id || "").trim().toLowerCase();
      if (!trackId) continue;
      if (!LOW_END_PRESSURE_REGEX.test(trackId)) continue;
      const channel = state.channels?.[trackId];
      if (channel?.muted) continue;
      const volume = Number(channel?.volume ?? 1);
      if (volume <= 0.05) continue;
      activeLowEndTracks += 1;
    }
    _lowEndPressureCache = activeLowEndTracks;
    _lowEndPressureCacheTime = now;
    return activeLowEndTracks;
  }

  // ============================================
  // FUNCIONES PRINCIPALES
  // ============================================

  /**
   * Verifica si un género es EDM
   */
  function isEdmGenre(genreId) {
    if (!genreId) return false;
    const normalizedGenre = normalizeGenreId(genreId);
    if (EDM_GENRE_PROFILES[normalizedGenre]) return true;
    return Boolean(EDM_GENRE_ALIASES[normalizedGenre]);
  }

  /**
   * Obtiene el perfil EDM para un género
   */
  function getEdmProfile(genreId) {
    if (!genreId) return null;
    const normalizedGenre = normalizeGenreId(genreId);
    if (EDM_GENRE_PROFILES[normalizedGenre]) return EDM_GENRE_PROFILES[normalizedGenre];
    const resolvedGenre = EDM_GENRE_ALIASES[normalizedGenre];
    return resolvedGenre ? EDM_GENRE_PROFILES[resolvedGenre] || null : null;
  }

  /**
   * Inicializa el motor EDM
   */
  function initEdmEngine(audioContext) {
    if (edmEngineState.initialized) return;

    try {
      // Crear instancia de sidechain rítmico
      if (typeof RhythmicSidechain !== 'undefined') {
        edmEngineState.sidechainInstance = new RhythmicSidechain(audioContext, {
          bpm: edmEngineState.bpm,
          division: '1/4',
          amount: 0.6,
          enabled: false
        });
      }

      edmEngineState.initialized = true;
      console.log('[EdmEngine] Inicializado correctamente');
    } catch (error) {
      console.warn('[EdmEngine] Error al inicializar:', error.message);
    }
  }

  /**
   * Aplica el perfil EDM para un género
   */
  function applyEdmProfile(genreId, bpm) {
    const profile = getEdmProfile(genreId);

    if (!profile) {
      // No es un género EDM, desactivar
      disableEdmFeatures();
      return null;
    }

    edmEngineState.currentGenre = genreId;
    edmEngineState.currentProfile = profile;
    edmEngineState.bpm = bpm || edmEngineState.bpm;
    edmEngineState.enabled = true;

    // Aplicar sidechain
    if (profile.sidechain.enabled && edmEngineState.sidechainInstance) {
      const sidechain = edmEngineState.sidechainInstance;
      sidechain.setBpm(edmEngineState.bpm);
      sidechain.setDivision(profile.sidechain.release);
      sidechain.setAmount(profile.sidechain.amount);
      sidechain.setCurveType(profile.sidechain.curve);
      sidechain.setEnabled(true);
    }

    console.log(`[EdmEngine] Perfil aplicado: ${genreId}`, profile);
    return profile;
  }

  /**
   * Desactiva las características EDM
   */
  function disableEdmFeatures() {
    edmEngineState.enabled = false;
    edmEngineState.currentGenre = null;
    edmEngineState.currentProfile = null;

    if (edmEngineState.sidechainInstance) {
      edmEngineState.sidechainInstance.setEnabled(false);
    }
  }

  /**
   * Obtiene parámetros de wobble bass para el género actual
   */
  function getWobbleBassParams() {
    if (!edmEngineState.enabled || !edmEngineState.currentProfile) {
      return null;
    }

    const profile = edmEngineState.currentProfile;
    const wobbleConfig = profile.wobble;
    if (!wobbleConfig.enabled) return null;
    const lowEndPressure = getLowEndLayerPressure();
    if (lowEndPressure >= 2 && edmEngineState.currentGenre !== 'dubstep') {
      return null;
    }

    // WOBBLE SINCRONIZADO A TEMPO (auditoría 07-16): el wobble canónico de dubstep va
    // CLAVADO a divisiones de nota (1/2, negra, corchea, semicorchea) — en Hz libres
    // "flota" respecto al compás y pierde la seña del género. Se elige la división más
    // cercana al rate configurado del perfil (conserva el carácter por género). Knob:
    let lfoRateFinal = wobbleConfig.rate || 4;
    const beatHz = (Number(edmEngineState.bpm) || 120) / 60;
      const divisiones = [0.5, 1, 2, 4];
      let mejorDiv = divisiones[0];
      divisiones.forEach((div) => {
        if (Math.abs(beatHz * div - lfoRateFinal) < Math.abs(beatHz * mejorDiv - lfoRateFinal)) mejorDiv = div;
      });
      lfoRateFinal = beatHz * mejorDiv;

    return {
      lfoRate: lfoRateFinal,
      lfoDepth: (wobbleConfig.depth || 0.8) * (lowEndPressure >= 1 ? 0.72 : 1),
      filterBase: 200,
      filterRange: wobbleConfig.filterRange || 2000,
      decay: 0.5,
      // Parámetros industriales
      distortion: profile.distortion || 0,
      noiseFloor: profile.noiseFloor || 0
    };
  }

  /**
   * Obtiene parámetros de sub-bass para el género actual
   */
  function getSubBassParams() {
    if (!edmEngineState.enabled || !edmEngineState.currentProfile) {
      return null;
    }

    const profile = edmEngineState.currentProfile;
    const subConfig = profile.subbass;
    if (!subConfig.enabled) return null;
    const lowEndPressure = getLowEndLayerPressure();
    if (lowEndPressure >= 2) {
      return null;
    }
    const subMixBase = subConfig.mix || 0.7;
    const subMix = lowEndPressure === 1 ? Math.min(subMixBase, 0.55) : subMixBase;

    return {
      freq: subConfig.freq || 40,
      subMix,
      sawMix: 1 - subMix,
      decay: subConfig.decay || 0.5,
      filterFreq: 100,
      // Parámetros industriales
      distortion: profile.distortion || 0,
      noiseFloor: profile.noiseFloor || 0
    };
  }

  /**
   * Verifica si el género actual tiene características industriales
   */
  function hasIndustrialFeatures() {
    if (!edmEngineState.enabled || !edmEngineState.currentProfile) {
      return false;
    }
    const profile = edmEngineState.currentProfile;
    return profile.distortion > 0.3 || profile.mechanicalPump || profile.noiseFloor > 0;
  }

  /**
   * Obtiene parámetros industriales para el género actual
   */
  function getIndustrialParams() {
    if (!edmEngineState.enabled || !edmEngineState.currentProfile) {
      return null;
    }

    const profile = edmEngineState.currentProfile;
    if (!profile.distortion && !profile.mechanicalPump && !profile.noiseFloor) {
      return null;
    }

    return {
      distortion: profile.distortion || 0,
      noiseFloor: profile.noiseFloor || 0,
      mechanicalPump: profile.mechanicalPump || false
    };
  }

  /**
   * Actualiza el BPM del engine
   */
  function setEdmBpm(bpm) {
    edmEngineState.bpm = bpm;

    if (edmEngineState.sidechainInstance) {
      edmEngineState.sidechainInstance.setBpm(bpm);
    }
  }

  /**
   * Obtiene el estado actual del engine
   */
  function getEdmEngineStatus() {
    return {
      initialized: edmEngineState.initialized,
      enabled: edmEngineState.enabled,
      currentGenre: edmEngineState.currentGenre,
      currentProfile: edmEngineState.currentProfile,
      bpm: edmEngineState.bpm,
      hasSidechain: !!edmEngineState.sidechainInstance
    };
  }

  /**
   * Dispara un trigger de sidechain manual
   */
  function triggerSidechain(time) {
    if (edmEngineState.sidechainInstance && edmEngineState.enabled) {
      // Si es SidechainCompressor (no rítmico), usar trigger manual
      if (typeof edmEngineState.sidechainInstance.trigger === 'function') {
        edmEngineState.sidechainInstance.trigger(time);
      }
    }
  }

  /**
   * Conecta el sidechain a la cadena de audio
   * @param {AudioNode} inputNode - Nodo de entrada (audio a comprimir)
   * @param {AudioNode} outputNode - Nodo de salida
   */
  function connectSidechainToChain(inputNode, outputNode) {
    if (!edmEngineState.sidechainInstance) {
      console.warn('[EdmEngine] Sidechain no inicializado');
      return false;
    }

    try {
      inputNode.connect(edmEngineState.sidechainInstance.input);
      edmEngineState.sidechainInstance.connect(outputNode);
      console.log('[EdmEngine] Sidechain conectado a la cadena de audio');
      return true;
    } catch (error) {
      console.warn('[EdmEngine] Error conectando sidechain:', error.message);
      return false;
    }
  }

  // ============================================
  // EXPORTAR API
  // ============================================

  const EdmEngine = {
    // Estado
    isEdmGenre,
    getEdmProfile,
    getEdmEngineStatus,

    // Control
    init: initEdmEngine,
    applyProfile: applyEdmProfile,
    disable: disableEdmFeatures,
    setBpm: setEdmBpm,

    // Parámetros para worklet
    getWobbleBassParams,
    getSubBassParams,

    // Industrial
    hasIndustrialFeatures,
    getIndustrialParams,

    // Sidechain
    triggerSidechain,
    connectSidechain: connectSidechainToChain,

    // Constantes
    EDM_GENRES,
    EDM_GENRE_PROFILES
  };

  // Exportar
  window._autoDjEdmEngine = EdmEngine;
  window.EdmEngine = EdmEngine;

  console.log('[EdmEngine] Módulo cargado');

})();
