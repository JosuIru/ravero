/**
 * AUTO-MIGRATED: triggerSawBladeStrike (Fase 3)
 */
(function() {
  'use strict';

  function triggerSawBladeStrike(pressure) {
    if (!audioCtx || !sawBladeState.exciterGain || !sawBladeState.outputGain) return;
    const now = audioCtx.currentTime;
    if (sawBladeState.lastStrikeAt >= 0 && now - sawBladeState.lastStrikeAt < 0.025) return;
    sawBladeState.lastStrikeAt = now;
    const baseStrength = clamp(pressure * sawBladeState.malletSensitivity, 0.05, 1.4);
    const hardness = clamp(sawBladeState.malletHardness, 0, 1);
    const hits = Math.max(1, Math.min(4, Math.round(sawBladeState.malletRollHits || 1)));
    const hitSpacing = 0.03 + (1 - hardness) * 0.02;
  
    sawBladeState.exciterGain.gain.cancelScheduledValues(now);
    sawBladeState.outputGain.gain.cancelScheduledValues(now);
    if (sawBladeState.toneGain) sawBladeState.toneGain.gain.cancelScheduledValues(now);
  
    for (let i = 0; i < hits; i += 1) {
      const t = now + i * hitSpacing;
      const decay = Math.max(0.35, 1 - i * 0.2);
      const strength = baseStrength * decay;
      const exciteAmount = clamp(
        (0.008 + strength * (0.04 + sawBladeState.brightness * 0.035)) * (0.45 + hardness * 0.22),
        0.003,
        0.16,
      );
      const outAmount = clamp(
        (0.08 + Math.pow(strength, 0.9) * sawBladeState.outputLevel * 1.1) * (0.7 + hardness * 0.4),
        0.04,
        1,
      );
      sawBladeState.exciterGain.gain.setValueAtTime(exciteAmount, t);
      sawBladeState.exciterGain.gain.exponentialRampToValueAtTime(0.0001, t + (0.18 - hardness * 0.08));
  
      sawBladeState.outputGain.gain.setValueAtTime(outAmount, t);
      sawBladeState.outputGain.gain.exponentialRampToValueAtTime(0.0001, t + (0.85 - hardness * 0.2));
  
      if (sawBladeState.toneGain) {
        const toneHit = clamp((0.12 + strength * 0.62) * (0.82 + hardness * 0.4), 0.14, 0.95);
        sawBladeState.toneGain.gain.setValueAtTime(0.02, t);
        sawBladeState.toneGain.gain.linearRampToValueAtTime(toneHit, t + 0.01);
        sawBladeState.toneGain.gain.exponentialRampToValueAtTime(0.02, t + (0.34 - hardness * 0.1));
      }
    }
  }

  window.triggerSawBladeStrike = triggerSawBladeStrike;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] triggerSawBladeStrike cargado');
})();
