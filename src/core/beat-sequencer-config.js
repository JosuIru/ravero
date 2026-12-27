/**
 * ============================================================================
 *  NEON GRID MIXER - Beat Sequencer Configuration
 * ============================================================================
 *  Configuración del Beat Sequencer estilo TR-808/909.
 *
 *  Responsabilidades:
 *  - Kits de batería clásicos (808, 909, LinnDrum, DMX)
 *  - Configuración de steps y swing
 *  - Valores de velocidad (accent, normal, ghost)
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // BEAT SEQUENCER CONFIG
  // ============================================

  /**
   * Configuración del Beat Sequencer (TR-808/909 style)
   */
  // Tabla local ELIMINADA (auditoría 2026-07-08): esta copia quedaba PISADA
  // por la de src/config/ui-configs.js (carga última) y su contenido rico
  // (cr78/sp1200/stepOptions) era inalcanzable — ya fusionado allí. Lectura
  // en diferido para los helpers internos.
  const BEAT_SEQUENCER_CONFIG = new Proxy({}, { get: (_o, clave) => (window.BEAT_SEQUENCER_CONFIG || {})[clave] });

  // ============================================
  // FUNCIONES DE UTILIDAD
  // ============================================

  /**
   * Obtiene un kit por ID
   * @param {string} kitId - ID del kit (808, 909, etc.)
   * @returns {Object|null} Configuración del kit
   */
  function getKit(kitId) {
    return BEAT_SEQUENCER_CONFIG.kits[kitId] || null;
  }

  /**
   * Obtiene la lista de kits disponibles
   * @returns {Object[]} Lista de kits con id y nombre
   */
  function getAvailableKits() {
    return Object.entries(BEAT_SEQUENCER_CONFIG.kits).map(([id, kit]) => ({
      id,
      name: kit.name,
      color: kit.color,
      soundCount: kit.sounds.length,
    }));
  }

  /**
   * Obtiene los sonidos de un kit
   * @param {string} kitId - ID del kit
   * @returns {string[]} Lista de sonidos
   */
  function getKitSounds(kitId) {
    const kit = BEAT_SEQUENCER_CONFIG.kits[kitId];
    return kit ? [...kit.sounds] : [];
  }

  /**
   * Calcula la velocidad basada en tipo
   * @param {string} type - 'accent', 'normal', 'ghost'
   * @returns {number} Valor de velocidad (0-127)
   */
  function getVelocityForType(type) {
    switch (type) {
      case 'accent':
        return BEAT_SEQUENCER_CONFIG.accentVelocity;
      case 'ghost':
        return BEAT_SEQUENCER_CONFIG.ghostVelocity;
      case 'normal':
      default:
        return BEAT_SEQUENCER_CONFIG.normalVelocity;
    }
  }

  /**
   * Calcula el factor de swing para un step
   * @param {number} step - Índice del step
   * @param {number} swingPercent - Porcentaje de swing (0-70)
   * @returns {number} Factor de tiempo (1.0 = sin swing)
   */
  function calculateSwingFactor(step, swingPercent) {
    if (swingPercent <= 0) return 1.0;
    // Swing afecta los offbeats (steps impares)
    if (step % 2 === 1) {
      return 1.0 + (swingPercent / 100) * 0.3; // Hasta 30% de delay
    }
    return 1.0;
  }

  /**
   * Valida que el número de steps sea válido
   * @param {number} steps - Número de steps
   * @returns {number} Número de steps válido
   */
  function validateStepCount(steps) {
    const validOptions = BEAT_SEQUENCER_CONFIG.stepOptions;
    if (validOptions.includes(steps)) {
      return steps;
    }
    // Encontrar el más cercano
    return validOptions.reduce((prev, curr) =>
      Math.abs(curr - steps) < Math.abs(prev - steps) ? curr : prev
    );
  }

  /**
   * Información de diagnóstico
   * @returns {Object} Estadísticas del módulo
   */
  function getBeatSequencerConfigInfo() {
    return {
      kits: Object.keys(BEAT_SEQUENCER_CONFIG.kits),
      kitCount: Object.keys(BEAT_SEQUENCER_CONFIG.kits).length,
      stepOptions: BEAT_SEQUENCER_CONFIG.stepOptions,
      swingValues: BEAT_SEQUENCER_CONFIG.swingValues,
      velocityRange: {
        min: BEAT_SEQUENCER_CONFIG.minVelocity,
        max: BEAT_SEQUENCER_CONFIG.maxVelocity,
        accent: BEAT_SEQUENCER_CONFIG.accentVelocity,
        normal: BEAT_SEQUENCER_CONFIG.normalVelocity,
        ghost: BEAT_SEQUENCER_CONFIG.ghostVelocity,
      },
    };
  }

  // ============================================
  // EXPORTACIÓN
  // ============================================

  const BeatSequencerConfig = {
    // Constantes
    BEAT_SEQUENCER_CONFIG,

    // Funciones de consulta
    getKit,
    getAvailableKits,
    getKitSounds,
    getVelocityForType,
    calculateSwingFactor,
    validateStepCount,

    // Diagnóstico
    getBeatSequencerConfigInfo,
  };

  // Exportación dual
  window.BeatSequencerConfig = BeatSequencerConfig;

  // Compatibilidad con constantes globales
  // export retirado (auditoría 2026-07-08): la fuente única es ui-configs.js.

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = BeatSequencerConfig;
  }

  console.log('[BeatSequencerConfig] Módulo cargado');

})();
