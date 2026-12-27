/**
 * ============================================================================
 *  NEON GRID MIXER - Channel Defaults
 * ============================================================================
 *  Valores por defecto para configuración de canales.
 *
 *  Responsabilidades:
 *  - Sends por defecto (delay, reverb)
 *  - Latencia por defecto por canal
 *  - Inserts por defecto
 *  - Latencia extra por defecto
 * ============================================================================
 */

(function() {
  'use strict';

  // Obtener TRACKS del módulo AppConstants o del global
  const TRACKS = (typeof AppConstants !== 'undefined' && AppConstants.TRACKS)
    ? AppConstants.TRACKS
    : (window.TRACKS || ["kick", "snare", "hihat", "bass", "clap"]);

  // ============================================
  // DEFAULT CHANNEL SENDS
  // ============================================

  /**
   * Configuración de sends por defecto para cada canal
   * delay/reverb: nivel de envío (0-1)
   * delayPre/reverbPre: pre-fader (true) o post-fader (false)
   */
  const DEFAULT_CHANNEL_SENDS = Object.fromEntries(
    TRACKS.map((track) => [
      track,
      {
        delay: 0,
        reverb: 0,
        delayPre: false,
        reverbPre: false,
      },
    ]),
  );

  // ============================================
  // DEFAULT CHANNEL LATENCY
  // ============================================

  /**
   * Latencia de compensación por canal en milisegundos
   */
  const DEFAULT_CHANNEL_LATENCY_MS = Object.fromEntries(
    TRACKS.map((track) => [track, 0])
  );

  // ============================================
  // DEFAULT CHANNEL INSERTS
  // ============================================

  /**
   * Configuración de inserts por defecto para cada canal
   * type: tipo de efecto ("none", "compressor", "eq", etc.)
   * amount: cantidad/intensidad del efecto (0-1)
   */
  const DEFAULT_CHANNEL_INSERTS = Object.fromEntries(
    TRACKS.map((track) => [
      track,
      {
        type: "none",
        amount: 0,
      },
    ]),
  );

  // ============================================
  // DEFAULT EXTRA LATENCY
  // ============================================

  /**
   * Latencia extra para buses y retornos en milisegundos
   */
  const DEFAULT_EXTRA_LATENCY_MS = {
    instrument: 0,
    theremin: 0,
    returnDelay: 0,
    returnReverb: 0,
  };

  // ============================================
  // FUNCIONES DE UTILIDAD
  // ============================================

  /**
   * Obtiene una copia de los sends por defecto
   * @returns {Object} Copia de DEFAULT_CHANNEL_SENDS
   */
  function getDefaultChannelSends() {
    return JSON.parse(JSON.stringify(DEFAULT_CHANNEL_SENDS));
  }

  /**
   * Obtiene una copia de la latencia por defecto
   * @returns {Object} Copia de DEFAULT_CHANNEL_LATENCY_MS
   */
  function getDefaultChannelLatency() {
    return { ...DEFAULT_CHANNEL_LATENCY_MS };
  }

  /**
   * Obtiene una copia de los inserts por defecto
   * @returns {Object} Copia de DEFAULT_CHANNEL_INSERTS
   */
  function getDefaultChannelInserts() {
    return JSON.parse(JSON.stringify(DEFAULT_CHANNEL_INSERTS));
  }

  /**
   * Obtiene una copia de la latencia extra por defecto
   * @returns {Object} Copia de DEFAULT_EXTRA_LATENCY_MS
   */
  function getDefaultExtraLatency() {
    return { ...DEFAULT_EXTRA_LATENCY_MS };
  }

  /**
   * Crea configuración de sends para un track específico
   * @param {string} trackId - ID del track
   * @returns {Object} Configuración de sends
   */
  function createChannelSendConfig(trackId) {
    return {
      delay: 0,
      reverb: 0,
      delayPre: false,
      reverbPre: false,
    };
  }

  /**
   * Crea configuración de insert para un track específico
   * @param {string} trackId - ID del track
   * @returns {Object} Configuración de insert
   */
  function createChannelInsertConfig(trackId) {
    return {
      type: "none",
      amount: 0,
    };
  }

  // ============================================
  // SANEADO IN-PLACE DEL STATE (migrado de app.js, lote 67)
  // Normalizan/inicializan los campos de latencia e inserts en `state` (global).
  // ============================================

  // Tipos de curva del insert 'drive' (Fase 3). Default 'softclip' = comportamiento histórico.
  const INSERT_CURVE_TYPES = (typeof window !== "undefined" && Array.isArray(window.INSERT_CURVE_TYPES))
    ? window.INSERT_CURVE_TYPES
    : ["softclip", "hardclip", "tanh", "bitcrush"];

  function ensureChannelInsertDefaults(track) {
    if (!state.channelInserts[track]) {
      state.channelInserts[track] = { type: "none", amount: 0, curveType: "softclip" };
      return;
    }
    const cfg = state.channelInserts[track];
    const type = typeof cfg.type === "string" ? cfg.type : "none";
    cfg.type = ["none", "drive", "tilt", "lowcut"].includes(type) ? type : "none";
    cfg.amount = Number.isFinite(cfg.amount) ? Math.max(0, Math.min(1, Number(cfg.amount))) : 0;
    // curveType solo aplica al insert 'drive'; se conserva igual para otros tipos.
    const curveType = typeof cfg.curveType === "string" ? cfg.curveType : "softclip";
    cfg.curveType = INSERT_CURVE_TYPES.includes(curveType) ? curveType : "softclip";
  }

  function ensureChannelLatencyDefaults(track) {
    if (!Number.isFinite(state.channelLatencyMs[track])) state.channelLatencyMs[track] = 0;
    state.channelLatencyMs[track] = Math.max(0, Math.min(120, Number(state.channelLatencyMs[track])));
  }

  function ensureExtraLatencyDefaults() {
    if (!state.extraLatencyMs || typeof state.extraLatencyMs !== "object") {
      state.extraLatencyMs = { ...DEFAULT_EXTRA_LATENCY_MS };
    }
    Object.keys(DEFAULT_EXTRA_LATENCY_MS).forEach((key) => {
      const raw = state.extraLatencyMs[key];
      state.extraLatencyMs[key] = Number.isFinite(raw) ? Math.max(0, Math.min(120, Number(raw))) : 0;
    });
  }

  window.ensureChannelInsertDefaults = ensureChannelInsertDefaults;
  window.ensureChannelLatencyDefaults = ensureChannelLatencyDefaults;
  window.ensureExtraLatencyDefaults = ensureExtraLatencyDefaults;

  // ============================================
  // EXPORTACIÓN
  // ============================================

  const ChannelDefaults = {
    // Constantes
    DEFAULT_CHANNEL_SENDS,
    DEFAULT_CHANNEL_LATENCY_MS,
    DEFAULT_CHANNEL_INSERTS,
    DEFAULT_EXTRA_LATENCY_MS,

    // Funciones de utilidad
    getDefaultChannelSends,
    getDefaultChannelLatency,
    getDefaultChannelInserts,
    getDefaultExtraLatency,
    createChannelSendConfig,
    createChannelInsertConfig,
  };

  // Exportación dual
  window.ChannelDefaults = ChannelDefaults;

  // Compatibilidad con constantes globales
  window.DEFAULT_CHANNEL_SENDS = DEFAULT_CHANNEL_SENDS;
  window.DEFAULT_CHANNEL_LATENCY_MS = DEFAULT_CHANNEL_LATENCY_MS;
  window.DEFAULT_CHANNEL_INSERTS = DEFAULT_CHANNEL_INSERTS;
  window.DEFAULT_EXTRA_LATENCY_MS = DEFAULT_EXTRA_LATENCY_MS;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = ChannelDefaults;
  }

  console.log('[ChannelDefaults] Módulo cargado');

})();
