/**
 * ============================================================================
 * AUDIO NODE POOL
 * Pool de nodos de audio reutilizables para reducir GC y mejorar rendimiento
 * ============================================================================
 */

(function() {
  'use strict';

  // Detectar si es dispositivo móvil
  const isMobileDevice = typeof window.IS_MOBILE_DEVICE !== 'undefined'
    ? window.IS_MOBILE_DEVICE
    : /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);

  // ============================================
  // AUDIO NODE POOL
  // ============================================

  const audioNodePool = {
    gains: [],
    filters: [],
    panners: [],
    oscillators: [],
    maxPoolSize: isMobileDevice ? 16 : 32,
  };

  // ============================================
  // NOISE BUFFER CACHE
  // ============================================

  const noiseBufferCache = {
    white: null,
    pink: null,
    brown: null,
    sampleRate: 0,
  };

  // ============================================
  // MIDI FREQUENCY TABLE
  // ============================================

  const MIDI_FREQ_TABLE = new Float32Array(128);
  for (let midi = 0; midi < 128; midi++) {
    MIDI_FREQ_TABLE[midi] = 440 * Math.pow(2, (midi - 69) / 12);
  }

  // ============================================
  // POOL FUNCTIONS
  // ============================================

  /**
   * Obtiene un GainNode del pool o crea uno nuevo
   */
  function getPooledGain(ctx) {
    if (!ctx) return null;
    if (audioNodePool.gains.length > 0) {
      const node = audioNodePool.gains.pop();
      try {
        node.gain.cancelScheduledValues(0);
        node.gain.value = 0;
      } catch {
        return ctx.createGain();
      }
      return node;
    }
    return ctx.createGain();
  }

  /**
   * Obtiene un BiquadFilterNode del pool o crea uno nuevo
   */
  function getPooledFilter(ctx) {
    if (!ctx) return null;
    if (audioNodePool.filters.length > 0) {
      const node = audioNodePool.filters.pop();
      try {
        node.frequency.cancelScheduledValues(0);
        node.Q.cancelScheduledValues(0);
        node.gain.cancelScheduledValues(0);
        node.frequency.value = 1000;
        node.Q.value = 0.5;
        node.gain.value = 0;
        node.type = "lowpass";
      } catch {
        return ctx.createBiquadFilter();
      }
      return node;
    }
    return ctx.createBiquadFilter();
  }

  /**
   * Devuelve un GainNode al pool para reutilización
   */
  function releasePooledGain(node) {
    if (!node) return;
    try {
      node.disconnect();
      node.gain.cancelScheduledValues(0);
      node.gain.value = 0;
      if (audioNodePool.gains.length < audioNodePool.maxPoolSize) {
        audioNodePool.gains.push(node);
      }
    } catch (error) {
      window.RedDeFallos?.anotar(error, 'audio-pool.js · releasePooledGain');
      // Nodo inválido, descartar
    }
  }

  /**
   * Devuelve un BiquadFilterNode al pool para reutilización
   */
  function releasePooledFilter(node) {
    if (!node) return;
    try {
      node.disconnect();
      node.frequency.cancelScheduledValues(0);
      node.Q.cancelScheduledValues(0);
      node.gain.cancelScheduledValues(0);
      if (audioNodePool.filters.length < audioNodePool.maxPoolSize) {
        audioNodePool.filters.push(node);
      }
    } catch (error) {
      window.RedDeFallos?.anotar(error, 'audio-pool.js · releasePooledFilter');
      // Nodo inválido, descartar
    }
  }

  // ============================================
  // NOISE BUFFER FUNCTIONS
  // ============================================

  const SEMILLA_DEL_RUIDO = { white: 0x5eed0001, pink: 0x5eed0002, brown: 0x5eed0003 };

  // mulberry32: rápido y suficiente para ruido; cada llamada da una secuencia nueva desde su semilla.
  function azarDelRuido(semilla) {
    let estadoDelAzar = semilla >>> 0;
    return function tirarRuido() {
      estadoDelAzar = (estadoDelAzar + 0x6D2B79F5) >>> 0;
      let mezcla = estadoDelAzar;
      mezcla = Math.imul(mezcla ^ (mezcla >>> 15), mezcla | 1);
      mezcla ^= mezcla + Math.imul(mezcla ^ (mezcla >>> 7), mezcla | 61);
      return ((mezcla ^ (mezcla >>> 14)) >>> 0) / 4294967296;
    };
  }

  /**
   * Obtiene un buffer de ruido cacheado para evitar regeneración constante.
   * @param {AudioContext} ctx
   * @param {"white"|"pink"|"brown"} type
   * @param {number} durationSec
   */
  function getCachedNoiseBuffer(ctx, type = "white", durationSec = 2) {
    if (!ctx) return null;

    // Invalidar cache si cambió el sampleRate
    if (noiseBufferCache.sampleRate !== ctx.sampleRate) {
      noiseBufferCache.white = null;
      noiseBufferCache.pink = null;
      noiseBufferCache.brown = null;
      noiseBufferCache.sampleRate = ctx.sampleRate;
    }

    if (noiseBufferCache[type]) return noiseBufferCache[type];

    const bufferSize = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Azar PROPIO y fijo por tipo, nunca Math.random: esta caché se llena la primera vez que suena
    // un riser, EN MITAD de la composición, y con Math.random se comía 2 s × sampleRate tiradas del
    // azar sembrado de la canción (88.200 en Node, 96.000 en Chrome). Por eso la misma semilla daba
    // otra canción según la tarjeta de sonido. El ruido suena igual; la partitura deja de depender de él.
    const tirarRuido = azarDelRuido(SEMILLA_DEL_RUIDO[type] || 1);

    if (type === "white") {
      for (let i = 0; i < bufferSize; i++) {
        data[i] = tirarRuido() * 2 - 1;
      }
    } else if (type === "pink") {
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = tirarRuido() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
        b6 = white * 0.115926;
      }
    } else if (type === "brown") {
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = tirarRuido() * 2 - 1;
        data[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = data[i];
        data[i] *= 3.5;
      }
    }

    noiseBufferCache[type] = buffer;
    return buffer;
  }

  // ============================================
  // MIDI FREQUENCY FUNCTIONS
  // ============================================

  /**
   * Obtiene la frecuencia de una nota MIDI usando tabla pre-calculada.
   * @param {number} midi - Nota MIDI (0-127)
   * @returns {number} Frecuencia en Hz
   */
  function getMidiFrequency(midi) {
    const midiClamped = Math.max(0, Math.min(127, Math.round(midi)));
    return MIDI_FREQ_TABLE[midiClamped];
  }

  /**
   * Limpia los pools de nodos de audio
   */
  function clearAudioPools() {
    audioNodePool.gains.length = 0;
    audioNodePool.filters.length = 0;
    audioNodePool.panners.length = 0;
    audioNodePool.oscillators.length = 0;
  }

  /**
   * Obtiene estadísticas del pool
   */
  function getPoolStats() {
    return {
      gains: audioNodePool.gains.length,
      filters: audioNodePool.filters.length,
      panners: audioNodePool.panners.length,
      oscillators: audioNodePool.oscillators.length,
      maxPoolSize: audioNodePool.maxPoolSize,
    };
  }

  /**
   * UN WAVESHAPER PARA UNA VOZ (2026-10-02). Chrome guarda todo WaveShaper con curva en una lista
   * que repasa en CADA bloque de audio, también desconectado y sin nadie que lo use: un WaveShaper
   * por nota (saturación de la voz, del bajo, del bombo, el ampli de guitarra…) la hacía crecer
   * sin fin. Medido: el trabajo de Chrome fuera de los nodos pasaba de 15 a 320 µs por bloque de
   * 2,67 ms tras unos minutos de géneros electrónicos (un 12 % de núcleo que no sonaba), y se
   * quedaba así toda la sesión. Con la curva a null al soltarlo, Chrome lo suelta: plano.
   * Este se la quita solo al desconectarlo del todo (disconnect() sin argumentos), que es como se
   * suelta una voz; los WaveShaper fijos (el máster) se desconectan y reconectan, y no deben usarlo.
   */
  function shaperDeVoz(ctx) {
    const shaper = ctx.createWaveShaper();
    const desconectar = shaper.disconnect.bind(shaper);
    shaper.disconnect = function () {
      const resultado = desconectar(...arguments);
      if (arguments.length === 0) {
        try { shaper.curve = null; } catch (e) { window.RedDeFallos?.avisar(e, 'soltar la curva de un WaveShaper de voz'); }
      }
      return resultado;
    };
    return shaper;
  }

  /**
   * SIN SALTOS (02-10, auditoría de sonido): mueve un parámetro que SUENA con una rampa corta
   * (`constante` en s) en vez de `.value` de golpe. Sin contexto corriendo, el valor tal cual.
   */
  function moverSuave(param, valor, constante) {
    const ctx = window.audioCtx || null;
    if (ctx && ctx.state === 'running' && Number.isFinite(valor)) {
      // Dentro de un gesto del compositor (AjustesDelMotor: EQ del máster por sección) cae en su compás; los lazos
      // que pasan por aquí siguen «ya» y cancelan un gesto pendiente (rejilla-del-compas.js).
      if (window.RejillaDelCompas) window.RejillaDelCompas.programarObjetivo(param, valor, ctx, constante || 0.03);
      else param.setTargetAtTime(valor, ctx.currentTime, constante || 0.03);
    }
    else param.value = valor;
  }

  // ============================================
  // EXPORTACIÓN
  // ============================================

  const AudioPool = {
    moverSuave,
    // Un WaveShaper de usar y tirar (una voz): suelta su curva al desconectarlo
    shaperDeVoz,
    // Pool access
    audioNodePool,
    noiseBufferCache,
    MIDI_FREQ_TABLE,

    // Pool functions
    getPooledGain,
    getPooledFilter,
    releasePooledGain,
    releasePooledFilter,

    // Noise buffer
    getCachedNoiseBuffer,

    // MIDI
    getMidiFrequency,

    // Utilities
    clearAudioPools,
    getPoolStats,
  };

  // Export interno
  window._audioPool = AudioPool;

  // Exports públicos (compatibilidad con código existente)
  window.audioNodePool = audioNodePool;
  window.noiseBufferCache = noiseBufferCache;
  window.MIDI_FREQ_TABLE = MIDI_FREQ_TABLE;
  window.getPooledGain = getPooledGain;
  window.getPooledFilter = getPooledFilter;
  window.releasePooledGain = releasePooledGain;
  window.releasePooledFilter = releasePooledFilter;
  window.getCachedNoiseBuffer = getCachedNoiseBuffer;
  window.getMidiFrequency = getMidiFrequency;

  console.log('[AudioPool] Módulo cargado');

})();
