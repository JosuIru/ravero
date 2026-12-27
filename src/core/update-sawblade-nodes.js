/**
 * AUTO-MIGRATED: updateSawBladeNodesFromState (Fase 3)
 */
(function() {
  'use strict';

  function updateSawBladeNodesFromState(targetFreq = sawBladeState.currentFreq, force = false) {
    if (!audioCtx || !sawBladeState.frictionFilter || !sawBladeState.outputGain) return;
    const now = audioCtx.currentTime;
    const freq = clamp(targetFreq, 30, 2400);
    const metal = clamp(sawBladeState.metal, 0.2, 1.8);
    const brightness = clamp(sawBladeState.brightness, 0, 1);
    const vibratoRate = clamp(sawBladeState.vibratoRate, 0, 10);
    const vibratoDepth = clamp(sawBladeState.vibratoDepthCents, 0, 70);
    const last = sawBladeState.lastAppliedNodes;
    if (
      !force &&
      last &&
      Math.abs(last.freq - freq) < 0.8 &&
      Math.abs(last.metal - metal) < 0.01 &&
      Math.abs(last.brightness - brightness) < 0.01 &&
      Math.abs(last.vibratoRate - vibratoRate) < 0.02 &&
      Math.abs(last.vibratoDepth - vibratoDepth) < 0.2
    ) {
      return;
    }
  
    sawBladeState.frictionFilter.frequency.setTargetAtTime(220 + brightness * 3600, now, 0.03);
    sawBladeState.frictionFilter.Q.setTargetAtTime(0.8 + metal * 3.8, now, 0.04);
    if (sawBladeState.noiseColorFilter) {
      sawBladeState.noiseColorFilter.frequency.setTargetAtTime(900 + brightness * 3200, now, 0.04);
      sawBladeState.noiseColorFilter.Q.setTargetAtTime(0.25 + metal * 0.35, now, 0.04);
    }
    sawBladeState.vibratoOsc.frequency.setTargetAtTime(vibratoRate, now, 0.05);
    sawBladeState.vibratoGain.gain.setTargetAtTime(vibratoDepth, now, 0.05);
  
    const ratios = [1, 2.01, 2.99];
    const qValues = [26, 18, 12];
    const gains = [0.95, 0.58, 0.4];
    sawBladeState.resonators.forEach((resonator, idx) => {
      const ratio = ratios[idx] || 1;
      resonator.frequency.setTargetAtTime(freq * ratio, now, 0.02);
      resonator.Q.setTargetAtTime(qValues[idx] * metal, now, 0.03);
      if (sawBladeState.resonatorGains[idx]) {
        sawBladeState.resonatorGains[idx].gain.setTargetAtTime(gains[idx] * (0.8 + brightness * 0.4), now, 0.04);
      }
    });
    sawBladeState.lastAppliedNodes = { freq, metal, brightness, vibratoRate, vibratoDepth };
  }

  window.updateSawBladeNodesFromState = updateSawBladeNodesFromState;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] updateSawBladeNodesFromState cargado');
})();
