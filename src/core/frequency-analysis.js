/**
 * ============================================================================
 * FREQUENCY ANALYSIS
 * Análisis de conflictos de frecuencia y balance espectral
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // FREQUENCY CONFLICT DETECTION
  // ============================================

  /**
   * Analiza los tracks activos y detecta conflictos de frecuencia
   * @returns {Object[]} Lista de conflictos detectados
   */
  function analyzeFrequencyConflicts() {
    const state = window.state || {};
    const FREQUENCY_CONFLICTS = window.FREQUENCY_CONFLICTS || {};

    const activeTracks = Object.keys(state.patterns || {}).filter(
      trackId => state.patterns[trackId]?.some(step => step)
    );

    const conflicts = [];

    // Verificar cada par de tracks
    for (let i = 0; i < activeTracks.length; i++) {
      for (let j = i + 1; j < activeTracks.length; j++) {
        const track1 = activeTracks[i];
        const track2 = activeTracks[j];
        const conflictKey = `${track1}_${track2}`;
        const reverseKey = `${track2}_${track1}`;

        const conflict = FREQUENCY_CONFLICTS[conflictKey] || FREQUENCY_CONFLICTS[reverseKey];
        if (conflict) {
          conflicts.push({
            tracks: [track1, track2],
            ...conflict
          });
        }
      }
    }

    return conflicts;
  }

  /**
   * Aplica correcciones automáticas de EQ para resolver conflictos
   */
  function applyAutoEQCorrections() {
    const state = window.state || {};
    const conflicts = analyzeFrequencyConflicts();
    const sidechainSoftCap = 0.46;

    conflicts.forEach(conflict => {
      if (conflict.solution === 'eq' && conflict.eqCut) {
        const { target, frequency, gain, q } = conflict.eqCut;

        // Buscar o crear EQ para el track
        const eqNode = state.trackEQNodes?.[target];
        if (eqNode && eqNode.type === 'peaking') {
          eqNode.frequency.value = frequency;
          eqNode.gain.value = gain;
          eqNode.Q.value = q;
          if (typeof window.devLog === 'function') {
            window.devLog("AutoEQ", ` Applied cut to ${target}: ${frequency}Hz @ ${gain}dB`);
          }
        }
      } else if (conflict.solution === 'sidechain') {
        // Aumentar sidechain si hay conflicto kick/bass
        if (state.sidechain !== undefined && state.playing) {
          state.sidechain = Math.min(sidechainSoftCap, (state.sidechain || 0.3) + 0.04);
          if (typeof window.devLog === 'function') {
            window.devLog("AutoEQ", ` Increased sidechain to ${state.sidechain.toFixed(2)}`);
          }
        }
      }
    });

    return conflicts;
  }

  /**
   * Calcula el balance de frecuencias actual
   * @returns {Object} Balance low/mid/high
   */
  function calculateFrequencyBalance() {
    const state = window.state || {};
    const INSTRUMENT_FREQUENCY_RANGES = window.INSTRUMENT_FREQUENCY_RANGES || {};

    const activeTracks = Object.keys(state.patterns || {}).filter(
      trackId => state.patterns[trackId]?.some(step => step)
    );

    let lowEnergy = 0;
    let midEnergy = 0;
    let highEnergy = 0;

    activeTracks.forEach(trackId => {
      const range = INSTRUMENT_FREQUENCY_RANGES[trackId];
      if (!range) return;

      const volume = state.trackGainNodes?.[trackId]?.gain?.value || 1;

      // Estimar contribución a cada banda
      lowEnergy += (range.low < 200 ? 1 : 0.3) * volume;
      midEnergy += (range.mid > 200 && range.mid < 4000 ? 1 : 0.3) * volume;
      highEnergy += (range.high > 4000 ? 1 : 0.3) * volume;
    });

    const total = lowEnergy + midEnergy + highEnergy || 1;

    return {
      low: lowEnergy / total,
      mid: midEnergy / total,
      high: highEnergy / total,
      balanced: Math.abs(lowEnergy - midEnergy) < 0.3 && Math.abs(midEnergy - highEnergy) < 0.3,
    };
  }

  /**
   * Obtiene recomendaciones de mezcla basadas en el análisis
   * @returns {Object} Recomendaciones
   */
  function getMixRecommendations() {
    const conflicts = analyzeFrequencyConflicts();
    const balance = calculateFrequencyBalance();
    const recommendations = [];

    if (conflicts.length > 0) {
      recommendations.push({
        type: 'conflicts',
        severity: 'warning',
        message: `${conflicts.length} conflicto(s) de frecuencia detectado(s)`,
        conflicts: conflicts.map(c => c.tracks.join(' vs '))
      });
    }

    if (!balance.balanced) {
      if (balance.low > 0.5) {
        recommendations.push({
          type: 'balance',
          severity: 'info',
          message: 'Mezcla pesada en graves, considera reducir kick o bass'
        });
      }
      if (balance.high > 0.5) {
        recommendations.push({
          type: 'balance',
          severity: 'info',
          message: 'Mezcla brillante, considera suavizar hi-hats'
        });
      }
    }

    return {
      conflicts,
      balance,
      recommendations,
      score: Math.max(0, 100 - conflicts.length * 15 - (balance.balanced ? 0 : 10))
    };
  }

  // ============================================
  // EXPORTACIÓN
  // ============================================

  const FrequencyAnalysis = {
    analyzeFrequencyConflicts,
    applyAutoEQCorrections,
    calculateFrequencyBalance,
    getMixRecommendations,
  };

  // Export interno
  window._frequencyAnalysis = FrequencyAnalysis;

  // Exports públicos (compatibilidad)
  window.analyzeFrequencyConflicts = analyzeFrequencyConflicts;
  window.applyAutoEQCorrections = applyAutoEQCorrections;
  window.calculateFrequencyBalance = calculateFrequencyBalance;
  window.getMixRecommendations = getMixRecommendations;

  console.log('[FrequencyAnalysis] Módulo cargado');

})();
